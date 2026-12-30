import { useState, useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import ProcessingStatus from './components/ProcessingStatus';
import LanguageSelector from './components/LanguageSelector';
import FeedbackPopup from './components/FeedbackPopup';
import { TemplateSelector } from './components/TemplateSelector';
import { parseDOCXWithImages } from '../lib/docxParser';
import { parseImage } from '../lib/imageParser';
import { AIClient, PaywallError } from '../lib/aiClient';
import { getUserEmail, setUserEmail, fetchLimitsFromBackend } from '../lib/limitsUtil';
import { signInWithGoogle } from '../lib/googleAuth';
import Rating from './components/Rating';
import AccordionInstructions from './components/AccordionInstructions';
import PaywallModal from './components/PaywallModal';
import ReviewPrompt from './components/ReviewPrompt';
import { recordSuccessAndShouldPrompt } from '../lib/reviewPrompt';
import type { ProcessingStatus as ProcessingStatusType } from '../types';
import { trackEvent } from '../lib/analytics';

function App() {
  const { t, i18n } = useTranslation();
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const [status, setStatus] = useState<ProcessingStatusType>({
    stage: 'idle',
    statusKey: 'idle',
    progress: 0,
  });
  const [files, setFiles] = useState<File[]>([]);
  const [inputText, setInputText] = useState<string>('');
  const [remaining, setRemaining] = useState<{ hourly: number; monthly: number } | null>(null);
  const [nextReset, _setNextReset] = useState<{ hourly: number | null; monthly: number | null } | null>(null);
  const [rated, _setRated] = useState<boolean>(false);

  const [showFeedbackPopup, setShowFeedbackPopup] = useState<boolean>(false);
  const [showReviewPrompt, setShowReviewPrompt] = useState<boolean>(false);
  const [lastPresentationId, setLastPresentationId] = useState<string | null>(null);
  const [selectedTemplate, setSelectedTemplate] = useState<string>('navy');

  // Paywall state
  const [showPaywall, setShowPaywall] = useState<boolean>(false);
  const [paywallInfo, setPaywallInfo] = useState<{ introFreeLeft: number; monthlyFreeLeft: number } | null>(null);
  const [paywallEmail, setPaywallEmail] = useState<string>('');
  const [signingIn, setSigningIn] = useState<boolean>(false);
  const [returningSignInMessage, setReturningSignInMessage] = useState<string | null>(null);
  const [paywallLimits, setPaywallLimits] = useState<{
    gated: boolean;
    tier: string;
    pricing: { monthly: number; yearly: number; currency: string };
    introFreeLeft: number;
    monthlyFreeLeft: number;
    introFreeTotal: number;
    monthlyFreeTotal: number;
    paidMonthlyLeft: number | null;
    paidMonthlyTotal: number | null;
    subscriptionStatus: string;
    currentPeriodEnd: string | null;
  } | null>(null);

  // Trigger a browser download from a Blob
  const triggerBlobDownload = (blob: Blob, filename: string) => {
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = filename;
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
    URL.revokeObjectURL(url);
  };

  // Format time remaining until reset
  const formatResetDate = (timestamp: number | null) => {
    if (!timestamp) return '';
    const date = new Date(timestamp);
    return date.toLocaleDateString(undefined, { 
      month: 'short', 
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  // Report that the side panel was opened (once per mount)
  const appOpenedTracked = useRef(false);
  useEffect(() => {
    if (appOpenedTracked.current) return;
    appOpenedTracked.current = true;
    trackEvent('app_opened');
  }, []);

  // Returning subscribers (e.g. on a new device) can sign in right away, without using up free presentations.
  const handleSignedIn = async ({ restored }: { email: string; restored: boolean }) => {
    const limits = await refreshLimits();
    const subscribed = limits?.paywall.subscriptionStatus === 'active';
    if (restored || subscribed) setShowPaywall(false);
    return restored || subscribed;
  };

  const handleReturningSignIn = async () => {
    setSigningIn(true);
    setReturningSignInMessage(null);
    try {
      const result = await signInWithGoogle();
      await setUserEmail(result.email);
      trackEvent('google_signin_completed');
      const subscribed = await handleSignedIn(result);
      if (!subscribed) setReturningSignInMessage(t('paywall.subscriptionNotFound'));
    } catch (error) {
      setReturningSignInMessage(
        error instanceof Error ? error.message : t('paywall.signInError')
      );
    } finally {
      setSigningIn(false);
    }
  };

  // Fetch limits on mount and whenever the panel regains focus (e.g. after checkout),
  // so free-tier and premium status stay current.
  const refreshLimits = () =>
    fetchLimitsFromBackend()
      .then((limits) => {
        setRemaining({ hourly: limits.remaining.hourly, monthly: limits.remaining.monthly });
        _setNextReset({ hourly: limits.nextReset.hourly, monthly: limits.nextReset.monthly });
        setPaywallLimits({
          gated: limits.paywall.tier !== 'ungated',
          tier: limits.paywall.tier,
          pricing: limits.pricing,
          introFreeLeft: limits.paywall.introFreeLeft,
          monthlyFreeLeft: limits.paywall.monthlyFreeLeft,
          introFreeTotal: limits.paywall.introFreeTotal,
          monthlyFreeTotal: limits.paywall.monthlyFreeTotal,
          paidMonthlyLeft: limits.paywall.paidMonthlyLeft,
          paidMonthlyTotal: limits.paywall.paidMonthlyTotal,
          subscriptionStatus: limits.paywall.subscriptionStatus,
          currentPeriodEnd: limits.paywall.currentPeriodEnd,
        });
        return limits;
      })
      .catch(() => {
        /* Non-critical during background refreshes; callers can handle unavailable status. */
        return null;
      });

  useEffect(() => {
    refreshLimits();
    window.addEventListener('focus', refreshLimits);
    return () => window.removeEventListener('focus', refreshLimits);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Auto-resize textarea based on content
  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
      const maxHeight = window.innerHeight * 0.5; // Max 50% of viewport height
      const newHeight = Math.min(textareaRef.current.scrollHeight, maxHeight);
      textareaRef.current.style.height = `${newHeight}px`;
    }
  }, [inputText]);

  const handleFilesAdded = (newFiles: File[]) => {
    if (status.stage === 'downloaded') {
      setStatus({
        stage: 'idle',
        statusKey: 'idle',
        progress: 0,
      });
    }
    
    // Check for PDF files and reject them
    const pdfFiles = newFiles.filter(file => {
      const extension = file.name.split('.').pop()?.toLowerCase();
      return extension === 'pdf';
    });
    
    if (pdfFiles.length > 0) {
      const fileList = pdfFiles.map(f => `"${f.name}"`).join(', ');
      setStatus({
        stage: 'idle',
        statusKey: 'error',
        errorMessage: t('alerts.pdfNotSupported', { fileList }),
        progress: 0,
      });
      return;
    }
    
    // Check if adding these files would exceed the 10 file limit
    const totalFiles = files.length + newFiles.length;
    if (totalFiles > 10) {
      setStatus({
        stage: 'idle',
        statusKey: 'error',
        errorMessage: t('alerts.maxFilesExceeded', { currentCount: files.length, remainingSlots: 10 - files.length }),
        progress: 0,
      });
      return;
    }
    
    // Check individual file sizes
    const oversizedFiles = newFiles.filter(file => {
      const sizeMB = file.size / (1024 * 1024);
      return sizeMB > 10;
    });
    
    if (oversizedFiles.length > 0) {
      const fileList = oversizedFiles.map(f => `"${f.name}" (${(f.size / (1024 * 1024)).toFixed(1)}MB)`).join(', ');
      setStatus({
        stage: 'idle',
        statusKey: 'error',
        errorMessage: t('alerts.fileTooLarge', { fileList }),
        progress: 0,
      });
      return;
    }
    
    setFiles(prev => [...prev, ...newFiles]);
    trackEvent('file_added', { count: newFiles.length });
  };

  const handleFileRemove = (index: number) => {
    if (status.stage === 'downloaded') {
      setStatus({
        stage: 'idle',
        statusKey: 'idle',
        progress: 0,
      });
    }
    setFiles(prev => prev.filter((_, i) => i !== index));
    trackEvent('file_removed');
  };

  const handleDismissStatus = () => {
    setStatus({
      stage: 'idle',
      statusKey: 'idle',
      progress: 0,
    });
  };

  // Validation helper
  const validateInputs = (): boolean => {
    const hasDocumentFiles = files.some(f => /\.(docx?|pdf|txt)$/i.test(f.name));

    if (files.length === 0 && !inputText.trim()) {
      setStatus({
        stage: 'idle',
        statusKey: 'error',
        errorMessage: t('alerts.noContent'),
        progress: 0,
      });
      return false;
    }

    if (!inputText.trim() && !hasDocumentFiles) {
      setStatus({
        stage: 'idle',
        statusKey: 'error',
        errorMessage: t('alerts.noTextEntered'),
        progress: 0,
      });
      return false;
    }

    return true;
  };

  // Parse all uploaded files
  const parseUploadedFiles = async () => {
    let combinedText = '';
    let docSections = '';
    const allImages: string[] = [];
    const documentFiles: string[] = [];
    const imageFiles: string[] = [];
    const skippedFiles: string[] = [];
    const failedFiles: string[] = [];

    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      const fileExtension = file.name.split('.').pop()?.toLowerCase();

      setStatus({
        stage: 'parsing',
        statusKey: 'extractingContent',
        fileName: file.name,
        fileIndex: i + 1,
        fileCount: files.length,
        progress: Math.round((i / files.length) * 15),
      });
      await new Promise(resolve => setTimeout(resolve, 350));

      try {
        let parsedDocument;

        if (fileExtension === 'docx') {
          parsedDocument = await parseDOCXWithImages(file);
          documentFiles.push(file.name);
        } else if (fileExtension === 'doc') {
          skippedFiles.push(`${file.name} (old .doc format - please convert to .docx)`);
          continue;
        } else if (fileExtension && ["jpg", "jpeg", "png", "gif", "webp"].includes(fileExtension)) {
          parsedDocument = await parseImage(file);
          imageFiles.push(file.name);
        } else {
          skippedFiles.push(file.name);
          continue;
        }

        if (parsedDocument.text && documentFiles.includes(file.name)) {
          const MAX_DOC_CHARS = 45000;
          let docText = parsedDocument.text;
          if (docText.length > MAX_DOC_CHARS) {
            console.warn(`[Preza] Document truncated from ${parsedDocument.text.length} to ${MAX_DOC_CHARS} chars`);
            docText = docText.substring(0, MAX_DOC_CHARS) + `\n\n[Document truncated: showing first ${MAX_DOC_CHARS.toLocaleString()} of ${parsedDocument.text.length.toLocaleString()} characters]`;
          }
          docSections += `\n\n--- Document: ${file.name} ---\n${docText}`;
        }

        if (parsedDocument.images) {
          allImages.push(...parsedDocument.images);
        }
      } catch (parseError) {
        failedFiles.push(file.name);
      }
    }

    // Handle warnings
    if (skippedFiles.length > 0) {
      if (skippedFiles.some(f => f.includes('.doc'))) {
        setStatus({
          stage: 'idle',
          statusKey: 'error',
          errorMessage: t('alerts.docNotSupported'),
          progress: 0,
        });
      }
    }

    if (failedFiles.length > 0) {
      if (failedFiles.length === files.length && !inputText.trim()) {
        throw new Error(`Failed to process: ${failedFiles.join(', ')}`);
      } else {
        setStatus({
          stage: 'parsing',
          statusKey: 'error',
          errorMessage: t('alerts.fileProcessingFailed', { fileList: failedFiles.join(', ') }),
          progress: 0,
        });
      }
    }

    // Build final combinedText:
    // - If documents were attached: doc content first, then user's typed text as instructions
    // - Otherwise: just the user's typed text
    const userInstructions = inputText.trim();
    if (docSections) {
      combinedText = docSections.trim();
      if (userInstructions) {
        combinedText += `\n\nUSER INSTRUCTIONS: ${userInstructions}`;
      }
    } else {
      combinedText = userInstructions;
    }

    if (!combinedText.trim()) {
      throw new Error(t('errors.noContent'));
    }

    return { combinedText, allImages, documentFiles, imageFiles };
  };

  const handleGenerate = async () => {
    trackEvent('generate_clicked', { template: selectedTemplate });
    // Set a timeout to catch stuck generation (3 minutes to match client/backend timeouts)
    const timeoutId = setTimeout(() => {
      setStatus({
        stage: 'idle',
        statusKey: 'error',
        errorMessage: t('alerts.generationTimeout'),
        progress: 0,
      });
    }, 180000); // 3 minutes timeout

    try {
      // Validate inputs
      if (!validateInputs()) {
        clearTimeout(timeoutId);
        return;
      }

      // Reset status if needed
      if (status.stage === 'downloaded' || status.stage === 'error') {
        setStatus({
          stage: 'idle',
          statusKey: 'idle',
          progress: 0,
        });
      }

      // Start progress
      setStatus({
        stage: 'parsing',
        statusKey: 'parsing',
        progress: 0,
      });
      await new Promise(resolve => setTimeout(resolve, 300));

      // Parse files
      const { combinedText, allImages, documentFiles, imageFiles } = await parseUploadedFiles();
      
      // Preflight: estimate payload size and warn if close to limit
      const estimatedPayload = JSON.stringify({
        mode: 'template',
        templateId: selectedTemplate,
        text: combinedText,
        images: allImages,
        hasImages: allImages.length > 0,
        imageCount: allImages.length,
        fileName: documentFiles.length > 0 ? documentFiles.join(', ') : undefined,
        imageNames: imageFiles.length > 0 ? imageFiles : undefined,
        language: i18n.language,
      });
      const payloadSizeMB = new Blob([estimatedPayload]).size / (1024 * 1024);
      
      if (payloadSizeMB > 8) {
        setStatus({
          stage: 'idle',
          statusKey: 'error',
          errorMessage: t('errors.requestTooLarge', {
            size: payloadSizeMB.toFixed(1),
            imagesSize: (allImages.reduce((sum, img) => sum + img.length, 0) / (1024 * 1024)).toFixed(1),
            textSize: (combinedText.length / (1024 * 1024)).toFixed(2),
          }),
          progress: 0,
        });
        clearTimeout(timeoutId);
        return;
      }
      
      trackEvent('generate_started', {
        template: selectedTemplate,
        fileCount: files.length,
        hasText: inputText.trim().length > 0,
      });
      // ── Generate via backend template ─────────────────────────────────────
      setStatus({ stage: 'generating', statusKey: 'generating', progress: 40 });

      // Animate progress while backend works
      let prog = 42;
      const progressInterval = setInterval(() => {
        if (prog < 88) { prog += 2; setStatus({ stage: 'generating', statusKey: 'generating', progress: prog }); }
      }, 600);

      const aiProvider = import.meta.env.VITE_AI_PROVIDER as 'openai' | 'gemini' | undefined;
      const aiModel = import.meta.env.VITE_AI_MODEL;

      let templateResult;
      try {
        const aiClient = new AIClient();
        templateResult = await aiClient.generateWithTemplate(
          combinedText,
          allImages.length > 0 ? allImages : undefined,
          selectedTemplate,
          documentFiles.length > 0 ? documentFiles.join(', ') : undefined,
          imageFiles.length > 0 ? imageFiles : undefined,
          i18n.language,
          { aiProvider, aiModel }
        );
      } finally {
        clearInterval(progressInterval);
      }

        setStatus({ stage: 'generating', statusKey: 'finalizingPresentation', progress: 95 });
        await new Promise(resolve => setTimeout(resolve, 300));

        trackEvent('pptx_downloaded', { template: selectedTemplate });
        triggerBlobDownload(templateResult.blob, templateResult.filename);

        // Read the presentation id saved by the backend
        if (templateResult.presentationId) {
          setLastPresentationId(templateResult.presentationId);
        }

        setFiles([]);
        setInputText('');
        if (templateResult.hourlyLeft !== undefined && templateResult.monthlyLeft !== undefined) {
          setRemaining({ hourly: templateResult.hourlyLeft, monthly: templateResult.monthlyLeft });
        }
        setStatus({ stage: 'downloaded', statusKey: 'downloaded', progress: 100 });
        refreshLimits();

        trackEvent('generate_success', { template: selectedTemplate });
        recordSuccessAndShouldPrompt().then((show) => { if (show) setShowReviewPrompt(true); }).catch(() => {});

        if (!import.meta.env.DEV) {
          setTimeout(() => setShowFeedbackPopup(true), 1500);
        }
        clearTimeout(timeoutId);

    } catch (error) {
      clearTimeout(timeoutId);

      // Paywall: show the upgrade modal instead of a generic error.
      if (error instanceof PaywallError) {
        trackEvent('paywall_shown', { tier: error.tier });
        setPaywallInfo({ introFreeLeft: error.introFreeLeft, monthlyFreeLeft: error.monthlyFreeLeft });
        getUserEmail().then((e) => setPaywallEmail(e)).catch(() => setPaywallEmail(''));
        setShowPaywall(true);
        refreshLimits();
        setStatus({ stage: 'idle', statusKey: 'idle', progress: 0 });
        return;
      }

      const errorMessage = error instanceof Error ? error.message : 'An error occurred';
      trackEvent('generate_failed', { reason: errorMessage.slice(0, 120) });
      setStatus({
        stage: 'idle',
        statusKey: 'error',
        errorMessage: errorMessage.includes('download') 
          ? t('alerts.downloadFailed') 
          : errorMessage,
        progress: 0,
      });
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 flex justify-center p-6">
      <main className="max-w-2xl w-full">
        {/* Header with Language Selector */}
        <div className="mb-8">
          <div className="flex items-center justify-between mb-6">
            <div className="flex-1">
              <h1 className="text-4xl font-bold text-emerald-900 mb-2 tracking-tight">
                {t('app.title')}
              </h1>
            </div>
            <LanguageSelector />
          </div>
        </div>

        {showReviewPrompt && <ReviewPrompt onClose={() => setShowReviewPrompt(false)} />}

        {/* Status Display */}
        <ProcessingStatus status={status} onDismiss={handleDismissStatus} />

        {/* Paywall upgrade modal */}
        {showPaywall && (
          <PaywallModal
            onClose={() => setShowPaywall(false)}
            introFreeLeft={paywallInfo?.introFreeLeft}
            monthlyFreeLeft={paywallInfo?.monthlyFreeLeft}
            pricing={paywallLimits?.pricing}
            initialEmail={paywallEmail}
            onSignedIn={handleSignedIn}
          />
        )}

        {/* Presentation Limit Notification */}
        {status.stage === 'idle' && remaining && (
          (remaining.monthly === 0 || remaining.hourly === 0) && (
            <div className="bg-red-100 border border-red-300 text-red-800 rounded-lg px-4 py-3 mb-4 text-sm font-semibold flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <svg className="w-5 h-5 text-red-500 min-w-max" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01M21 12c0 4.97-4.03 9-9 9s-9-4.03-9-9 4.03-9 9-9 9 4.03 9 9z" /></svg>
                {remaining.monthly === 0 ? (
                  <span>{t('alerts.monthlyLimit', { resetDate: formatResetDate(nextReset?.monthly ?? null) })}</span>
                ) : (
                  <span>{t('alerts.hourlyLimit')}</span>
                )}
              </div>
            </div>
          )
        )}

        <div className="bg-emerald-700 rounded-2xl shadow-xl border-2 border-emerald-800 overflow-hidden">
          <div className="p-8 space-y-6">
            <AccordionInstructions t={t} />

            {/* Template/Design Selector */}
            <TemplateSelector
              selectedTemplateId={selectedTemplate}
              onTemplateChange={setSelectedTemplate}
            />

            <div>
              <textarea
                ref={textareaRef}
                value={inputText}
                onChange={(e) => {
                  if (status.stage === 'downloaded') {
                    setStatus({
                      stage: 'idle',
                      statusKey: 'idle',
                      progress: 0,
                    });
                  }
                  setInputText(e.target.value);
                }}
                placeholder={t('inputs.textPlaceholder')}
                className="w-full min-h-[120px] px-4 py-3 bg-white border-2 border-emerald-300 rounded-xl focus:ring-4 focus:ring-emerald-300 focus:border-emerald-400 resize-y text-sm transition-all duration-300 placeholder:text-gray-500 text-gray-900 font-medium shadow-md overflow-y-auto"
                style={{ maxHeight: '40vh' }}
                maxLength={5000}
                disabled={['parsing', 'analyzing', 'generating'].includes(status.stage)}
              />
              <div className="flex justify-end mt-1">
                <span className={`text-xs ${inputText.length >= 4800 ? 'text-red-500 font-semibold' : 'text-gray-400'}`}>
                  {inputText.length} / 5000
                </span>
              </div>
            </div>

            {/* File Upload */}
            <div>
              <input
                id="file-upload"
                type="file"
                multiple
                accept=".docx,.doc,.jpg,.jpeg,.png,.gif,.webp"
                onChange={(e) => {
                  if (e.target.files) {
                    handleFilesAdded(Array.from(e.target.files));
                  }
                }}
                className="hidden"
                disabled={
                  ['parsing', 'analyzing', 'generating'].includes(status.stage) ||
                  files.length >= 10
                }
              />
              <label
                htmlFor="file-upload"
                className={`inline-block px-5 py-2.5 rounded-xl text-sm font-semibold transition-colors shadow-sm ${
                  ['parsing', 'analyzing', 'generating'].includes(status.stage) || files.length >= 10
                    ? 'bg-gray-200 text-gray-700 opacity-50 cursor-not-allowed'
                    : 'bg-gray-200 text-gray-700 hover:bg-gray-300 cursor-pointer'
                }`}
              >
                {files.length >= 10
                  ? t('inputs.maxFilesReached')
                  : t('inputs.chooseFiles')}
              </label>
            </div>

            {/* File List */}
            {files.length > 0 && (
              <div className="space-y-3">
                <label className="block text-base font-bold text-white">
                  {t('inputs.selectedFiles')} ({files.length}/10)
                </label>
                <div className="space-y-2">
                  {files.map((file, index) => (
                    <div
                      key={index}
                      className="flex items-center justify-between bg-white px-4 py-3 rounded-xl border-2 border-emerald-300 shadow-md"
                    >
                      <span className="text-sm text-gray-900 truncate flex-1 font-semibold">
                        {file.name}
                      </span>
                      <button
                        onClick={() => handleFileRemove(index)}
                        className="ml-3 text-red-600 hover:text-red-800 text-sm font-bold transition-colors"
                        disabled={['parsing', 'analyzing', 'generating'].includes(status.stage)}
                      >
                        {t('inputs.removeFile')}
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Generate Button */}
            <div className="relative group">
              <button
                onClick={handleGenerate}
                disabled={
                  ['parsing', 'analyzing', 'generating'].includes(status.stage) ||
                  (!inputText.trim() && !files.some(f => /\.(docx?|pdf|txt)$/i.test(f.name))) ||
                  !!(remaining && (remaining.monthly === 0 || remaining.hourly === 0))
                }
                className="mx-auto block bg-violet-500 hover:bg-violet-600 disabled:bg-gray-400 disabled:cursor-not-allowed text-white font-bold py-2 px-6 rounded-xl transition-all duration-300 shadow-xl hover:shadow-violet-600/50 transform hover:-translate-y-1 min-w-fit whitespace-nowrap w-64 text-center"
              >
                <span className="text-base">
                  {(status.stage === 'idle' || status.stage === 'downloaded') 
                    ? t('buttons.generate') 
                    : t('buttons.processing')}
                </span>
              </button>
              
              {/* Tooltip for disabled button */}
              {!inputText.trim() && status.stage !== 'parsing' && status.stage !== 'analyzing' && status.stage !== 'generating' && !(remaining && (remaining.hourly === 0 || remaining.monthly === 0)) && (
                <div className="absolute left-1/2 -translate-x-1/2 bottom-full mb-2 px-3 py-2 bg-gray-900 text-white text-xs rounded-lg opacity-0 group-hover:opacity-100 transition-opacity duration-200 pointer-events-none whitespace-nowrap z-10">
                  {t('alerts.enterTextTooltip')}
                  <div className="absolute top-full left-1/2 -translate-x-1/2 -mt-1 border-4 border-transparent border-t-gray-900"></div>
                </div>
              )}
            </div>

            {/* Remaining Presentations Counter and Logo */}
            <div className="flex items-end justify-between gap-4">
              {remaining && (
                <div className="text-white space-y-2 flex-1">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center space-x-2">
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                    {paywallLimits?.gated ? (
                      // Gated (US) user — show paywall free-tier counter
                      paywallLimits.tier === 'intro_free' ? (
                        <span className="font-semibold text-sm">{paywallLimits.introFreeLeft} of {paywallLimits.introFreeTotal} free presentations left</span>
                      ) : paywallLimits.tier === 'monthly_free' ? (
                        <span className="font-semibold text-sm">{paywallLimits.monthlyFreeLeft} of {paywallLimits.monthlyFreeTotal} free presentation{paywallLimits.monthlyFreeTotal !== 1 ? 's' : ''} this month</span>
                      ) : paywallLimits.tier === 'subscribed' ? (
                        <span className="font-semibold text-sm">
                          ✨ Pro — {paywallLimits.paidMonthlyLeft ?? 0} of {paywallLimits.paidMonthlyTotal ?? 0} presentations left this month
                          {paywallLimits.currentPeriodEnd && new Date(paywallLimits.currentPeriodEnd).getTime() - Date.now() < 400 * 24 * 3600 * 1000 && (
                            <span className="font-normal"> · active until {new Date(paywallLimits.currentPeriodEnd).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}</span>
                          )}
                        </span>
                      ) : paywallLimits.tier === 'paid_limit' ? (
                        <span className="font-semibold text-sm">✨ Pro — monthly limit reached, resets next month</span>
                      ) : (
                        <button
                          onClick={() => setShowPaywall(true)}
                          className="font-semibold text-sm underline underline-offset-2 hover:opacity-80 transition-opacity"
                        >
                          Free limit reached — upgrade to continue
                        </button>
                      )
                    ) : (
                      // Ungated user — show standard rate-limit counter (plus Pro badge if subscribed)
                      <span className="font-semibold text-sm">{paywallLimits?.subscriptionStatus === 'active' ? '✨ Pro · ' : ''}{t('rateLimit')} {remaining.monthly} {t('perMonth')}</span>
                    )}
                  </div>
                </div>
                
                {/* Hourly usage — only for ungated users */}
                {!paywallLimits?.gated && remaining.monthly > 0 && (
                  <div className="text-xs">
                    <span className="font-medium">{10 - remaining.hourly}/10 {t('hourlyUsage')}</span>
                    {nextReset?.hourly && remaining.hourly < 5 && (
                      <span> • {t('resets')} {formatResetDate(nextReset.hourly)}</span>
                    )}
                  </div>
                )}
                
                {!paywallLimits?.gated && nextReset?.monthly && (
                  <div className="text-xs">
                    {t('monthlyResets')} {formatResetDate(nextReset.monthly)}
                  </div>
                )}

                {paywallLimits?.gated && paywallLimits.subscriptionStatus !== 'active' && (
                  <>
                    <button
                      onClick={handleReturningSignIn}
                      disabled={signingIn}
                      className="text-xs underline underline-offset-2 hover:opacity-80 disabled:opacity-50 transition-opacity"
                    >
                      {signingIn ? t('paywall.signingIn') : t('paywall.alreadySubscribed')}
                    </button>
                    {returningSignInMessage && (
                      <p className="text-xs text-amber-800 mt-2">{returningSignInMessage}</p>
                    )}
                  </>
                )}


                </div>
              )}
              
            </div>



          </div>
        </div>

      {/* Rating Component and Logo - inline with space between */}
      <div className="mt-4 flex items-center justify-between gap-4">
        {/* Rating Component - only show if user hasn't rated */}
        {!rated && (
          <div>
            <Rating />
          </div>
        )}
        
        {/* Logo */}
        <div className={rated ? '' : 'ml-auto'}>
          <img 
            src="/logo.png" 
            alt="Created by Limbo Tools" 
            className="h-20 rounded-lg p-1 bg-white/10"
          />
        </div>
      </div>

      {/* Privacy & AI disclosure */}
      <div className="mt-3 text-center text-xs text-gray-500 leading-relaxed">
        <p>{t('privacyNotice')}</p>
        <a
          href="https://docs.google.com/document/d/1fbd7C7uVrYgH9cg2LfUwuuf2Oxr9pBpCJuVytJnj_48/edit?usp=sharing"
          target="_blank"
          rel="noopener noreferrer"
          className="underline hover:text-gray-700 transition-colors"
        >
          {t('privacyPolicy')}
        </a>
        <p className="mt-1">
          {t('contactUs')}:{' '}
          <a
            href="mailto:limbotools@gmail.com"
            className="underline hover:text-gray-700 transition-colors"
          >
            limbotools@gmail.com
          </a>
        </p>
      </div>
      
      {/* Feedback Popup */}
      {showFeedbackPopup && (
        <FeedbackPopup
          presentationId={lastPresentationId}
          onClose={() => setShowFeedbackPopup(false)}
          userAlreadyRated={rated}
        />
      )}
      
      {/* Close outermost container */}
    </main>
    </div>
  );
}

export default App;
