import { useState } from 'react';
import StarIcon from './StarIcon';
import { useTranslation } from 'react-i18next';

const feedbackFormUrl = 'https://forms.gle/cDXFui3V3Ephz4bx5';
const reviewUrl = 'https://chromewebstore.google.com/detail/ai-presentation-maker/jknpnodnikhjihaejobkgmnfnghejeik/reviews';

export default function Rating() {
  const { t } = useTranslation();
  const [hovered, setHovered] = useState<number | null>(null);
  return (
    <div className="mt-10">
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
