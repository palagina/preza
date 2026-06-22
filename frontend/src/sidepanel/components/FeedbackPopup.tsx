import { useState, useEffect, useRef, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import Rating from './Rating';
import { BACKEND_URL } from '../../lib/config';
import { trackEvent } from '../../lib/analytics';

interface FeedbackPopupProps {
  presentationId: string | null;
  onClose: () => void;
  onStarClick?: () => void;
  userAlreadyRated: boolean;
}

export default function FeedbackPopup({ presentationId, onClose, onStarClick, userAlreadyRated }: FeedbackPopupProps) {
  const { t } = useTranslation();
  const [step, setStep] = useState<'question' | 'negative-feedback' | 'rating' | 'thank-you'>('question');
  const [reportText, setReportText] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const dialogRef = useRef<HTMLDivElement>(null);

  // Focus trap: keep focus inside dialog
  const handleKeyDown = useCallback((e: KeyboardEvent) => {
    if (e.key === 'Escape') {
      onClose();
      return;
    }
    if (e.key !== 'Tab' || !dialogRef.current) return;
    const focusable = dialogRef.current.querySelectorAll<HTMLElement>(
      'button:not([disabled]), textarea, [tabindex]:not([tabindex="-1"])'
    );
    if (focusable.length === 0) return;
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  }, [onClose]);

  useEffect(() => {
    document.addEventListener('keydown', handleKeyDown);
    // Auto-focus first interactive element
    const timer = setTimeout(() => {
      const first = dialogRef.current?.querySelector<HTMLElement>('button:not([disabled])');
      first?.focus();
    }, 0);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      clearTimeout(timer);
    };
  }, [handleKeyDown]);

  const handleYes = async () => {
    if (!presentationId) {
      onClose();
      return;
    }

    setIsSubmitting(true);
    trackEvent('feedback_positive');
    try {
      // Send userHappy: true to backend
      await fetch(`${BACKEND_URL}/api/presentations/${presentationId}/feedback`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ userHappy: true }),
      });

      // Check if user already rated
      if (userAlreadyRated) {
        setStep('thank-you');
        setTimeout(() => onClose(), 2000);
      } else {
        setStep('rating');
      }
    } catch (error) {
      // Silent failure - still proceed to next step
      if (userAlreadyRated) {
        setStep('thank-you');
        setTimeout(() => onClose(), 2000);
      } else {
        setStep('rating');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleNo = async () => {
    if (!presentationId) {
      onClose();
      return;
    }

    setIsSubmitting(true);
    trackEvent('feedback_negative');
    try {
      // Send userHappy: false to backend
      await fetch(`${BACKEND_URL}/api/presentations/${presentationId}/feedback`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ userHappy: false }),
      });

      setStep('negative-feedback');
    } catch (error) {
      // Silent failure - still show feedback form
      setStep('negative-feedback');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSubmitReport = async () => {
    if (!presentationId || !reportText.trim()) return;

    setIsSubmitting(true);
    trackEvent('report_submitted');
    try {
      await fetch(`${BACKEND_URL}/api/presentations/${presentationId}/feedback`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ reportText: reportText.trim() }),
      });

      setStep('thank-you');
      setTimeout(() => onClose(), 2000);
    } catch (error) {
      // Silent failure - show thank you anyway to not disrupt UX
      setStep('thank-you');
      setTimeout(() => onClose(), 2000);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div 
      className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4"
      onClick={onClose}
    >
      <div 
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="feedback-dialog-title"
        className="bg-white rounded-lg shadow-xl max-w-md w-full p-6 relative"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Close button */}
        <button
          onClick={onClose}
          className="absolute top-4 right-4 text-gray-400 hover:text-gray-600 transition-colors"
          aria-label={t('status.dismiss')}
        >
          <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>

        {step === 'question' && (
          <div className="text-center">
            <h3 id="feedback-dialog-title" className="text-xl font-semibold text-gray-800 mb-6 pr-8">
              {t('feedback.question')}
            </h3>
            <div className="flex gap-4 justify-center">
              <button
                onClick={handleYes}
                disabled={isSubmitting}
                aria-label={t('feedback.yes')}
                className="px-8 py-3 bg-green-500 hover:bg-green-600 text-white font-semibold rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {t('feedback.yes')}
              </button>
              <button
                onClick={handleNo}
                disabled={isSubmitting}
                aria-label={t('feedback.no')}
                className="px-8 py-3 bg-red-500 hover:bg-red-600 text-white font-semibold rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {t('feedback.no')}
              </button>
            </div>
          </div>
        )}

        {step === 'negative-feedback' && (
          <div>
            <h3 id="feedback-dialog-title" className="text-lg font-semibold text-gray-800 mb-4 pr-8">
              {t('feedback.whatWasNotGood')}
            </h3>
            <textarea
              value={reportText}
              onChange={(e) => setReportText(e.target.value)}
              placeholder={t('feedback.placeholder')}
              aria-label={t('feedback.whatWasNotGood')}
              className="w-full h-32 px-4 py-3 border border-gray-300 rounded-lg resize-none focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              maxLength={1000}
            />
            <div className="mt-4 flex justify-between">
              <button
                onClick={() => setStep('question')}
                disabled={isSubmitting}
                aria-label={t('feedback.back')}
                className="px-6 py-2 bg-gray-200 hover:bg-gray-300 text-gray-700 font-semibold rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {t('feedback.back')}
              </button>
              <button
                onClick={handleSubmitReport}
                disabled={isSubmitting || !reportText.trim()}
                aria-label={t('feedback.submit')}
                className="px-6 py-2 bg-green-500 hover:bg-green-600 text-white font-semibold rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {isSubmitting ? '...' : t('feedback.submit')}
              </button>
            </div>
          </div>
        )}

        {step === 'rating' && (
          <div className="text-center">
            <h3 id="feedback-dialog-title" className="text-lg font-semibold text-gray-800 mb-4">
              {t('feedback.pleaseRateUs')}
            </h3>
            <Rating onStarClick={onStarClick} />
            <div className="mt-4">
              <button
                onClick={() => setStep('question')}
                aria-label={t('feedback.back')}
                className="px-6 py-2 bg-gray-200 hover:bg-gray-300 text-gray-700 font-semibold rounded-lg transition-colors"
              >
                {t('feedback.back')}
              </button>
            </div>
          </div>
        )}

        {step === 'thank-you' && (
          <div className="text-center py-4">
            <div className="text-5xl mb-4">✓</div>
            <h3 className="text-xl font-semibold text-green-600">
              {t('feedback.thankYou')}
            </h3>
          </div>
        )}
      </div>
    </div>
  );
}
