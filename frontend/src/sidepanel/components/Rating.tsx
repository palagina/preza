import { useState } from 'react';
import StarIcon from './StarIcon';
import { useTranslation } from 'react-i18next';
import { trackEvent } from '../../lib/analytics';

// Validated external URLs (HTTPS only)
const feedbackFormUrl = 'https://forms.gle/cDXFui3V3Ephz4bx5';
const reviewUrlBase = 'https://chromewebstore.google.com/detail/ai-presentation-maker/jknpnodnikhjihaejobkgmnfnghejeik/reviews';

// Validate URL is HTTPS and from trusted domain
const isValidExternalUrl = (url: string): boolean => {
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' && 
           (parsed.hostname.endsWith('google.com') || parsed.hostname.endsWith('gle'));
  } catch {
    return false;
  }
};

if (!isValidExternalUrl(feedbackFormUrl) || !isValidExternalUrl(reviewUrlBase)) {
  throw new Error('Invalid external URL configuration');
}

interface RatingProps {
  onStarClick?: () => void;
}

export default function Rating({ onStarClick }: RatingProps) {
  const { t, i18n } = useTranslation();
  const [hovered, setHovered] = useState<number | null>(null);
  const reviewUrl = `${reviewUrlBase}?hl=${i18n.language}`;
  return (
    <div>
      <div className="flex flex-row items-center gap-3 justify-center">
        <span className="text-emerald-900 font-semibold text-base">{t('rateUs')}</span>
        <div className="flex items-center gap-1" role="group" aria-label="Rate our extension">
          {[1, 2, 3, 4, 5].map((star) => (
            <a
              key={star}
              href={star < 4 ? feedbackFormUrl : reviewUrl}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={star < 4 ? `Rate ${star} star${star > 1 ? 's' : ''} - Send feedback` : `Rate ${star} stars - Write a review`}
              onMouseEnter={() => setHovered(star)}
              onMouseLeave={() => setHovered(null)}
              onClick={() => { trackEvent('review_clicked', { stars: star }); onStarClick?.(); }}
              className=""
            >
              <StarIcon
                className="h-8 w-8 mx-0.5 transition-colors duration-200"
                style={{
                  fill: hovered !== null && star <= hovered ? '#22c55e' : 'white',
                  stroke: '#22c55e',
                  strokeWidth: 2
                }}
              />
            </a>
          ))}
        </div>
      </div>
    </div>
  );
}
