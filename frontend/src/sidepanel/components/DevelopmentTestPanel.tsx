interface DevelopmentTestPanelProps {
  selectedTheme: string;
  setSelectedTheme: (theme: string) => void;
  onQuickTest: () => void;
  disabled: boolean;
}

const THEMES = [
  { id: 'modern', name: 'Modern' },
  { id: 'corporate', name: 'Corporate' },
  { id: 'creative', name: 'Creative' },
  { id: 'nordic', name: 'Nordic' }
  //{ id: 'elegant', name: 'Elegant Dark' },
  // { id: 'pastel_mint', name: 'Mint Fresh' },
  // { id: 'pastel_beige', name: 'Beige Minimal' },
  // { id: 'ocean_breeze', name: 'Ocean Breeze' },
  // { id: 'lavender_dream', name: 'Lavender Dream' },
  // { id: 'minimal_sage', name: 'Sage Nature' },
  // { id: 'dusty_rose', name: 'Dusty Rose' },
  // { id: 'sky_blue', name: 'Sky Blue' },
  // { id: 'earthy_sand', name: 'Earthy Sand' },
  // { id: 'soft_lilac', name: 'Soft Lilac' },
  // { id: 'peachy_keen', name: 'Peachy Keen' },
  // { id: 'misty_grey', name: 'Misty Grey' },
  // { id: 'warm_ivory', name: 'Warm Ivory' },
  // { id: 'cool_aqua', name: 'Cool Aqua' },
  // { id: 'vintage_paper', name: 'Vintage Paper' },
  // { id: 'blush_pink', name: 'Blush Pink' },
  // { id: 'lemon_chiffon', name: 'Lemon Chiffon' },
  // { id: 'ice_blue', name: 'Ice Blue' },
  // { id: 'tea_green', name: 'Tea Green' },
  // { id: 'coral_reef', name: 'Coral Reef' },
  // { id: 'nordic_frost', name: 'Nordic Frost' }
];

export default function DevelopmentTestPanel({
  selectedTheme,
  setSelectedTheme,
  onQuickTest,
  disabled
}: DevelopmentTestPanelProps) {
  // Check if running in development mode
  const isDevelopment = import.meta.env.MODE === 'development' || window.location.hostname === 'localhost';

  // Don't render in production
  if (!isDevelopment) {
    return null;
  }

  return (
    <div className="mb-6 bg-gradient-to-r from-purple-500 to-pink-500 rounded-2xl shadow-xl border-2 border-purple-600 overflow-hidden">
      <div className="p-6 space-y-4">
        <div className="flex items-center gap-2 mb-2">
          <svg className="w-5 h-5 text-white" fill="currentColor" viewBox="0 0 20 20">
            <path fillRule="evenodd" d="M12.316 3.051a1 1 0 01.633 1.265l-4 12a1 1 0 11-1.898-.632l4-12a1 1 0 011.265-.633zM5.707 6.293a1 1 0 010 1.414L3.414 10l2.293 2.293a1 1 0 11-1.414 1.414l-3-3a1 1 0 010-1.414l3-3a1 1 0 011.414 0zm8.586 0a1 1 0 011.414 0l3 3a1 1 0 010 1.414l-3 3a1 1 0 11-1.414-1.414L16.586 10l-2.293-2.293a1 1 0 010-1.414z" clipRule="evenodd" />
          </svg>
          <h3 className="text-lg font-bold text-white">🛠️ Development Testing</h3>
        </div>
        
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-semibold text-white mb-2">
              🎨 Theme
            </label>
            <select
              value={selectedTheme}
              onChange={(e) => setSelectedTheme(e.target.value)}
              className="w-full px-3 py-2 bg-white border-2 border-purple-300 rounded-lg focus:ring-4 focus:ring-purple-300 focus:border-purple-400 text-sm font-medium text-gray-900 shadow-md"
              disabled={disabled}
            >
              {THEMES.map(theme => (
                <option key={theme.id} value={theme.id}>
                  {theme.name}
                </option>
              ))}
            </select>
          </div>
          
          <div className="flex items-end">
            <button
              onClick={onQuickTest}
              disabled={disabled}
              className="w-full px-4 py-2 bg-white text-purple-600 font-bold rounded-lg hover:bg-purple-50 transition-all duration-200 shadow-md disabled:opacity-50 disabled:cursor-not-allowed border-2 border-purple-300"
            >
              ⚡ Generate
            </button>
          </div>
        </div>
        
        <p className="text-xs text-purple-100 mt-2">
          💡 This panel only appears in development mode. Selected theme: <strong>{selectedTheme}</strong>
        </p>
      </div>
    </div>
  );
}
