import { useState } from 'react';

import type { TFunction } from 'i18next';
import { trackEvent } from '../../lib/analytics';

export default function AccordionInstructions({ t }: { t: TFunction }) {
  const [open, setOpen] = useState(false);
  const handleToggle = () => {
    if (!open) trackEvent('instructions_expanded');
    setOpen((v) => !v);
  };
  return (
    <div className="bg-white/10 rounded-lg border border-white/20">
      <button
        className="w-full flex items-center justify-between px-3 py-2 focus:outline-none text-left"
        onClick={handleToggle}
        aria-expanded={open}
        aria-controls="instructions-content"
      >
        <span className="text-base font-semibold text-white">{t('instructions.title')}</span>
        <svg className={`w-4 h-4 text-white transition-transform ${open ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" /></svg>
      </button>
      <div
        id="instructions-content"
        className={`overflow-hidden transition-all duration-400 ease-in-out px-3 ${open ? 'pb-2 pt-1 max-h-40 opacity-100' : 'max-h-0 opacity-0'}`}
        style={{
          transitionProperty: 'max-height, opacity, padding',
        }}
        aria-hidden={!open}
      >
        <ul className="list-disc list-inside text-xs text-white leading-relaxed mb-1 space-y-0.5">
          {t('instructions.description')
            .split('\n')
            .map((line: string, index: number) => (
              <li key={index}>{line.replace(/^•\s*/, '')}</li>
            ))}
        </ul>
      </div>
    </div>
  );
}
