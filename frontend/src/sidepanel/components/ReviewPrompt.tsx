import { useTranslation } from 'react-i18next';
import { REVIEW_URL, markReviewPromptDone } from '../../lib/reviewPrompt';
import { trackEvent } from '../../lib/analytics';

export default function ReviewPrompt({ onClose }: { onClose: () => void }) {
  const { t } = useTranslation();
  const finish = () => {
    void markReviewPromptDone();
    onClose();
  };
  return (
    <div className="bg-emerald-50 border border-emerald-300 text-emerald-900 rounded-lg px-4 py-3 mb-4 text-sm flex items-center justify-between gap-2">
      <span className="font-semibold">{t('reviewPrompt.text')}</span>
      <span className="flex items-center gap-3 min-w-max">
        <a
          href={REVIEW_URL}
          target="_blank"
          rel="noopener noreferrer"
          onClick={() => { trackEvent('review_prompt_clicked'); finish(); }}
          className="font-bold text-emerald-700 underline underline-offset-2 hover:opacity-80"
        >
          {t('reviewPrompt.rate')} ★
        </a>
        <button
          onClick={() => { trackEvent('review_prompt_dismissed'); finish(); }}
          aria-label={t('reviewPrompt.dismiss')}
          className="text-emerald-700 hover:opacity-70 font-bold"
        >
          ✕
        </button>
      </span>
    </div>
  );
}
