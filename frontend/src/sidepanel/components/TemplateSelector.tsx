import React, { useState, useRef, useEffect } from 'react';
import { useTranslation } from 'react-i18next';

import navySlide1 from '../../assets/theme-thumbnails/navy/slide1.svg';
import navySlide2 from '../../assets/theme-thumbnails/navy/slide2.svg';
import navySlide3 from '../../assets/theme-thumbnails/navy/slide3.svg';

import emeraldSlide1 from '../../assets/theme-thumbnails/emerald/1.png';
import emeraldSlide2 from '../../assets/theme-thumbnails/emerald/2.png';
import emeraldSlide3 from '../../assets/theme-thumbnails/emerald/3.png';

import executiveGoldSlide1 from '../../assets/theme-thumbnails/executive_gold/slide1.svg';
import executiveGoldSlide2 from '../../assets/theme-thumbnails/executive_gold/slide2.svg';
import executiveGoldSlide3 from '../../assets/theme-thumbnails/executive_gold/slide3.svg';

interface TemplateConfig {
  id: string;
  nameKey: string;
  descriptionKey: string;
  thumbnails: [string, string, string];
}

const TEMPLATES: TemplateConfig[] = [
  {
    id: 'navy',
    nameKey: 'template.navy.name',
    descriptionKey: 'template.navy.description',
    thumbnails: [navySlide1, navySlide2, navySlide3],
  },
  {
    id: 'emerald',
    nameKey: 'template.emerald.name',
    descriptionKey: 'template.emerald.description',
    thumbnails: [emeraldSlide1, emeraldSlide2, emeraldSlide3],
  },
  {
    id: 'executive_gold',
    nameKey: 'template.gold.name',
    descriptionKey: 'template.gold.description',
    thumbnails: [executiveGoldSlide1, executiveGoldSlide2, executiveGoldSlide3],
  },
];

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
    onTemplateChange(id);
    setIsOpen(false);
  };

  const Thumbnails: React.FC<{ thumbnails: TemplateConfig['thumbnails']; interactive?: boolean }> = ({
    thumbnails,
    interactive = false,
  }) => {
    const PREVIEW_W = 320;
    const PREVIEW_H = 192;
    const PADDING = 8;

    const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));

    const showPreview = (src: string, target: HTMLElement) => {
      const rect = target.getBoundingClientRect();
      const preferredLeft = rect.right + 12;
      const preferredTop = rect.top;
      const maxLeft = window.innerWidth - PREVIEW_W - PADDING;
      const maxTop = window.innerHeight - PREVIEW_H - PADDING;

      const left = clamp(preferredLeft, PADDING, Math.max(PADDING, maxLeft));
      const top = clamp(preferredTop, PADDING, Math.max(PADDING, maxTop));

      setHoverPreview({ src, left, top });
    };

    return (
      <div
        className="flex gap-2 flex-shrink-0"
        onMouseLeave={interactive ? () => setHoverPreview(null) : undefined}
      >
        {thumbnails.map((src, index) => (
          <img
            key={`${src}-${index}`}
            src={src}
            alt=""
            aria-hidden="true"
            className={`w-20 h-[45px] object-cover rounded border border-gray-200 ${
              interactive ? 'cursor-zoom-in' : ''
            }`}
            loading="lazy"
            onMouseEnter={interactive ? (e) => showPreview(src, e.currentTarget) : undefined}
          />
        ))}
      </div>
    );
  };

  return (
    <div
      className="mb-4 relative"
      ref={dropdownRef}
      onMouseLeave={() => setIsOpen(false)}
    >
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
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
          className="absolute z-50 mt-0 w-full bg-white border-2 border-gray-300 rounded-lg shadow-lg max-h-96 overflow-y-auto"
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
                <Thumbnails thumbnails={tpl.thumbnails} interactive />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-gray-900">
                      {t(tpl.nameKey, 'Navy Professional')}
                    </span>
                    {selectedTemplateId === tpl.id && (
                      <span className="text-xs text-emerald-600 font-medium">✓</span>
                    )}
                  </div>
                  <p className="text-xs text-gray-600 line-clamp-2">
                    {t(tpl.descriptionKey, 'Clean dark navy theme with teal accents')}
                  </p>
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
