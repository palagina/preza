import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { createDodoCheckout } from '../../lib/limitsUtil';
import { trackEvent } from '../../lib/analytics';

interface PaywallModalProps {
  onClose: () => void;
  introFreeLeft?: number;
  monthlyFreeLeft?: number;
  initialEmail?: string;
}

/**
 * Paywall upgrade modal shown to US users who have exhausted their free
 * allotment. Collects/confirms an email and opens the Dodo checkout.
 */
export default function PaywallModal({ onClose, initialEmail = '' }: PaywallModalProps) {
  const { t } = useTranslation();
  const [email, setEmail] = useState(initialEmail);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const emailValid = /.+@.+\..+/.test(email.trim());

  const handleUpgrade = async () => {
    setError(null);
    const finalEmail = email.trim().toLowerCase();
    if (!emailValid) {
      setError(t('paywall.invalidEmail'));
      return;
    }

    setLoading(true);
    trackEvent('paywall_upgrade_clicked');
    try {
      const checkoutUrl = await createDodoCheckout(finalEmail);
      // Open the hosted checkout in a new tab.
      if (typeof chrome !== 'undefined' && chrome.tabs?.create) {
        chrome.tabs.create({ url: checkoutUrl });
      } else {
        window.open(checkoutUrl, '_blank', 'noopener');
      }
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : t('paywall.checkoutError'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full p-6 relative">
        <button
          onClick={onClose}
          aria-label={t('paywall.close')}
          className="absolute top-3 right-3 text-gray-400 hover:text-gray-600 text-xl leading-none"
        >
          ✕
        </button>

        <div className="text-center mb-5">
          <div className="text-4xl mb-2">⭐</div>
          <h2 className="text-2xl font-bold text-emerald-900 mb-1">{t('paywall.title')}</h2>
          <p className="text-sm text-gray-600">{t('paywall.subtitle')}</p>
        </div>

        <ul className="text-sm text-gray-700 space-y-2 mb-5">
          <li className="flex items-start gap-2"><span>✅</span>{t('paywall.benefitUnlimited')}</li>
          <li className="flex items-start gap-2"><span>✅</span>{t('paywall.benefitPriority')}</li>
          <li className="flex items-start gap-2"><span>✅</span>{t('paywall.benefitSupport')}</li>
        </ul>

        <label className="block text-sm font-medium text-gray-700 mb-1" htmlFor="paywall-email">
          {t('paywall.emailLabel')}
        </label>
        <input
          id="paywall-email"
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="you@example.com"
          className="w-full border border-gray-300 rounded-lg px-3 py-2 mb-3 focus:outline-none focus:ring-2 focus:ring-emerald-500"
        />

        {error && <p className="text-sm text-red-600 mb-3">{error}</p>}

        <button
          onClick={handleUpgrade}
          disabled={loading || !emailValid}
          className="w-full bg-emerald-700 hover:bg-emerald-800 disabled:bg-gray-300 disabled:cursor-not-allowed text-white font-semibold rounded-lg px-4 py-3 transition-colors"
        >
          {loading ? t('paywall.redirecting') : t('paywall.upgradeCta')}
        </button>

        <button
          onClick={onClose}
          className="w-full text-gray-500 hover:text-gray-700 text-sm mt-3"
        >
          {t('paywall.maybeLater')}
        </button>
      </div>
    </div>
  );
}
