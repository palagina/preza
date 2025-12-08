import { useState } from 'react';

export default function AccordionInstructions({ t }: { t: any }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="bg-white/10 rounded-lg border border-white/20">
      <button
        className="w-full flex items-center justify-between px-3 py-2 focus:outline-none text-left"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-controls="instructions-content"
      >
        <span className="text-base font-semibold text-white/90">{t('instructions.title')}</span>
        <svg className={`w-4 h-4 text-white/80 transition-transform ${open ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" /></svg>
      </button>
      <div
        id="instructions-content"
        className={`overflow-hidden transition-all duration-400 ease-in-out px-3 ${open ? 'pb-2 pt-1 max-h-40 opacity-100' : 'max-h-0 opacity-0'}`}
        style={{
          transitionProperty: 'max-height, opacity, padding',
        }}
        aria-hidden={!open}
      >
        <ul className="list-disc list-inside text-xs text-white/90 leading-relaxed mb-1 space-y-0.5">
          {t('instructions.description')
            .split('\n')
            .map((line: string, index: number) => (
              <li key={index}>{line.replace(/^•\s*/, '')}</li>
            ))}
        </ul>
        <p className="text-[11px] text-white/70 font-medium">
          {t('instructions.supportedFormats')}
        </p>
      </div>
    </div>
  );
}
