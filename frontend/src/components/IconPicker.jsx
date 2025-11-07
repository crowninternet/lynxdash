import React, { useState, useMemo } from 'react';
import * as HeroIcons from '@heroicons/react/24/outline';

// Get all available icons from HeroIcons library
const ALL_ICONS = Object.keys(HeroIcons).filter(name => name.endsWith('Icon'));

// Helper function to categorize icons based on their name
const categorizeIcon = (iconName) => {
  const name = iconName.toLowerCase().replace('icon', '');
  
  // Technology
  if (name.includes('computer') || name.includes('device') || name.includes('phone') || 
      name.includes('cpu') || name.includes('server') || name.includes('wifi') || 
      name.includes('battery') || name.includes('plug') || name.includes('camera') ||
      name.includes('video') || name.includes('microphone') || name.includes('radio') ||
      name.includes('tv') || name.includes('printer') || name.includes('command') ||
      name.includes('code') || name.includes('stack') || name.includes('cloud') ||
      name.includes('chip') || name.includes('signal')) {
    return 'Technology';
  }
  
  // Communication
  if (name.includes('envelope') || name.includes('chat') || name.includes('phone') ||
      name.includes('paper') || name.includes('inbox') || name.includes('megaphone') ||
      name.includes('speaker') || name.includes('bell') || name.includes('share') ||
      name.includes('link') || name.includes('at') || name.includes('hashtag')) {
    return 'Communication';
  }
  
  // Social
  if (name.includes('user') || name.includes('people') || name.includes('group') ||
      name.includes('face') || name.includes('hand') || name.includes('identification')) {
    return 'Social';
  }
  
  // Business
  if (name.includes('briefcase') || name.includes('chart') || name.includes('currency') ||
      name.includes('dollar') || name.includes('banknote') || name.includes('credit') ||
      name.includes('document') || name.includes('clipboard') || name.includes('newspaper') ||
      name.includes('calculator') || name.includes('building') || name.includes('store')) {
    return 'Business';
  }
  
  // Education
  if (name.includes('book') || name.includes('academic') || name.includes('pencil') ||
      name.includes('graduation') || name.includes('magnifying') || name.includes('light')) {
    return 'Education';
  }
  
  // Entertainment
  if (name.includes('film') || name.includes('musical') || name.includes('play') ||
      name.includes('pause') || name.includes('stop') || name.includes('forward') ||
      name.includes('backward') || name.includes('photo') || name.includes('camera')) {
    return 'Entertainment';
  }
  
  // Food & Drink
  if (name.includes('cake') || name.includes('coffee') || name.includes('beaker') ||
      name.includes('wine') || name.includes('glass')) {
    return 'Food & Drink';
  }
  
  // Travel
  if (name.includes('airplane') || name.includes('map') || name.includes('globe') ||
      name.includes('truck') || name.includes('car') || name.includes('bicycle') ||
      name.includes('flag') || name.includes('location') || name.includes('pin')) {
    return 'Travel';
  }
  
  // Nature
  if (name.includes('sun') || name.includes('moon') || name.includes('cloud') ||
      name.includes('bolt') || name.includes('fire') || name.includes('leaf') ||
      name.includes('tree') || name.includes('mountain') || name.includes('star')) {
    return 'Nature';
  }
  
  // Sports
  if (name.includes('trophy') || name.includes('target') || name.includes('flag')) {
    return 'Sports';
  }
  
  // Objects
  if (name.includes('clock') || name.includes('calendar') || name.includes('folder') ||
      name.includes('wrench') || name.includes('cog') || name.includes('key') ||
      name.includes('lock') || name.includes('tag') || name.includes('gift') ||
      name.includes('shopping') || name.includes('bag') || name.includes('cart')) {
    return 'Objects';
  }
  
  // Symbols
  if (name.includes('heart') || name.includes('check') || name.includes('xmark') ||
      name.includes('plus') || name.includes('minus') || name.includes('exclamation') ||
      name.includes('information') || name.includes('question') || name.includes('shield') ||
      name.includes('sparkles')) {
    return 'Symbols';
  }
  
  // Default to Misc
  return 'Misc';
};

// Organize icons into categories
const organizeIcons = () => {
  const organized = {
    'All': ALL_ICONS,
    'Popular': [],
    'Technology': [],
    'Communication': [],
    'Social': [],
    'Business': [],
    'Education': [],
    'Entertainment': [],
    'Food & Drink': [],
    'Travel': [],
    'Nature': [],
    'Sports': [],
    'Objects': [],
    'Symbols': [],
    'Misc': []
  };
  
  // Popular icons (manually curated)
  const popularIcons = [
    'StarIcon', 'FireIcon', 'SparklesIcon', 'RocketLaunchIcon', 
    'LightBulbIcon', 'PaintBrushIcon', 'GlobeAltIcon', 'DevicePhoneMobileIcon',
    'ComputerDesktopIcon', 'HomeIcon', 'ShoppingCartIcon', 'EnvelopeIcon',
    'BriefcaseIcon', 'HeartIcon', 'BookmarkIcon', 'TagIcon', 'BoltIcon', 
    'GiftIcon', 'TrophyIcon', 'UserIcon', 'MagnifyingGlassIcon'
  ];
  organized['Popular'] = popularIcons.filter(icon => ALL_ICONS.includes(icon));
  
  // Categorize all other icons
  ALL_ICONS.forEach(iconName => {
    if (!popularIcons.includes(iconName)) {
      const category = categorizeIcon(iconName);
      organized[category].push(iconName);
    }
  });
  
  // Sort each category alphabetically
  Object.keys(organized).forEach(category => {
    organized[category].sort();
  });
  
  return organized;
};

function IconPicker({ selectedIcon, onSelectIcon }) {
  const [selectedCategory, setSelectedCategory] = useState('Popular');
  const [searchQuery, setSearchQuery] = useState('');
  
  // Organize icons once on mount
  const ICON_LIBRARY = useMemo(() => organizeIcons(), []);
  
  const categories = Object.keys(ICON_LIBRARY);
  
  // Filter icons by search query (case-insensitive)
  // If searching, search across all icons; otherwise filter by category
  const filteredIcons = useMemo(() => {
    if (searchQuery) {
      // Search across all icons when there's a query
      return ALL_ICONS.filter(iconName => 
        iconName.toLowerCase().includes(searchQuery.toLowerCase())
      );
    }
    return ICON_LIBRARY[selectedCategory] || [];
  }, [searchQuery, selectedCategory, ICON_LIBRARY]);

  return (
    <div className="border border-gray-300 dark:border-gray-600 rounded-lg p-4 bg-gray-50 dark:bg-gray-800">
      <div className="mb-3">
        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
          Icon {filteredIcons.length > 0 && `(${filteredIcons.length} ${searchQuery ? 'found' : 'available'})`}
        </label>
        <div className="flex items-center space-x-2 mb-2">
          <input
            type="text"
            placeholder="Search icons..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="flex-1 px-3 py-1.5 text-sm border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-blue-500 bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 placeholder-gray-500 dark:placeholder-gray-400"
          />
        </div>
        {!searchQuery && (
          <div className="flex flex-wrap gap-1 mb-3">
            {categories.map((category) => (
              <button
                key={category}
                type="button"
                onClick={() => {
                  setSelectedCategory(category);
                }}
                className={`px-2 py-1 text-xs rounded transition-colors ${
                  selectedCategory === category
                    ? 'bg-blue-600 dark:bg-blue-700 text-white'
                    : 'bg-gray-200 dark:bg-gray-700 text-gray-700 dark:text-gray-300 hover:bg-gray-300 dark:hover:bg-gray-600'
                }`}
                title={`${ICON_LIBRARY[category]?.length || 0} icons`}
              >
                {category} {ICON_LIBRARY[category] && `(${ICON_LIBRARY[category].length})`}
              </button>
            ))}
          </div>
        )}
      </div>
      <div className="border border-gray-200 dark:border-gray-700 rounded-lg p-3 bg-white dark:bg-gray-900 max-h-64 overflow-y-auto">
        <div className="grid grid-cols-8 gap-2">
          {filteredIcons.map((iconName, index) => {
            const IconComponent = HeroIcons[iconName];
            if (!IconComponent) return null;
            
            return (
              <button
                key={`${iconName}-${index}`}
                type="button"
                onClick={() => onSelectIcon(iconName)}
                className={`w-10 h-10 flex items-center justify-center rounded-lg transition-all hover:scale-110 ${
                  selectedIcon === iconName
                    ? 'bg-blue-600 dark:bg-blue-700 ring-2 ring-blue-500 dark:ring-blue-400 text-white'
                    : 'bg-gray-100 dark:bg-gray-800 hover:bg-gray-200 dark:hover:bg-gray-700 text-gray-700 dark:text-gray-300'
                }`}
                title={iconName.replace('Icon', '')}
              >
                <IconComponent className="w-5 h-5" />
              </button>
            );
          })}
        </div>
        {filteredIcons.length === 0 && (
          <div className="text-center py-4 text-gray-500 dark:text-gray-400 text-sm">
            No icons found
          </div>
        )}
      </div>
      {selectedIcon && (
        <div className="mt-3 text-sm text-gray-600 dark:text-gray-400 flex items-center gap-2">
          <span>Selected:</span>
          {(() => {
            const SelectedIconComponent = HeroIcons[selectedIcon];
            return SelectedIconComponent ? (
              <SelectedIconComponent className="w-5 h-5" />
            ) : (
              <span className="text-xl">{selectedIcon}</span>
            );
          })()}
        </div>
      )}
    </div>
  );
}

export default IconPicker;
