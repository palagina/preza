import React, { useState, useRef, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { trackEvent } from '../../lib/analytics';

import navySlide1 from '../../assets/theme-thumbnails/navy/1.png';
import navySlide2 from '../../assets/theme-thumbnails/navy/2.png';
import navySlide3 from '../../assets/theme-thumbnails/navy/3.png';

import emeraldSlide1 from '../../assets/theme-thumbnails/emerald/1.png';
import emeraldSlide2 from '../../assets/theme-thumbnails/emerald/2.png';
import emeraldSlide3 from '../../assets/theme-thumbnails/emerald/3.png';

import executiveGoldSlide1 from '../../assets/theme-thumbnails/executive_gold/1.png';
import executiveGoldSlide2 from '../../assets/theme-thumbnails/executive_gold/2.png';
import executiveGoldSlide3 from '../../assets/theme-thumbnails/executive_gold/3.png';

import executiveGreenSlide1 from '../../assets/theme-thumbnails/executive_green/1.png';
import executiveGreenSlide2 from '../../assets/theme-thumbnails/executive_green/2.png';
import executiveGreenSlide3 from '../../assets/theme-thumbnails/executive_green/3.png';

import purpleSlide1 from '../../assets/theme-thumbnails/purple/1.png';
import purpleSlide2 from '../../assets/theme-thumbnails/purple/2.png';
import purpleSlide3 from '../../assets/theme-thumbnails/purple/3.png';

import redSlide1 from '../../assets/theme-thumbnails/red/1.png';
import redSlide2 from '../../assets/theme-thumbnails/red/2.png';
import redSlide3 from '../../assets/theme-thumbnails/red/3.png';


interface TemplateConfig {
  id: string;
  nameKey: string;
  thumbnails: [string, string, string];
}

const TEMPLATES: TemplateConfig[] = [
  {
    id: 'navy',
    nameKey: 'template.navy.name',
    thumbnails: [navySlide1, navySlide2, navySlide3],
  },
  {
    id: 'emerald',
    nameKey: 'template.emerald.name',
    thumbnails: [emeraldSlide1, emeraldSlide2, emeraldSlide3],
  },
  {
    id: 'executive_gold',
    nameKey: 'template.gold.name',
    thumbnails: [executiveGoldSlide1, executiveGoldSlide2, executiveGoldSlide3],
  },
  {
    id: 'executive_green',
    nameKey: 'template.exegreen.name',
    thumbnails: [executiveGreenSlide1, executiveGreenSlide2, executiveGreenSlide3],
  },
  {
    id: 'purple',
    nameKey: 'template.purple.name',
    thumbnails: [purpleSlide1, purpleSlide2, purpleSlide3],
  },
  {
    id: 'red',
    nameKey: 'template.red.name',
    thumbnails: [redSlide1, redSlide2, redSlide3],
  },
];

// Memoized Thumbnails component to prevent re-renders
const Thumbnails = React.memo<{
  thumbnails: [string, string, string];
  interactive?: boolean;
  onShowPreview?: (src: string, target: HTMLElement) => void;
  onHidePreview?: () => void;
}>(({ thumbnails, interactive = false, onShowPreview, onHidePreview }) => {
  return (
    <div
      className="flex gap-2 flex-shrink-0"
      onMouseLeave={interactive ? onHidePreview : undefined}
    >
      {thumbnails.map((src, index) => (
        <img
          key={`${src}-${index}`}
          src={src}
          alt=""
          aria-hidden="true"
          className={`w-24 h-[54px] object-cover rounded border border-gray-200 ${
            interactive ? 'cursor-zoom-in' : ''
          }`}
          loading="lazy"
          onMouseEnter={
            interactive && onShowPreview
              ? (e) => onShowPreview(src, e.currentTarget)
              : undefined
          }
        />
      ))}
    </div>
  );
});

Thumbnails.displayName = 'Thumbnails';

interface TemplateSelectorProps {
  selectedTemplateId: string;
  onTemplateChange: (templateId: string) => void;
}

export const TemplateSelector: React.FC<TemplateSelectorProps> = ({
  selectedTemplateId,
  onTemplateChange,
}) => {
  const { t } = useTranslation();
  const selected = TEMPLATES.find((tpl) => tpl.id === selectedTemplateId) || TEMPLATES[0];
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const [hoverPreview, setHoverPreview] = useState<null | {
    src: string;
    top: number;
    left: number;
  }>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    if (!isOpen) {
      setHoverPreview(null);
    }
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;

    const clear = () => setHoverPreview(null);
    window.addEventListener('resize', clear);
    window.addEventListener('scroll', clear, true);
    return () => {
      window.removeEventListener('resize', clear);
      window.removeEventListener('scroll', clear, true);
    };
  }, [isOpen]);

  const handleSelect = (id: string) => {
    trackEvent('template_selected', { template: id });
    onTemplateChange(id);
    setIsOpen(false);
  };

  const handleToggle = () => {
    const next = !isOpen;
    if (next) {
      trackEvent('template_dropdown_opened');
    }
    setIsOpen(next);
  };

  const PREVIEW_W = 320;
  const PREVIEW_H = 192;
  const PADDING = 8;

  const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));

  const handleShowPreview = React.useCallback((src: string, target: HTMLElement) => {
    const rect = target.getBoundingClientRect();
    const preferredLeft = rect.right + 12;
    const preferredTop = rect.top;
    const maxLeft = window.innerWidth - PREVIEW_W - PADDING;
    const maxTop = window.innerHeight - PREVIEW_H - PADDING;

    const left = clamp(preferredLeft, PADDING, Math.max(PADDING, maxLeft));
    const top = clamp(preferredTop, PADDING, Math.max(PADDING, maxTop));

    setHoverPreview({ src, left, top });
  }, []);

  const handleHidePreview = React.useCallback(() => {
    setHoverPreview(null);
  }, []);

  return (
    <div
      className="mb-4 relative"
      ref={dropdownRef}
      onMouseLeave={() => setIsOpen(false)}
    >
      <button
        type="button"
        onClick={handleToggle}
        aria-expanded={isOpen}
        aria-haspopup="listbox"
        className="w-full border-2 border-gray-300 rounded-lg p-3 bg-white hover:border-gray-400 transition-all flex items-center justify-between"
      >
        <div className="flex items-center gap-3 flex-1">
          <Thumbnails thumbnails={selected.thumbnails} />
          <span className="font-semibold text-gray-900">
            {t(selected.nameKey, 'Navy Professional')}
          </span>
        </div>
        <svg
          className={`w-5 h-5 text-gray-500 transition-transform ${isOpen ? 'rotate-180' : ''}`}
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
        >
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
        </svg>
      </button>

      {isOpen && (
        <div
          role="listbox"
          className="absolute z-50 mt-0 w-full bg-white border-2 border-gray-300 rounded-lg shadow-lg max-h-72 overflow-y-auto pb-1"
          onScroll={() => setHoverPreview(null)}
        >
          {TEMPLATES.map((tpl) => (
            <button
              key={tpl.id}
              role="option"
              aria-selected={selectedTemplateId === tpl.id}
              onClick={() => handleSelect(tpl.id)}
              className={`w-full text-left cursor-pointer border-b border-gray-200 p-3 transition-all last:border-b-0 focus:outline-none focus:ring-2 focus:ring-inset focus:ring-emerald-500 ${
                selectedTemplateId === tpl.id ? 'bg-emerald-50' : 'hover:bg-gray-50'
              }`}
            >
              <div className="flex items-center gap-3">
                <Thumbnails
                  thumbnails={tpl.thumbnails}
                  interactive
                  onShowPreview={handleShowPreview}
                  onHidePreview={handleHidePreview}
                />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-gray-900">
                      {t(tpl.nameKey, 'Navy Professional')}
                    </span>
                    {selectedTemplateId === tpl.id && (
                      <span className="text-xs text-emerald-600 font-medium">✓</span>
                    )}
                  </div>
                </div>
              </div>
            </button>
          ))}
        </div>
      )}

      {isOpen && hoverPreview && (
        <div
          className="fixed z-[60] pointer-events-none"
          style={{ top: hoverPreview.top, left: hoverPreview.left }}
          aria-hidden="true"
        >
          <div className="bg-white border border-gray-200 rounded-lg shadow-lg p-2">
            <img
              src={hoverPreview.src}
              alt=""
              className="w-80 h-48 object-contain rounded"
              loading="eager"
            />
          </div>
        </div>
      )}
    </div>
  );
};
