import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { createDodoCheckout, setUserEmail } from '../../lib/limitsUtil';
import { signInWithGoogle } from '../../lib/googleAuth';
import { trackEvent } from '../../lib/analytics';

interface PaywallModalProps {
  onClose: () => void;
  introFreeLeft?: number;
  monthlyFreeLeft?: number;
  pricing?: { monthly: number; yearly: number; currency: string };
  initialEmail?: string;
  onSignedIn?: (result: { email: string; restored: boolean }) => boolean | void | Promise<boolean | void>;
}

/**
 * Paywall upgrade modal shown to US users who have exhausted their free
 * allotment. Requires a Google sign-in, then opens the Dodo checkout.
 */
export default function PaywallModal({
  onClose,
  initialEmail = '',
  pricing = { monthly: 3.99, yearly: 24.99, currency: 'USD' },
  onSignedIn,
}: PaywallModalProps) {
  const { t } = useTranslation();
  const [email, setEmail] = useState(initialEmail);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [signInNotice, setSignInNotice] = useState<string | null>(null);
  const formatPrice = (amount: number) =>
    new Intl.NumberFormat(undefined, { style: 'currency', currency: pricing.currency }).format(amount);

  const handleSignIn = async () => {
    setError(null);
    setLoading(true);
    try {
      const result = await signInWithGoogle();
      setEmail(result.email);
      await setUserEmail(result.email);
      trackEvent('google_signin_completed');
      const subscribed = await onSignedIn?.(result);
      if (!result.restored && !subscribed) {
        setSignInNotice(t('paywall.subscriptionNotFound'));
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : t('paywall.signInError'));
    } finally {
      setLoading(false);
    }
  };

  const handleUpgrade = async (plan: 'monthly' | 'yearly') => {
    setError(null);
    setLoading(true);
    trackEvent('paywall_upgrade_clicked', { plan });
    try {
      const checkoutUrl = await createDodoCheckout(plan);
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
          <li className="flex items-start gap-2"><span>✅</span>{t('paywall.benefitPresentations')}</li>
        </ul>

        {error && <p className="text-sm text-red-600 mb-3">{error}</p>}
        {signInNotice && <p className="text-sm text-amber-800 mb-3">{signInNotice}</p>}

        {email ? (
          <>
            <p className="text-sm text-gray-700 mb-3">
              {t('paywall.signedInAs')} <span className="font-semibold">{email}</span>
            </p>
            <button
              onClick={() => handleUpgrade('yearly')}
              disabled={loading}
              className="w-full bg-emerald-700 hover:bg-emerald-800 disabled:bg-gray-300 disabled:cursor-not-allowed text-white font-semibold rounded-lg px-4 py-3 transition-colors"
            >
              {loading ? t('paywall.redirecting') : `${t('paywall.upgradeYearly')} — ${formatPrice(pricing.yearly)}/year`}
            </button>
            <button
              onClick={() => handleUpgrade('monthly')}
              disabled={loading}
              className="w-full mt-2 border border-emerald-700 text-emerald-800 hover:bg-emerald-50 disabled:text-gray-400 disabled:border-gray-300 disabled:cursor-not-allowed font-semibold rounded-lg px-4 py-3 transition-colors"
            >
              {t('paywall.upgradeMonthly')} — {formatPrice(pricing.monthly)}/month
            </button>
            <button
              onClick={handleSignIn}
              disabled={loading}
              className="w-full text-gray-500 hover:text-gray-700 disabled:text-gray-300 text-xs mt-3 underline underline-offset-2"
            >
              {t('paywall.alreadySubscribed')}
            </button>
          </>
        ) : (
          <button
            onClick={handleSignIn}
            disabled={loading}
            className="w-full flex items-center justify-center gap-2 bg-white border border-gray-300 hover:bg-gray-50 disabled:bg-gray-100 disabled:cursor-not-allowed text-gray-700 font-semibold rounded-lg px-4 py-3 transition-colors"
          >
            <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
              <path fill="#4285F4" d="M45.12 24.5c0-1.56-.14-3.06-.4-4.5H24v8.51h11.84c-.51 2.75-2.06 5.08-4.39 6.64v5.52h7.11c4.16-3.83 6.56-9.47 6.56-16.17z" />
              <path fill="#34A853" d="M24 46c5.94 0 10.92-1.97 14.56-5.33l-7.11-5.52c-1.97 1.32-4.49 2.1-7.45 2.1-5.73 0-10.58-3.87-12.31-9.07H4.34v5.7C7.96 41.07 15.4 46 24 46z" />
              <path fill="#FBBC05" d="M11.69 28.18C11.25 26.86 11 25.45 11 24s.25-2.86.69-4.18v-5.7H4.34C2.85 17.09 2 20.45 2 24s.85 6.91 2.34 9.88l7.35-5.7z" />
              <path fill="#EA4335" d="M24 10.75c3.23 0 6.13 1.11 8.41 3.29l6.31-6.31C34.91 4.18 29.93 2 24 2 15.4 2 7.96 6.93 4.34 14.12l7.35 5.7c1.73-5.2 6.58-9.07 12.31-9.07z" />
            </svg>
            {loading ? t('paywall.signingIn') : t('paywall.signInWithGoogle')}
          </button>
        )}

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
