import { useTranslation } from 'react-i18next';
import { trackEvent } from '../../lib/analytics';

const languages = [
  { code: 'en', name: 'English', flag: '🇺🇸' },
  { code: 'ru', name: 'Русский', flag: '🇷🇺' },
  { code: 'es', name: 'Español', flag: '🇪🇸' },
  { code: 'de', name: 'Deutsch', flag: '🇩🇪' },
  { code: 'fr', name: 'Français', flag: '🇫🇷' },
  { code: 'zh', name: '中文', flag: '🇨🇳' },
  { code: 'ja', name: '日本語', flag: '🇯🇵' },
];

export default function LanguageSelector() {
  const { i18n } = useTranslation();

  const handleLanguageChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    trackEvent('language_changed', { language: e.target.value });
    i18n.changeLanguage(e.target.value);
  };

  return (
    <div className="flex-shrink-0">
      <select
        value={i18n.language}
        onChange={handleLanguageChange}
        aria-label="Select interface language"
        className="px-3 py-2 bg-white border-2 border-emerald-600 rounded-lg shadow-md text-sm font-bold text-gray-900 focus:ring-2 focus:ring-emerald-500 focus:outline-none cursor-pointer hover:bg-emerald-50 transition-colors"
      >
        {languages.map((lang) => (
          <option key={lang.code} value={lang.code}>
            {lang.flag} {lang.code.toUpperCase()}
          </option>
        ))}
      </select>
    </div>
  );
}
