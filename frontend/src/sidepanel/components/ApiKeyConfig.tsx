import { useState } from 'react';
import { useTranslation } from 'react-i18next';

interface ApiKeyConfigProps {
  apiKey: string;
  onApiKeyUpdate: (apiKey: string) => void;
}

function ApiKeyConfig({ apiKey, onApiKeyUpdate }: ApiKeyConfigProps) {
  const { t } = useTranslation();
  const [isEditing, setIsEditing] = useState(false);
  const [tempKey, setTempKey] = useState(apiKey);
  const [showKey, setShowKey] = useState(false);

  const handleSave = () => {
    onApiKeyUpdate(tempKey);
    setIsEditing(false);
  };

  const handleCancel = () => {
    setTempKey(apiKey);
    setIsEditing(false);
  };

  const maskApiKey = (key: string) => {
    if (!key) return '';
    if (key.length <= 8) return '*'.repeat(key.length);
    return key.slice(0, 4) + '*'.repeat(key.length - 8) + key.slice(-4);
  };

  return (
    <div className="bg-emerald-500 rounded-2xl shadow-2xl border-2 border-emerald-600 p-8 mb-8">
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-lg font-bold text-white">{t('apiKey.title')}</h2>
        {!isEditing && apiKey && (
          <button
            className="text-base text-white hover:text-emerald-100 font-bold transition-colors"
            onClick={() => setIsEditing(true)}
          >
            Edit
          </button>
        )}
      </div>

      {!apiKey && !isEditing ? (
        <div className="space-y-4">
          <p className="text-base text-white leading-relaxed font-medium">
            {t('apiKey.description')}
          </p>
          <a
            href="https://makersuite.google.com/app/apikey"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-block text-base text-emerald-100 hover:text-white font-bold underline decoration-2 underline-offset-2 transition-colors"
          >
            https://makersuite.google.com/app/apikey
          </a>
          <button
            className="w-full px-4 py-4 bg-emerald-800 text-white rounded-xl hover:bg-emerald-900 transition-all duration-200 font-bold text-base shadow-2xl hover:shadow-emerald-900/50"
            onClick={() => setIsEditing(true)}
          >
            {t('apiKey.getKey')}
          </button>
        </div>
      ) : isEditing ? (
        <div className="space-y-4">
          <input
            type={showKey ? 'text' : 'password'}
            className="w-full px-5 py-4 bg-white border-2 border-emerald-300 rounded-xl focus:ring-4 focus:ring-emerald-300 focus:border-emerald-400 text-base transition-colors text-gray-900 font-medium shadow-lg"
            placeholder={t('apiKey.placeholder')}
            value={tempKey}
            onChange={(e) => setTempKey(e.target.value)}
          />
          <div className="flex items-center gap-2">
            <input
              type="checkbox"
              id="show-key"
              checked={showKey}
              onChange={(e) => setShowKey(e.target.checked)}
              className="rounded border-gray-300 text-emerald-600 focus:ring-emerald-500 w-5 h-5"
            />
            <label htmlFor="show-key" className="text-base text-white font-bold">
              Show API key
            </label>
          </div>
          <div className="flex gap-3">
            <button
              className="flex-1 px-4 py-4 bg-emerald-800 text-white rounded-xl hover:bg-emerald-900 transition-all duration-200 font-bold text-base disabled:bg-gray-400 disabled:cursor-not-allowed shadow-2xl hover:shadow-emerald-900/50"
              onClick={handleSave}
              disabled={!tempKey.trim()}
            >
              {t('apiKey.save')}
            </button>
            <button
              className="flex-1 px-4 py-4 border-2 border-white text-white rounded-xl hover:bg-white/10 transition-colors font-bold text-base"
              onClick={handleCancel}
            >
              Cancel
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          <p className="text-sm text-emerald-100 font-bold uppercase tracking-wide">Configured</p>
          <div className="flex items-center gap-2">
            <code className="flex-1 px-4 py-3 bg-white border-2 border-emerald-300 rounded-xl text-base font-mono text-gray-900 shadow-lg">
              {showKey ? apiKey : maskApiKey(apiKey)}
            </code>
            <button
              className="px-4 py-3 text-base text-white hover:text-emerald-100 font-bold transition-colors"
              onClick={() => setShowKey(!showKey)}
            >
              {showKey ? 'Hide' : 'Show'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export default ApiKeyConfig;
