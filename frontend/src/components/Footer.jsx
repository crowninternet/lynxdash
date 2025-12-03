import React from 'react';
import { Link } from 'react-router-dom';

function Footer({ className = "" }) {
  return (
    <footer className={`mt-6 pt-4 border-t border-gray-200 dark:border-gray-700 ${className}`}>
      <div className="flex flex-wrap justify-center items-center gap-4 text-xs text-gray-500 dark:text-gray-400">
        <Link 
          to="/privacy-policy" 
          className="hover:text-blue-600 dark:hover:text-blue-400 transition-colors"
        >
          Privacy Policy
        </Link>
        <span className="text-gray-400 dark:text-gray-600">•</span>
        <Link 
          to="/terms-of-use" 
          className="hover:text-blue-600 dark:hover:text-blue-400 transition-colors"
        >
          Terms of Use
        </Link>
      </div>
    </footer>
  );
}

export default Footer;

