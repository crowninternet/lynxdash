/**
 * Weather API Routes
 * 
 * This module provides weather data endpoints using the Open-Meteo API.
 * Open-Meteo is a free, open-source weather API that doesn't require API keys.
 * 
 * Features:
 * - Fetches current weather conditions for zip code 10036 (New York, NY)
 * - Caches weather data for 10 minutes to reduce API calls
 * - Returns cached data if API is unavailable (graceful degradation)
 * - Converts metric units to imperial (Celsius to Fahrenheit, km/h to mph, hPa to inHg)
 * - Provides WMO weather code descriptions
 * 
 * API Documentation: https://open-meteo.com/en/docs
 */

import express from 'express';
import axios from 'axios';

const router = express.Router();

/**
 * Weather location configuration
 * Default coordinates for zip code 10036 (New York, NY)
 * These coordinates are used as fallback if geocoding fails
 */
const DEFAULT_LATITUDE = 40.7589;
const DEFAULT_LONGITUDE = -73.9851;
const DEFAULT_ZIP = '10036';

/**
 * In-memory cache for weather data
 * 
 * This cache stores weather data to reduce API calls and improve response times.
 * Cache TTL (Time To Live) is set to 10 minutes, which balances freshness
 * with API rate limit considerations.
 * 
 * Structure:
 * - data: The cached weather data object (keyed by zip_code)
 * - timestamp: Unix timestamp (milliseconds) when data was cached (keyed by zip_code)
 * - ttl: Time to live in milliseconds (10 minutes)
 */
let weatherCache = {
  data: {}, // Keyed by zip_code
  timestamp: {}, // Keyed by zip_code
  ttl: 10 * 60 * 1000 // 10 minutes in milliseconds
};

/**
 * In-memory cache for geocoding results (zip_code -> coordinates)
 * 
 * This cache stores geocoding results to avoid repeated API calls for the same zip code.
 * Geocoding results rarely change, so we cache them indefinitely.
 * 
 * Structure:
 * - zip_code: { latitude, longitude, name }
 */
let geocodeCache = {};

/**
 * Geocode zip code to coordinates using Nominatim (OpenStreetMap)
 * 
 * @param {string} zipCode - US zip code (e.g., "10036")
 * @returns {Promise<{latitude: number, longitude: number, name: string}>}
 */
async function geocodeZipCode(zipCode) {
  // Check cache first
  if (geocodeCache[zipCode]) {
    return geocodeCache[zipCode];
  }

  try {
    // Use Nominatim geocoding API (free, no API key required)
    const response = await axios.get('https://nominatim.openstreetmap.org/search', {
      params: {
        q: `${zipCode}, USA`,
        format: 'json',
        limit: 1,
        addressdetails: 1
      },
      headers: {
        'User-Agent': 'Lynx Weather Widget' // Required by Nominatim
      },
      timeout: 5000
    });

    if (response.data && response.data.length > 0) {
      const result = response.data[0];
      const geocodeResult = {
        latitude: parseFloat(result.lat),
        longitude: parseFloat(result.lon),
        name: result.display_name || `${zipCode}, USA`
      };
      
      // Cache the result
      geocodeCache[zipCode] = geocodeResult;
      return geocodeResult;
    } else {
      throw new Error('No geocoding results found');
    }
  } catch (error) {
    console.error('Geocoding error:', error);
    // Return default coordinates if geocoding fails
    return {
      latitude: DEFAULT_LATITUDE,
      longitude: DEFAULT_LONGITUDE,
      name: `${zipCode}, USA`
    };
  }
}

/**
 * GET /api/weather/weather
 * 
 * Fetches current weather data from Open-Meteo API for the specified zip code.
 * 
 * Query Parameters:
 * - zip_code (optional): US zip code (defaults to '10036')
 * 
 * Process:
 * 1. Gets zip_code from query parameter or uses default
 * 2. Checks cache first - if data exists and is less than 10 minutes old, returns cached data
 * 3. Geocodes zip_code to coordinates (cached)
 * 4. Makes parallel API calls to fetch current conditions and daily forecast
 * 5. Converts metric units to imperial units
 * 6. Formats data into a consistent structure
 * 7. Caches the formatted data (keyed by zip_code)
 * 8. Returns formatted weather data
 * 
 * Error Handling:
 * - If API fails but cache exists, returns stale cached data (graceful degradation)
 * - Returns appropriate HTTP status codes and error messages
 * - Handles timeout errors (10 second timeout)
 * - Falls back to default coordinates if geocoding fails
 * 
 * @returns {Object} Weather data object containing:
 *   - location: { zip, name, latitude, longitude }
 *   - data: { date, tempf, tempc, tempMaxF, tempMinF, humidity, feelsLike,
 *             windSpeed, windGust, windDir, pressure, weatherCode, weatherDescription }
 */
router.get('/weather', async (req, res) => {
  try {
    // Get zip_code from query parameter
    // If zip_code is not provided, undefined, null, empty string, or the string "null", use DEFAULT_ZIP
    // This ensures users with null zip_code in database see New York weather (default)
    // But users who have set a zip_code will use their own zip code
    const providedZipCode = req.query.zip_code;
    const zipCode = (providedZipCode && providedZipCode !== 'null' && providedZipCode.trim() !== '') 
      ? providedZipCode 
      : DEFAULT_ZIP;
    
    // Check cache first to avoid unnecessary API calls
    // If cached data exists and is still fresh (less than TTL), return it immediately
    if (weatherCache.data[zipCode] && weatherCache.timestamp[zipCode]) {
      const age = Date.now() - weatherCache.timestamp[zipCode];
      if (age < weatherCache.ttl) {
        return res.json(weatherCache.data[zipCode]);
      }
    }

    // Geocode zip code to get coordinates
    const location = await geocodeZipCode(zipCode);
    const { latitude, longitude, name } = location;

    /**
     * Fetch weather data from Open-Meteo API
     * 
     * We make two parallel API calls:
     * 1. Current weather conditions (temperature, humidity, wind, pressure, weather code)
     * 2. Daily forecast (for high/low temperatures)
     * 
     * Using Promise.all() ensures both requests happen simultaneously for better performance.
     */
    const [currentResponse, forecastResponse] = await Promise.all([
      // Current weather conditions endpoint
      // Returns real-time weather data at 2m height
      axios.get('https://api.open-meteo.com/v1/forecast', {
        params: {
          latitude: latitude,
          longitude: longitude,
          // Requested weather variables (comma-separated)
          // temperature_2m: Temperature at 2 meters height
          // relative_humidity_2m: Humidity percentage at 2 meters
          // apparent_temperature: "Feels like" temperature
          // weather_code: WMO weather code (0-99)
          // wind_speed_10m: Wind speed at 10 meters height
          // wind_direction_10m: Wind direction in degrees (0-360)
          // wind_gusts_10m: Wind gusts at 10 meters
          // pressure_msl: Mean sea level pressure
          current: 'temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,wind_speed_10m,wind_direction_10m,wind_gusts_10m,pressure_msl',
          timezone: 'America/Phoenix', // Timezone for the location
          forecast_days: 1 // Only need current day
        },
        timeout: 10000 // 10 second timeout to prevent hanging requests
      }),
      // Daily forecast endpoint
      // Returns daily high/low temperatures and weather codes
      axios.get('https://api.open-meteo.com/v1/forecast', {
        params: {
          latitude: latitude,
          longitude: longitude,
          // Daily forecast variables
          // temperature_2m_max: Maximum temperature for the day
          // temperature_2m_min: Minimum temperature for the day
          // weather_code: WMO weather code for the day
          daily: 'temperature_2m_max,temperature_2m_min,weather_code',
          timezone: 'America/Phoenix',
          forecast_days: 1 // Only need today's forecast
        },
        timeout: 10000
      })
    ]);

    // Extract current and daily data from API responses
    const current = currentResponse.data.current;
    const daily = forecastResponse.data.daily;

    // Validate that we received valid data from the API
    if (!current || !daily) {
      return res.status(500).json({
        message: 'Invalid weather data received',
        code: 'INVALID_DATA'
      });
    }

    /**
     * Unit Conversions
     * 
     * Open-Meteo API returns data in metric units (SI system).
     * We convert to imperial units for display:
     * 
     * Temperature: Celsius to Fahrenheit
     *   Formula: °F = (°C × 9/5) + 32
     * 
     * Wind Speed: km/h to mph
     *   Formula: mph = km/h × 0.621371
     * 
     * Pressure: hPa (hectopascals) to inHg (inches of mercury)
     *   Formula: inHg = hPa × 0.02953
     */
    const tempc = current.temperature_2m;
    const tempf = (tempc * 9/5) + 32;
    const tempMaxF = (daily.temperature_2m_max[0] * 9/5) + 32;
    const tempMinF = (daily.temperature_2m_min[0] * 9/5) + 32;

    /**
     * Format weather data into a consistent structure
     * 
     * This structure is designed to be easy to consume by the frontend
     * and includes all necessary weather information.
     */
    const formattedData = {
      location: {
        zip: zipCode,
        name: name,
        latitude: latitude,
        longitude: longitude
      },
      data: {
        date: new Date().toISOString(), // ISO 8601 timestamp
        tempf: Math.round(tempf), // Current temperature in Fahrenheit (rounded)
        tempc: Math.round(tempc), // Current temperature in Celsius (rounded)
        tempMaxF: Math.round(tempMaxF), // Today's high temperature in Fahrenheit
        tempMinF: Math.round(tempMinF), // Today's low temperature in Fahrenheit
        humidity: Math.round(current.relative_humidity_2m), // Humidity percentage
        feelsLike: Math.round((current.apparent_temperature * 9/5) + 32), // "Feels like" temperature
        windSpeed: Math.round(current.wind_speed_10m * 0.621371), // Wind speed in mph
        windGust: Math.round((current.wind_gusts_10m || current.wind_speed_10m) * 0.621371), // Wind gusts in mph (fallback to wind speed if not available)
        windDir: current.wind_direction_10m, // Wind direction in degrees (0-360)
        pressure: Math.round(current.pressure_msl * 0.02953), // Pressure in inches of mercury
        weatherCode: current.weather_code, // WMO weather code (0-99)
        weatherDescription: getWeatherDescription(current.weather_code) // Human-readable weather description
      }
    };

    // Cache the formatted data for future requests (keyed by zip_code)
    weatherCache.data[zipCode] = formattedData;
    weatherCache.timestamp[zipCode] = Date.now();

    // Return the formatted weather data
    res.json(formattedData);
  } catch (error) {
    console.error('Weather API error:', error);
    
    /**
     * Graceful Degradation: Return cached data if available
     * 
     * If the API call fails but we have cached data (even if stale),
     * return it rather than showing an error. This provides a better
     * user experience by showing recent weather data instead of an error.
     */
    // If zip_code is not provided, undefined, null, empty string, or the string "null", use DEFAULT_ZIP
    const providedZipCode = req.query.zip_code;
    const zipCode = (providedZipCode && providedZipCode !== 'null' && providedZipCode.trim() !== '') 
      ? providedZipCode 
      : DEFAULT_ZIP;
    if (weatherCache.data[zipCode]) {
      console.log('API error, returning cached data');
      return res.json(weatherCache.data[zipCode]);
    }
    
    // Handle different types of errors
    if (error.response) {
      // API returned an error response (4xx, 5xx)
      return res.status(error.response.status).json({
        message: 'Failed to fetch weather data',
        code: 'API_ERROR',
        details: error.response.data
      });
    }
    
    if (error.code === 'ECONNABORTED') {
      // Request timed out (exceeded 10 second timeout)
      return res.status(504).json({
        message: 'Weather API request timed out',
        code: 'TIMEOUT'
      });
    }

    // Generic server error
    res.status(500).json({
      message: 'Failed to fetch weather data',
      code: 'INTERNAL_ERROR',
      // Only include error details in development mode for security
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
});

/**
 * Helper function to convert WMO weather code to human-readable description
 * 
 * WMO (World Meteorological Organization) weather codes are standardized
 * numeric codes (0-99) that represent different weather conditions.
 * 
 * Code ranges:
 * - 0: Clear sky
 * - 1-3: Clear to overcast
 * - 45-48: Fog
 * - 51-67: Drizzle and rain
 * - 71-77: Snow
 * - 80-82: Rain showers
 * - 85-86: Snow showers
 * - 95-99: Thunderstorms
 * 
 * @param {number} code - WMO weather code (0-99)
 * @returns {string} Human-readable weather description
 * 
 * Reference: https://open-meteo.com/en/docs#weathervariables
 */
function getWeatherDescription(code) {
  const descriptions = {
    0: 'Clear sky',
    1: 'Mainly clear',
    2: 'Partly cloudy',
    3: 'Overcast',
    45: 'Foggy',
    48: 'Depositing rime fog',
    51: 'Light drizzle',
    53: 'Moderate drizzle',
    55: 'Dense drizzle',
    56: 'Light freezing drizzle',
    57: 'Dense freezing drizzle',
    61: 'Slight rain',
    63: 'Moderate rain',
    65: 'Heavy rain',
    66: 'Light freezing rain',
    67: 'Heavy freezing rain',
    71: 'Slight snow fall',
    73: 'Moderate snow fall',
    75: 'Heavy snow fall',
    77: 'Snow grains',
    80: 'Slight rain showers',
    81: 'Moderate rain showers',
    82: 'Violent rain showers',
    85: 'Slight snow showers',
    86: 'Heavy snow showers',
    95: 'Thunderstorm',
    96: 'Thunderstorm with slight hail',
    99: 'Thunderstorm with heavy hail'
  };
  return descriptions[code] || 'Unknown';
}

/**
 * GET /api/weather/settings
 * 
 * Returns the current weather location configuration.
 * This endpoint can be used by the frontend to display location information
 * or allow users to configure a different location (future enhancement).
 * 
 * @returns {Object} Weather settings containing zip, location name, and coordinates
 */
router.get('/settings', async (req, res) => {
  try {
    // If zip_code is not provided, undefined, null, empty string, or the string "null", use DEFAULT_ZIP
    const providedZipCode = req.query.zip_code;
    const zipCode = (providedZipCode && providedZipCode !== 'null' && providedZipCode.trim() !== '') 
      ? providedZipCode 
      : DEFAULT_ZIP;
    const location = await geocodeZipCode(zipCode);
    res.json({
      zip: zipCode,
      location: location.name,
      latitude: location.latitude,
      longitude: location.longitude
    });
  } catch (error) {
    console.error('Settings fetch error:', error);
    res.status(500).json({
      message: 'Failed to fetch settings',
      code: 'INTERNAL_ERROR'
    });
  }
});

export default router;
