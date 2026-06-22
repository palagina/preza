import { useTranslation } from 'react-i18next';
import { trackEvent } from '../../lib/analytics';
import type { ProcessingStatus as ProcessingStatusType } from '../../types';

interface ProcessingStatusProps {
  status: ProcessingStatusType;
  onDismiss?: () => void;
}

function ProcessingStatus({ status, onDismiss }: ProcessingStatusProps) {
  const { t } = useTranslation();
  
  // Only hide if truly idle (no error message to show)
  if (status.stage === 'idle' && status.statusKey !== 'error') {
    return null;
  }

  const getStatusColor = () => {
    if (status.stage === 'idle' && status.statusKey === 'error') {
      return 'bg-red-600';
    }
    switch (status.stage) {
      case 'parsing':
      case 'analyzing':
      case 'generating':
        return 'bg-emerald-600';
      case 'complete':
      case 'downloaded':
        return 'bg-teal-600';
      case 'error':
        return 'bg-red-600';
      default:
        return 'bg-gray-600';
    }
  };

  const getStatusBgColor = () => {
    if (status.stage === 'idle' && status.statusKey === 'error') {
      return 'bg-red-50 border-red-200';
    }
    switch (status.stage) {
      case 'parsing':
      case 'analyzing':
      case 'generating':
        return 'bg-emerald-50 border-emerald-200';
      case 'complete':
      case 'downloaded':
        return 'bg-teal-50 border-teal-200';
      case 'error':
        return 'bg-red-50 border-red-200';
      default:
        return 'bg-gray-50 border-gray-200';
    }
  };

  const getStatusTextColor = () => {
    if (status.stage === 'idle' && status.statusKey === 'error') {
      return 'text-red-900';
    }
    switch (status.stage) {
      case 'parsing':
      case 'analyzing':
      case 'generating':
        return 'text-emerald-900';
      case 'complete':
      case 'downloaded':
        return 'text-teal-900';
      case 'error':
        return 'text-red-900';
      default:
        return 'text-gray-900';
    }
  };

  const getStatusIcon = () => {
    if (status.stage === 'idle' && status.statusKey === 'error') {
      return (
        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
        </svg>
      );
    }
    switch (status.stage) {
      case 'parsing':
        return (
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
          </svg>
        );
      case 'analyzing':
        return (
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z" />
          </svg>
        );
      case 'generating':
        return (
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 21a4 4 0 01-4-4V5a2 2 0 012-2h4a2 2 0 012 2v12a4 4 0 01-4 4zm0 0h12a2 2 0 002-2v-4a2 2 0 00-2-2h-2.343M11 7.343l1.657-1.657a2 2 0 012.828 0l2.829 2.829a2 2 0 010 2.828l-8.486 8.485M7 17h.01" />
          </svg>
        );
      case 'complete':
      case 'downloaded':
        return (
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
        );
      case 'error':
        return (
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
        );
      default:
        return (
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
        );
    }
  };

  const isDismissable = status.stage === 'error' || status.stage === 'downloaded' || (status.stage === 'idle' && status.statusKey === 'error');

  return (
    <div className={`rounded-xl border ${getStatusBgColor()} p-6 mb-6 transition-all duration-300`}>
      <div className="flex items-start gap-4">
        <div className={`mt-0.5 ${getStatusTextColor()}`}>
          {getStatusIcon()}
        </div>
        <div className="flex-1 min-w-0">
          {status.statusKey === 'error' && status.errorMessage ? (
            <div className={`font-semibold ${getStatusTextColor()} text-sm whitespace-pre-wrap`}>
              {status.errorMessage}
            </div>
          ) : (
            <p className={`font-semibold ${getStatusTextColor()} text-sm`}>
              {status.statusKey === 'extractingContent' && status.fileName && status.fileIndex && status.fileCount
                ? `${t('status.extractingContent')} ${status.fileName} (${status.fileIndex}/${status.fileCount})...`
                : t(`status.${status.statusKey}`)
              }
            </p>
          )}
          {status.stage !== 'complete' && status.stage !== 'downloaded' && status.stage !== 'error' && !(status.stage === 'idle' && status.statusKey === 'error') && (
            <p className="text-xs text-gray-600 mt-1">{t('pleaseWait')}</p>
          )}
          {status.stage === 'downloaded' && (
            <button
              type="button"
              onClick={() => {
                trackEvent('open_downloads_page');
                if (typeof chrome !== 'undefined' && chrome.tabs && chrome.tabs.create) {
                  chrome.tabs.create({ url: 'chrome://downloads/' });
                } else if (typeof window !== 'undefined') {
                  // Use noopener for security
                  const newWindow = window.open('about:downloads', '_blank', 'noopener,noreferrer');
                  if (newWindow) newWindow.opener = null;
                }
              }}
              className="text-teal-800 underline hover:text-teal-900 font-semibold text-xs mt-2 inline-block"
              style={{ marginTop: 8 }}
            >
              {t('showInDownloads')}
            </button>
          )}
          {status.stage === 'error' || (status.stage === 'idle' && status.statusKey === 'error') ? (
            <p className="text-xs text-red-700 mt-1.5 font-medium">{t('status.errorHint')}</p>
          ) : null}
        </div>
        {isDismissable && onDismiss && (
          <button
            onClick={onDismiss}
            className="text-gray-400 hover:text-gray-600 transition-colors flex-shrink-0"
            aria-label={t('status.dismiss')}
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        )}
      </div>

      {status.progress !== undefined && status.progress > 0 && (
        <div className="w-full bg-white/50 rounded-full h-2 mt-4 overflow-hidden">
          <div
            className={`h-2 rounded-full transition-all duration-700 ease-out ${getStatusColor()}`}
            style={{ width: `${status.progress}%` }}
          />
        </div>
      )}

      {status.stage !== 'complete' && status.stage !== 'downloaded' && status.stage !== 'error' && !(status.stage === 'idle' && status.statusKey === 'error') && (
        <div className="mt-4 flex items-center gap-2">
          <div className="animate-spin rounded-full h-4 w-4 border-2 border-emerald-200 border-t-emerald-600" />
          <span className="text-xs text-gray-600 font-medium">{t('buttons.processing')}</span>
        </div>
      )}
    </div>
  );
}

export default ProcessingStatus;
