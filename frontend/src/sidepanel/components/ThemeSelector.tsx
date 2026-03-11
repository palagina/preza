import React, { useState, useRef, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { getAllThemes } from '../../themes';
import type { ThemeConfig } from '../../themes';

interface ThemeSelectorProps {
  selectedThemeId: string;
  onThemeChange: (themeId: string) => void;
}

export const ThemeSelector: React.FC<ThemeSelectorProps> = ({ selectedThemeId, onThemeChange }) => {
  const { t } = useTranslation();
  const themes = getAllThemes();
  const selectedTheme = themes.find(t => t.id === selectedThemeId) || themes[0];
  const [isOpen, setIsOpen] = useState(false);
  const [hoveredImage, setHoveredImage] = useState<string | null>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleThemeSelect = (themeId: string) => {
    onThemeChange(themeId);
    setIsOpen(false);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') setIsOpen(false);
  };

  return (
    <div className="mb-4 relative" ref={dropdownRef} onKeyDown={handleKeyDown}>
      {/* Dropdown button - shows selected theme */}
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        aria-expanded={isOpen}
        aria-haspopup="listbox"
        aria-controls="theme-listbox"
        aria-label={`Select theme, currently ${selectedTheme.name}`}
        className="w-full border-2 border-gray-300 rounded-lg p-3 bg-white hover:border-gray-400 transition-all flex items-center justify-between"
      >
        <div className="flex items-center gap-3 flex-1">
          {/* Selected theme thumbnails */}
          <div className="flex gap-2 flex-shrink-0">
            {selectedTheme.thumbnails.map((thumbnail, idx) => (
              <div
                key={idx}
                className="w-24 h-[54px] rounded border border-gray-200 overflow-hidden bg-gray-100"
                onMouseEnter={() => setHoveredImage(thumbnail)}
                onMouseLeave={() => setHoveredImage(null)}
              >
                <img
                  src={thumbnail}
                  alt={`${selectedTheme.name} preview ${idx + 1}`}
                  className="w-full h-full object-contain"
                />
              </div>
            ))}
          </div>
          
          {/* Selected theme name */}
          <div className="text-left">
            <h3 className="font-semibold text-gray-900">{selectedTheme.name}</h3>
          </div>
        </div>
        
        {/* Dropdown arrow */}
        <svg
          className={`w-5 h-5 text-gray-500 transition-transform ${isOpen ? 'rotate-180' : ''}`}
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
        >
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
        </svg>
      </button>

      {/* Dropdown menu */}
      {isOpen && (
        <div
          id="theme-listbox"
          role="listbox"
          aria-label="Available themes"
          className="absolute z-50 mt-2 w-full bg-white border-2 border-gray-300 rounded-lg shadow-lg max-h-96 overflow-y-auto"
        >
          {themes.map((theme: ThemeConfig) => (
            <button
              key={theme.id}
              role="option"
              aria-selected={selectedThemeId === theme.id}
              onClick={() => handleThemeSelect(theme.id)}
              className={`w-full text-left cursor-pointer border-b border-gray-200 p-3 transition-all last:border-b-0 focus:outline-none focus:ring-2 focus:ring-inset focus:ring-blue-500 ${
                selectedThemeId === theme.id
                  ? 'bg-blue-50'
                  : 'hover:bg-gray-50'
              }`}
            >
              <div className="flex items-center gap-3">
                {/* Theme thumbnails - bigger */}
                <div className="flex gap-2 flex-shrink-0">
                  {theme.thumbnails.map((thumbnail, idx) => (
                    <div
                      key={idx}
                      className="w-24 h-[54px] rounded border border-gray-200 overflow-hidden bg-gray-100 relative"
                      onMouseEnter={() => setHoveredImage(thumbnail)}
                      onMouseLeave={() => setHoveredImage(null)}
                    >
                      <img
                        src={thumbnail}
                        alt={`${theme.name} preview ${idx + 1}`}
                        className="w-full h-full object-contain"
                        onError={(e) => {
                          const target = e.target as HTMLImageElement;
                          target.style.display = 'none';
                          const parent = target.parentElement;
                          if (parent) {
                            parent.style.backgroundColor = '#e5e7eb';
                          }
                        }}
                      />
                    </div>
                  ))}
                </div>

                {/* Theme info - narrower */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-1">
                    <h3 className="font-semibold text-gray-900">{theme.name}</h3>
                    {selectedThemeId === theme.id && (
                      <span className="text-xs text-blue-600 font-medium">✓</span>
                    )}
                  </div>
                  <p className="text-xs text-gray-600 line-clamp-2">{t(`theme.descriptions.${theme.id}`, theme.description)}</p>
                </div>
              </div>
            </button>
          ))}
        </div>
      )}
      
      {/* Hover preview popup */}
      {hoveredImage && (
        <div className="fixed z-[100] pointer-events-none"
             style={{
               left: '50%',
               top: '50%',
               transform: 'translate(-50%, -50%)'
             }}>
          <div className="bg-white border-2 border-gray-400 rounded-lg shadow-2xl p-2">
            <img
              src={hoveredImage}
              alt="Theme preview"
              className="w-96 h-auto rounded"
              style={{ maxHeight: '400px', objectFit: 'contain' }}
            />
          </div>
        </div>
      )}
    </div>
  );
};
