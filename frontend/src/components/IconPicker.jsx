import React, { useState } from 'react';
import * as HeroIcons from '@heroicons/react/24/outline';

// Heroicons organized by category
// Using outline style (24x24) - can be changed to 'solid' or 'mini' if preferred
const ICON_LIBRARY = {
  'Popular': [
    'StarIcon', 'FireIcon', 'SparklesIcon', 'RocketLaunchIcon', 
    'LightBulbIcon', 'PaintBrushIcon', 'GlobeAltIcon', 'DevicePhoneMobileIcon',
    'ComputerDesktopIcon', 'HomeIcon', 'ShoppingCartIcon', 'EnvelopeIcon',
    'BriefcaseIcon', 'HeartIcon', 'BookmarkIcon', 'TagIcon', 'SparklesIcon',
    'BoltIcon', 'GiftIcon', 'TrophyIcon'
  ],
  'Technology': [
    'ComputerDesktopIcon', 'DevicePhoneMobileIcon', 'CpuChipIcon', 'ServerIcon',
    'WifiIcon', 'Battery100Icon', 'BoltIcon', 'PlugIcon', 'CameraIcon',
    'VideoCameraIcon', 'MicrophoneIcon', 'RadioIcon', 'TvIcon', 'PrinterIcon',
    'CommandLineIcon', 'CodeBracketIcon', 'CircleStackIcon', 'CloudIcon',
    'CogIcon', 'KeyIcon'
  ],
  'Communication': [
    'EnvelopeIcon', 'ChatBubbleLeftRightIcon', 'PhoneIcon', 'PaperAirplaneIcon',
    'InboxIcon', 'MegaphoneIcon', 'SpeakerWaveIcon', 'ChatBubbleBottomCenterTextIcon',
    'EnvelopeOpenIcon', 'BellIcon', 'BellAlertIcon', 'ShareIcon',
    'LinkIcon', 'AtSymbolIcon', 'HashtagIcon'
  ],
  'Social': [
    'UserIcon', 'UsersIcon', 'UserGroupIcon', 'UserCircleIcon',
    'IdentificationIcon', 'FaceSmileIcon', 'HandRaisedIcon', 'HeartIcon',
    'ChatBubbleLeftRightIcon', 'ShareIcon', 'LinkIcon', 'GlobeAltIcon',
    'UserPlusIcon', 'UserMinusIcon'
  ],
  'Business': [
    'BriefcaseIcon', 'ChartBarIcon', 'ChartBarSquareIcon', 'CurrencyDollarIcon',
    'BanknotesIcon', 'CreditCardIcon', 'DocumentTextIcon', 'ClipboardDocumentIcon',
    'DocumentDuplicateIcon', 'NewspaperIcon', 'BookOpenIcon', 'CalculatorIcon',
    'BuildingOfficeIcon', 'BuildingStorefrontIcon', 'BuildingLibraryIcon'
  ],
  'Education': [
    'BookOpenIcon', 'AcademicCapIcon', 'PencilIcon', 'PencilSquareIcon',
    'DocumentTextIcon', 'ClipboardDocumentListIcon', 'MagnifyingGlassIcon',
    'LightBulbIcon', 'TrophyIcon', 'BookmarkIcon', 'DocumentMagnifyingGlassIcon',
    'GraduationCapIcon', 'ClipboardIcon'
  ],
  'Entertainment': [
    'FilmIcon', 'MusicalNoteIcon', 'SpeakerWaveIcon', 'VideoCameraIcon',
    'PlayIcon', 'PauseIcon', 'StopIcon', 'ForwardIcon', 'BackwardIcon',
    'TrophyIcon', 'GiftIcon', 'SparklesIcon', 'FireIcon', 'StarIcon',
    'PhotoIcon', 'CameraIcon'
  ],
  'Food & Drink': [
    'CakeIcon', 'CoffeeIcon', 'BeakerIcon', 'WineGlassIcon',
    'ShoppingBagIcon', 'ShoppingCartIcon', 'GiftIcon', 'SparklesIcon',
    'FireIcon', 'BoltIcon'
  ],
  'Travel': [
    'PaperAirplaneIcon', 'MapPinIcon', 'GlobeAltIcon', 'MapIcon',
    'BuildingOfficeIcon', 'HomeIcon', 'BuildingStorefrontIcon', 'BuildingLibraryIcon',
    'TruckIcon', 'CarIcon', 'BicycleIcon', 'FlagIcon',
    'SunIcon', 'MoonIcon'
  ],
  'Nature': [
    'SunIcon', 'MoonIcon', 'CloudIcon', 'BoltIcon',
    'FireIcon', 'LeafIcon', 'TreeIcon', 'MountainIcon',
    'MapIcon', 'GlobeAltIcon', 'MapPinIcon', 'FlagIcon',
    'SparklesIcon', 'StarIcon'
  ],
  'Sports': [
    'TrophyIcon', 'StarIcon', 'FireIcon', 'BoltIcon',
    'HeartIcon', 'HandRaisedIcon', 'SparklesIcon', 'GiftIcon',
    'FlagIcon', 'TargetIcon'
  ],
  'Objects': [
    'ClockIcon', 'CalendarIcon', 'FolderIcon', 'DocumentIcon',
    'PhotoIcon', 'VideoCameraIcon', 'MusicalNoteIcon', 'GiftIcon',
    'ShoppingBagIcon', 'WrenchIcon', 'CogIcon', 'KeyIcon',
    'LockClosedIcon', 'LockOpenIcon', 'TagIcon'
  ],
  'Symbols': [
    'HeartIcon', 'StarIcon', 'CheckIcon', 'XMarkIcon',
    'PlusIcon', 'MinusIcon', 'ExclamationTriangleIcon', 'InformationCircleIcon',
    'QuestionMarkCircleIcon', 'ShieldCheckIcon', 'LockClosedIcon', 'KeyIcon',
    'FireIcon', 'BoltIcon', 'SparklesIcon'
  ],
  'Misc': [
    'MagnifyingGlassIcon', 'CogIcon', 'KeyIcon', 'LockClosedIcon',
    'LockOpenIcon', 'BellIcon', 'BellAlertIcon', 'MegaphoneIcon',
    'ChatBubbleLeftRightIcon', 'LightBulbIcon', 'BoltIcon', 'SparklesIcon',
    'QuestionMarkCircleIcon', 'InformationCircleIcon', 'ExclamationTriangleIcon'
  ]
};

function IconPicker({ selectedIcon, onSelectIcon }) {
  const [selectedCategory, setSelectedCategory] = useState('Popular');
  const [searchQuery, setSearchQuery] = useState('');

  const categories = Object.keys(ICON_LIBRARY);
  
  // Filter icons by search query (case-insensitive)
  const filteredIcons = ICON_LIBRARY[selectedCategory].filter(iconName => 
    !searchQuery || iconName.toLowerCase().includes(searchQuery.toLowerCase())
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
