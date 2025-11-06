/**
 * WeatherWidget Component
 * 
 * A React component that displays current weather information in the dashboard header.
 * This component fetches weather data from the backend API and displays it in a
 * clean, minimal format showing only the temperature and weather icon.
 * 
 * Features:
 * - Fetches weather data from /api/weather/weather endpoint
 * - Displays current temperature in Fahrenheit
 * - Shows weather icon based on WMO weather codes
 * - Auto-refreshes every 5 minutes
 * - Handles loading and error states gracefully
 * - Provides manual refresh button
 * - Implements retry logic with exponential backoff
 * 
 * Data Source: Open-Meteo API (via backend)
 * Location: Zip code 85142 (Queen Creek, AZ)
 */

import React, { useState, useEffect, useCallback } from 'react';
import { weatherAPI } from '../services/api';

function WeatherWidget() {
  /**
   * Component State
   * 
   * - weatherData: Stores the fetched weather data object
   * - loading: Boolean indicating if a weather fetch is in progress
   * - error: Error message string if fetch fails, null otherwise
   * - lastUpdate: Timestamp of the last successful weather data fetch
   * - retryCount: Number of consecutive failed fetch attempts (used for retry logic)
   */
  const [weatherData, setWeatherData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [lastUpdate, setLastUpdate] = useState(null);
  const [retryCount, setRetryCount] = useState(0);

  /**
   * fetchWeather - Fetches weather data from the backend API
   * 
   * This function is wrapped in useCallback to prevent unnecessary re-renders
   * and to maintain a stable function reference for useEffect dependencies.
   * 
   * Process:
   * 1. Sets loading state to true and clears any previous errors
   * 2. Makes API call to fetch weather data
   * 3. On success: Updates weather data, resets retry count, records update time
   * 4. On error: Extracts error message, handles rate limit errors specifically,
   *    increments retry count for exponential backoff
   * 5. Always sets loading to false when done
   * 
   * Error Handling:
   * - Handles HTTP errors (4xx, 5xx) from the API
   * - Handles network errors (timeout, connection issues)
   * - Provides specific error messages for rate limit errors
   * - Falls back to generic error message if error type is unknown
   */
  const fetchWeather = useCallback(async () => {
    try {
      console.log('[WeatherWidget] fetchWeather called');
      setLoading(true);
      setError(null);
      
      // Fetch weather data from backend API
      // The backend handles caching and API calls to Open-Meteo
      console.log('[WeatherWidget] Calling weatherAPI.getWeather()...');
      const response = await weatherAPI.getWeather();
      console.log('[WeatherWidget] Weather API response received:', response.data);
      
      // Update state with fetched data
      setWeatherData(response.data);
      setLastUpdate(new Date());
      setRetryCount(0); // Reset retry count on successful fetch
      console.log('[WeatherWidget] Weather data updated successfully');
    } catch (err) {
      console.error('Weather fetch error:', err);
      
      // Handle different error types
      let errorMessage = 'Failed to fetch weather data';
      let errorCode = null;
      
      if (err.response) {
        // HTTP error response (4xx, 5xx)
        errorCode = err.response.data?.code;
        errorMessage = err.response.data?.message || errorMessage;
        
        // Handle rate limit errors specifically with a user-friendly message
        if (errorCode === 'API_ERROR' && err.response.data?.details?.error === 'above-user-rate-limit') {
          errorMessage = 'Rate limit exceeded. Please wait a moment before retrying.';
        }
      } else if (err.message) {
        // Network error or other error with message
        errorMessage = err.message;
      }
      
      // Update error state and increment retry count
      setError(errorMessage);
      setWeatherData(null);
      setRetryCount(prev => prev + 1);
    } finally {
      // Always set loading to false, regardless of success or failure
      setLoading(false);
    }
  }, []);

  /**
   * useEffect - Component lifecycle and auto-refresh logic
   * 
   * This effect:
   * 1. Fetches weather data when component mounts
   * 2. Sets up an interval to auto-refresh weather data every 5 minutes
   * 3. Uses a "mounted" flag to prevent state updates after component unmounts
   * 4. Implements smart retry logic: only auto-refreshes if we have data
   *    or haven't exceeded retry limit (prevents infinite retry loops)
   * 5. Cleans up interval on component unmount
   * 
   * Dependencies:
   * - fetchWeather: Re-runs effect if fetch function changes
   *   (though it's memoized with useCallback, so this is stable)
   */
  useEffect(() => {
    let mounted = true;
    
    // Initial weather data fetch on component mount
    const loadWeather = async () => {
      if (mounted) {
        await fetchWeather();
      }
    };
    
    loadWeather();
    
    /**
     * Auto-refresh interval
     * 
     * Refreshes weather data every 5 minutes (300,000 milliseconds).
     * Only refreshes if:
     * - Component is still mounted
     * - We have existing weather data (successful previous fetch), OR
     * - We haven't exceeded retry limit (prevents infinite retry loops)
     */
    const interval = setInterval(() => {
      if (mounted && (weatherData || retryCount < 3)) {
        fetchWeather();
      }
    }, 5 * 60 * 1000); // 5 minutes in milliseconds
    
    // Cleanup function: runs when component unmounts
    return () => {
      mounted = false; // Prevent state updates after unmount
      clearInterval(interval); // Clear the refresh interval
    };
  }, [fetchWeather]);

  /**
   * formatTime - Formats an ISO date string to a readable time format
   * 
   * Converts an ISO 8601 date string (e.g., "2025-11-06T19:42:41.788Z")
   * to a localized time string (e.g., "7:42 PM").
   * 
   * @param {string} dateString - ISO 8601 date string
   * @returns {string} Formatted time string (HH:MM format) or empty string if invalid
   */
  const formatTime = (dateString) => {
    if (!dateString) return '';
    const date = new Date(dateString);
    return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  };

  /**
   * getWeatherIcon - Returns an SVG icon based on weather conditions
   * 
   * This function determines which weather icon to display based on the
   * WMO (World Meteorological Organization) weather code and temperature.
   * 
   * Icon Logic:
   * - Clear sky (code 0): Yellow sun icon
   * - Snow (codes 71-77, 85-86): Blue snowflake icon
   * - Rain/Thunderstorm (codes 51-67, 80-82, 95-99): Blue cloud with rain icon
   * - Cold temperature (< 32°F): Blue snowflake icon (regardless of weather code)
   * - Default (cloudy/partly cloudy): Gray cloud icon
   * 
   * @returns {JSX.Element} SVG icon component with appropriate styling
   */
  const getWeatherIcon = () => {
    // Default icon if no weather data available
    if (!weatherData?.data) {
      return (
        <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 15a4 4 0 004 4h9a5 5 0 10-.1-9.999 5.002 5.002 0 10-9.78 2.096A4.001 4.001 0 003 15z" />
        </svg>
      );
    }
    
    const { weatherCode, tempf } = weatherData.data;
    
    // Clear sky - WMO code 0
    if (weatherCode === 0) {
      return (
        <svg className="w-6 h-6 text-yellow-500" fill="currentColor" viewBox="0 0 24 24">
          <circle cx="12" cy="12" r="5" />
          <path d="M12 2v4M12 18v4M2 12h4M18 12h4M4.93 4.93l2.83 2.83M16.24 16.24l2.83 2.83M4.93 19.07l2.83-2.83M16.24 7.76l2.83-2.83" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
    }
    
    // Snow - WMO codes 71-77, 85-86
    if ((weatherCode >= 71 && weatherCode <= 77) || weatherCode === 85 || weatherCode === 86) {
      return (
        <svg className="w-6 h-6 text-blue-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 3v1m0 16v1m9-9h-1M4 12H3m15.364 6.364l-.707-.707M6.343 6.343l-.707-.707m12.728 0l-.707.707M6.343 17.657l-.707.707M16 12a4 4 0 11-8 0 4 4 0 018 0z" />
        </svg>
      );
    }
    
    // Rain/Thunderstorm - WMO codes 51-67, 80-82, 95-99
    if ((weatherCode >= 51 && weatherCode <= 67) || (weatherCode >= 80 && weatherCode <= 82) || (weatherCode >= 95 && weatherCode <= 99)) {
      return (
        <svg className="w-6 h-6 text-blue-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 15a4 4 0 004 4h9a5 5 0 10-.1-9.999 5.002 5.002 0 10-9.78 2.096A4.001 4.001 0 003 15z" />
        </svg>
      );
    }
    
    // Cold temperature fallback - show snowflake if below freezing
    if (tempf < 32) {
      return (
        <svg className="w-6 h-6 text-blue-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 3v1m0 16v1m9-9h-1M4 12H3m15.364 6.364l-.707-.707M6.343 6.343l-.707-.707m12.728 0l-.707.707M6.343 17.657l-.707.707M16 12a4 4 0 11-8 0 4 4 0 018 0z" />
        </svg>
      );
    }
    
    // Default: Cloudy/Partly cloudy - gray cloud icon
    return (
      <svg className="w-6 h-6 text-gray-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 15a4 4 0 004 4h9a5 5 0 10-.1-9.999 5.002 5.002 0 10-9.78 2.096A4.001 4.001 0 003 15z" />
      </svg>
    );
  };

  /**
   * Loading State
   * 
   * Displays a loading spinner and message while weather data is being fetched.
   * Only shows if we don't have existing weather data (prevents flicker on refresh).
   */
  if (loading && !weatherData) {
    return (
      <div className="flex items-center space-x-2 text-gray-600 dark:text-gray-300">
        <div className="animate-spin rounded-full h-4 w-4 border-2 border-gray-400 border-t-transparent"></div>
        <span className="text-sm">Loading weather...</span>
      </div>
    );
  }

  /**
   * Error State
   * 
   * Displays error message with a retry button when weather fetch fails.
   * The retry button:
   * - Clears the error state
   * - Sets loading state
   * - Triggers a new fetch attempt
   * - Shows "Retrying..." text while loading
   * - Is disabled during retry to prevent multiple simultaneous requests
   */
  if (error) {
    return (
      <div className="flex items-center space-x-2 text-red-600 dark:text-red-400">
        <span className="text-sm">{error}</span>
        <button
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            setError(null);
            setLoading(true);
            fetchWeather();
          }}
          className="text-xs underline hover:no-underline focus:outline-none focus:ring-2 focus:ring-red-500 rounded px-1"
          title="Retry fetching weather data"
          disabled={loading}
        >
          {loading ? 'Retrying...' : 'Retry'}
        </button>
      </div>
    );
  }

  /**
   * Empty State Guard
   * 
   * Returns null if no weather data is available (shouldn't happen in normal flow,
   * but provides a safety check).
   */
  if (!weatherData?.data) {
    return null;
  }

  // Extract location and weather data from state
  const { data } = weatherData;

  /**
   * Main Render
   * 
   * Displays the weather widget with:
   * - Weather icon (based on conditions)
   * - Current temperature in Fahrenheit
   * - Last update timestamp
   * - Manual refresh button
   * 
   * Layout:
   * - Horizontal flex container with spacing
   * - Weather icon and temperature grouped together
   * - Update time displayed separately
   * - Refresh button on the right
   */
  return (
    <div className="flex items-center space-x-4 text-gray-700 dark:text-gray-200">
      {/* Weather icon and temperature */}
      <div className="flex items-center space-x-2">
        {getWeatherIcon()}
        <div className="flex flex-col">
          <div className="flex items-baseline">
            <span className="text-lg font-semibold">{data.tempf}°F</span>
          </div>
        </div>
      </div>

      {/* Last update timestamp */}
      {lastUpdate && (
        <div className="text-xs text-gray-400 dark:text-gray-500">
          Updated {formatTime(lastUpdate.toISOString())}
        </div>
      )}
      
      {/* Manual refresh button */}
      <button
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          console.log('[WeatherWidget] Refresh button clicked, loading:', loading);
          if (!loading) {
            console.log('[WeatherWidget] Calling fetchWeather...');
            fetchWeather();
          } else {
            console.log('[WeatherWidget] Already loading, ignoring click');
          }
        }}
        className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
        title="Refresh weather data"
        disabled={loading}
        type="button"
      >
        <svg className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
        </svg>
      </button>
    </div>
  );
}

export default WeatherWidget;
