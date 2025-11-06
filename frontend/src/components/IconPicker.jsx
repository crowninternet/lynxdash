import React, { useState } from 'react';

// Extensive icon library - emojis organized by category
const ICON_LIBRARY = {
  'Popular': ['⭐', '🔥', '💎', '🚀', '✨', '🎯', '💡', '🎨', '🌟', '💻', '📱', '🌐', '🎵', '🎮', '📚', '🎬', '🏠', '🛒', '📧', '💼'],
  'Technology': ['💻', '📱', '⌨️', '🖥️', '🖱️', '📡', '💾', '🔌', '⚡', '🔋', '📷', '📹', '🎙️', '📻', '📺', '🖨️', '🖲️', '💿', '📀', '💽'],
  'Communication': ['📧', '💬', '📞', '📠', '📨', '📩', '📮', '✉️', '📬', '📭', '📯', '📢', '📣', '📤', '📥', '📦', '📪', '📫', '📭', '💌'],
  'Social Media': ['👤', '👥', '👨‍💼', '👩‍💼', '👨‍💻', '👩‍💻', '👨‍🎨', '👩‍🎨', '👨‍🎤', '👩‍🎤', '👨‍🏫', '👩‍🏫', '👨‍🏭', '👩‍🏭', '👨‍🔬', '👩‍🔬', '👨‍🔧', '👩‍🔧', '👨‍🚀', '👩‍🚀'],
  'Business': ['💼', '📊', '📈', '📉', '💰', '💵', '💴', '💶', '💷', '💸', '💳', '🧾', '📋', '📑', '📄', '📃', '📜', '📰', '📓', '📔'],
  'Education': ['📚', '📖', '📗', '📘', '📙', '📕', '📓', '📔', '📒', '📃', '📜', '📄', '📑', '🧾', '📝', '✏️', '✒️', '🖊️', '🖋️', '📏'],
  'Entertainment': ['🎬', '🎭', '🎪', '🎨', '🎯', '🎲', '🎮', '🃏', '🀄', '🎴', '🎰', '🎸', '🎹', '🎺', '🎻', '🥁', '🎤', '🎧', '🎵', '🎶'],
  'Food & Drink': ['🍕', '🍔', '🍟', '🌭', '🍿', '🧂', '🥓', '🥚', '🍳', '🥞', '🥐', '🥨', '🧀', '🥖', '🥨', '🥯', '🥞', '🧇', '🥓', '🥩'],
  'Travel': ['✈️', '🚁', '🚀', '🚂', '🚃', '🚄', '🚅', '🚆', '🚇', '🚈', '🚉', '🚊', '🚝', '🚞', '🚋', '🚌', '🚍', '🚎', '🚐', '🚑'],
  'Nature': ['🌍', '🌎', '🌏', '🌐', '🗺️', '🧭', '🏔️', '⛰️', '🌋', '🗻', '🏕️', '🏖️', '🏜️', '🏝️', '🏞️', '🏟️', '🏛️', '🏗️', '🧱', '🏘️'],
  'Sports': ['⚽', '🏀', '🏈', '⚾', '🎾', '🏐', '🏉', '🎱', '🏓', '🏸', '🥅', '🏒', '🏑', '🏏', '⛳', '🏹', '🎣', '🥊', '🥋', '🎽'],
  'Objects': ['⌚', '📱', '📲', '💻', '⌨️', '🖥️', '🖨️', '🖱️', '🖲️', '🕹️', '🗜️', '💾', '💿', '📀', '📼', '📷', '📸', '📹', '🎥', '📽️'],
  'Symbols': ['❤️', '🧡', '💛', '💚', '💙', '💜', '🖤', '🤍', '🤎', '💔', '❣️', '💕', '💞', '💓', '💗', '💖', '💘', '💝', '💟', '☮️'],
  'Flags': ['🏳️', '🏴', '🏁', '🚩', '🏳️‍🌈', '🏳️‍⚧️', '🇺🇳', '🇦🇫', '🇦🇽', '🇦🇱', '🇩🇿', '🇦🇸', '🇦🇩', '🇦🇴', '🇦🇮', '🇦🇶', '🇦🇬', '🇦🇷', '🇦🇲', '🇦🇼'],
  'Misc': ['🔍', '🔎', '🔐', '🔑', '🔒', '🔓', '🔔', '🔕', '📣', '📢', '💬', '💭', '🗯️', '💤', '💢', '💥', '💫', '💦', '💨', '🕳️']
};

function IconPicker({ selectedIcon, onSelectIcon }) {
  const [selectedCategory, setSelectedCategory] = useState('Popular');
  const [searchQuery, setSearchQuery] = useState('');

  const categories = Object.keys(ICON_LIBRARY);
  const filteredIcons = ICON_LIBRARY[selectedCategory].filter(icon => 
    !searchQuery || icon.includes(searchQuery)
  );

  return (
    <div className="border border-gray-300 dark:border-gray-600 rounded-lg p-4 bg-gray-50 dark:bg-gray-800">
      <div className="mb-3">
        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
          Icon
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
        <div className="flex flex-wrap gap-1 mb-3">
          {categories.map((category) => (
            <button
              key={category}
              type="button"
              onClick={() => {
                setSelectedCategory(category);
                setSearchQuery('');
              }}
              className={`px-2 py-1 text-xs rounded transition-colors ${
                selectedCategory === category
                  ? 'bg-blue-600 dark:bg-blue-700 text-white'
                  : 'bg-gray-200 dark:bg-gray-700 text-gray-700 dark:text-gray-300 hover:bg-gray-300 dark:hover:bg-gray-600'
              }`}
            >
              {category}
            </button>
          ))}
        </div>
      </div>
      <div className="border border-gray-200 dark:border-gray-700 rounded-lg p-3 bg-white dark:bg-gray-900 max-h-48 overflow-y-auto">
        <div className="grid grid-cols-8 gap-2">
          {filteredIcons.map((icon, index) => (
            <button
              key={`${icon}-${index}`}
              type="button"
              onClick={() => onSelectIcon(icon)}
              className={`w-10 h-10 flex items-center justify-center text-xl rounded-lg transition-all hover:scale-110 ${
                selectedIcon === icon
                  ? 'bg-blue-600 dark:bg-blue-700 ring-2 ring-blue-500 dark:ring-blue-400'
                  : 'bg-gray-100 dark:bg-gray-800 hover:bg-gray-200 dark:hover:bg-gray-700'
              }`}
              title={icon}
            >
              {icon}
            </button>
          ))}
        </div>
        {filteredIcons.length === 0 && (
          <div className="text-center py-4 text-gray-500 dark:text-gray-400 text-sm">
            No icons found
          </div>
        )}
      </div>
      {selectedIcon && (
        <div className="mt-3 text-sm text-gray-600 dark:text-gray-400">
          Selected: <span className="text-xl">{selectedIcon}</span>
        </div>
      )}
    </div>
  );
}

export default IconPicker;


