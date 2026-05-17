import { useState, useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import ProcessingStatus from './components/ProcessingStatus';
import LanguageSelector from './components/LanguageSelector';
import FeedbackPopup from './components/FeedbackPopup';
import { TemplateSelector } from './components/TemplateSelector';
import { parseDOCXWithImages } from '../lib/docxParser';
import { parseImage } from '../lib/imageParser';
import { AIClient, PaywallRequiredError } from '../lib/aiClient';
import Rating from './components/Rating';
import AccordionInstructions from './components/AccordionInstructions';
import type { ProcessingStatus as ProcessingStatusType } from '../types';
import { PaywallBootstrapConfig, PaywallPrice, fetchPaywallPrices, startPaywallCheckout, initializePaywallBootstrap, checkUserPaid, isPaywallEligible } from '../lib/paywallBootstrap';
import { getOrCreateInstallationId, fetchLimitsFromBackend } from '../lib/limitsUtil';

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
  const [remaining, setRemaining] = useState<{ monthly: number } | null>(null);
  const [nextReset, setNextReset] = useState<{ monthly: number | null } | null>(null);
  const [rated, _setRated] = useState<boolean>(false);

  const [showFeedbackPopup, setShowFeedbackPopup] = useState<boolean>(false);
  const [lastPresentationId, setLastPresentationId] = useState<string | null>(null);
  const [selectedTemplate, setSelectedTemplate] = useState<string>('navy');
  const [paywallConfig, setPaywallConfig] = useState<PaywallBootstrapConfig | null>(null);
  const [isPaid, setIsPaid] = useState<boolean>(false);
  const [showPricing, setShowPricing] = useState<boolean>(false);
  const [prices, setPrices] = useState<PaywallPrice[]>([]);
  const [selectedPriceId, setSelectedPriceId] = useState<string | null>(null);
  const [installationId, setInstallationId] = useState<string | null>(null);
  const [checkoutLoading, setCheckoutLoading] = useState<string | null>(null);
  const [checkoutError, setCheckoutError] = useState<string | null>(null);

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

  // Bootstrap paywall config on mount and check paid status
  useEffect(() => {
    initializePaywallBootstrap().then(setPaywallConfig);
    getOrCreateInstallationId().then(setInstallationId);
    checkUserPaid().then(setIsPaid);
    fetchLimitsFromBackend().then(limits => {
      setRemaining(limits.remaining);
      setNextReset(limits.nextReset);
    }).catch(() => {});
  }, []);

  // Listen for payment success from the service worker
  useEffect(() => {
    if (typeof chrome === 'undefined' || !chrome?.runtime?.onMessage) return;
    const listener = (message: { type: string }) => {
      if (message?.type === 'PAYMENT_SUCCESS') {
        setIsPaid(true);
        setShowPricing(false);
        setCheckoutError(null);
        // Optimistically apply paid limits — backend webhook updates MongoDB async
        setRemaining({ monthly: 50 });
        // Refetch after a short delay to sync with the actual backend state
        setTimeout(() => {
          fetchLimitsFromBackend().then(limits => {
            setRemaining(limits.remaining);
            setNextReset(limits.nextReset);
          }).catch(() => {});
        }, 3000);
      }
    };
    chrome.runtime.onMessage.addListener(listener);
    return () => chrome.runtime.onMessage.removeListener(listener);
  }, []);

  const openPricingModal = async () => {
    const eligible = await isPaywallEligible();
    if (!eligible) return;
    if (prices.length === 0) {
      const fetched = await fetchPaywallPrices();
      setPrices(fetched);
      // Default to yearly plan (cheapest per month), else first
      const yearly = fetched.find(p => p.interval === 'year');
      setSelectedPriceId((yearly ?? fetched[0])?.id ?? null);
    }
    setShowPricing(true);
  };

  const handleCheckout = async (priceId: string) => {
    setCheckoutLoading(priceId);
    setCheckoutError(null);
    const error = await startPaywallCheckout(priceId);
    setCheckoutLoading(null);
    if (error === null) {
      setShowPricing(false);
    } else {
      setCheckoutError(error);
    }
  };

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
          console.log(`[DOCX] Extracted from "${file.name}": ${docText.length} chars`);
          console.log(`[DOCX] Preview (first 500 chars): ${docText.substring(0, 500)}`);
          if (docText.length > MAX_DOC_CHARS) {
            docText = docText.substring(0, MAX_DOC_CHARS) + `\n\n[Document truncated: showing first ${MAX_DOC_CHARS.toLocaleString()} of ${parsedDocument.text.length.toLocaleString()} characters]`;
            console.warn(`[DOCX] "${file.name}" text truncated from ${parsedDocument.text.length} to ${MAX_DOC_CHARS} chars`);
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
    // Set a timeout to catch stuck generation
    const timeoutId = setTimeout(() => {
      setStatus({
        stage: 'idle',
        statusKey: 'error',
        errorMessage: t('alerts.generationTimeout'),
        progress: 0,
      });
    }, 60000); // 1 minute timeout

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

        triggerBlobDownload(templateResult.blob, templateResult.filename);

        // Read the presentation id saved by the backend
        if (templateResult.presentationId) {
          setLastPresentationId(templateResult.presentationId);
        }

        setFiles([]);
        setInputText('');
        if (templateResult.monthlyLeft !== undefined) {
          setRemaining({ monthly: templateResult.monthlyLeft });
        }
        setStatus({ stage: 'downloaded', statusKey: 'downloaded', progress: 100 });

        if (!import.meta.env.DEV) {
          setTimeout(() => setShowFeedbackPopup(true), 1500);
        }
        clearTimeout(timeoutId);

    } catch (error) {
      clearTimeout(timeoutId);
      if (error instanceof PaywallRequiredError && paywallConfig) {
        setStatus({ stage: 'idle', statusKey: 'idle', progress: 0 });
        openPricingModal();
        return;
      }
      const errorMessage = error instanceof Error ? error.message : 'An error occurred';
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

        {/* Status Display */}
        <ProcessingStatus status={status} onDismiss={handleDismissStatus} />

        {/* Presentation Limit Notification */}
        {status.stage === 'idle' && remaining && remaining.monthly === 0 && !isPaid && (
          <div className="bg-red-100 border border-red-300 text-red-800 rounded-lg px-4 py-3 mb-4 text-sm font-semibold flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <svg className="w-5 h-5 text-red-500 min-w-max" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01M21 12c0 4.97-4.03 9-9 9s-9-4.03-9-9 4.03-9 9-9 9 4.03 9 9z" /></svg>
              <span>{t('alerts.monthlyLimit', { resetDate: formatResetDate(nextReset?.monthly ?? null) })}</span>
            </div>
            
            {paywallConfig?.enabled && (
              <button
                onClick={() => openPricingModal()}
                className="bg-red-600 hover:bg-red-700 text-white px-4 py-1.5 rounded text-sm whitespace-nowrap transition-colors"
              >
                Upgrade to Premium
              </button>
            )}
          </div>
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
                onClick={() => {
                  // Trigger paywall if config is enabled, monthly limit is empty, and user is not paid
                  if (remaining && remaining.monthly === 0 && paywallConfig?.enabled && !isPaid) {
                    openPricingModal();
                    return;
                  }
                  handleGenerate();
                }}
                disabled={
                  ['parsing', 'analyzing', 'generating'].includes(status.stage) ||
                  (!inputText.trim() && !files.some(f => /\.(docx?|pdf|txt)$/i.test(f.name))) ||
                  !!(remaining && !isPaid && remaining.monthly === 0 && !paywallConfig?.enabled)
                }
                className="mx-auto block bg-violet-500 hover:bg-violet-600 disabled:bg-gray-400 disabled:cursor-not-allowed text-white font-bold py-2 px-6 rounded-xl transition-all duration-300 shadow-xl hover:shadow-violet-600/50 transform hover:-translate-y-1 min-w-fit whitespace-nowrap w-64 text-center"
              >
                <span className="text-base">
                  {remaining && remaining.monthly === 0 && paywallConfig?.enabled && !isPaid
                    ? 'Upgrade to Generate' 
                    : (status.stage === 'idle' || status.stage === 'downloaded') 
                      ? t('buttons.generate') 
                      : t('buttons.processing')}
                </span>
              </button>
              
              {/* Tooltip for disabled button */}
              {!inputText.trim() && status.stage !== 'parsing' && status.stage !== 'analyzing' && status.stage !== 'generating' && !(remaining && remaining.monthly === 0) && (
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
                    <span className="font-semibold text-sm">{t('rateLimit')} {remaining.monthly} {t('perMonth')}</span>
                  </div>
                </div>
                
                {/* Monthly Usage counter */}
                {remaining.monthly > 0 && nextReset?.monthly && (
                  <div className="text-xs">
                    {t('monthlyResets')} {formatResetDate(nextReset.monthly)}
                  </div>
                )}

                {installationId && (
                  <div className="text-xs opacity-60 flex items-center gap-1 mt-1">
                    <span>ID:</span>
                    <code className="font-mono select-all">{installationId}</code>
                  </div>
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
      </div>
      
      {/* Feedback Popup */}
      {showFeedbackPopup && (
        <FeedbackPopup
          presentationId={lastPresentationId}
          onClose={() => setShowFeedbackPopup(false)}
          userAlreadyRated={rated}
        />
      )}

      {/* Pricing modal */}
      {showPricing && (() => {
        const selectedPrice = prices.find(p => p.id === selectedPriceId) ?? prices[0] ?? null;
        const intervalLabel = (p: PaywallPrice) =>
          p.interval === 'year' ? 'year' : p.interval === 'month' ? 'month' : p.interval === 'week' ? 'week' : p.interval;
        const displayAmount = (p: PaywallPrice) => {
          const raw = p.amount; // already in dollars
          if (p.interval === 'year') return (raw / 12).toFixed(2);
          return raw.toFixed(2);
        };
        const currencySymbol = (p: PaywallPrice) => {
          const c = p.currency?.toUpperCase();
          if (!c || c === 'USD') return '$';
          if (c === 'EUR') return '€';
          if (c === 'GBP') return '£';
          return `${c} `;
        };
        return (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center p-4"
            style={{ backgroundColor: 'rgba(0,0,0,0.45)' }}
            onClick={() => { setShowPricing(false); setCheckoutError(null); }}
          >
            <div
              className="bg-white rounded-2xl shadow-2xl w-full max-w-sm relative overflow-hidden"
              onClick={e => e.stopPropagation()}
            >
              {/* Close */}
              <button
                onClick={() => { setShowPricing(false); setCheckoutError(null); }}
                className="absolute top-4 right-4 text-gray-400 hover:text-gray-600 text-lg leading-none z-10"
                aria-label="Close"
              >✕</button>

              <div className="px-7 pt-8 pb-6">
                <h2 className="text-2xl font-bold text-gray-900 text-center leading-tight mb-6">
                  Get a plan to continue<br />using our service
                </h2>

                {prices.length === 0 ? (
                  <p className="text-center text-gray-400 py-6">Loading plans…</p>
                ) : (
                  <div className="space-y-3 mb-5">
                    {prices.map((price) => {
                      const isSelected = price.id === selectedPriceId;
                      const isYearly = price.interval === 'year';
                      const amt = displayAmount(price);
                      const sym = currencySymbol(price);
                      const label = intervalLabel(price);
                      return (
                        <div
                          key={price.id}
                          onClick={() => setSelectedPriceId(price.id)}
                          className={`relative cursor-pointer rounded-xl border-2 px-4 py-4 transition-colors ${
                            isSelected
                              ? 'border-blue-500 bg-white'
                              : 'border-gray-200 bg-white hover:border-gray-300'
                          }`}
                        >
                          {isYearly && (
                            <span className="absolute -top-px right-4 bg-blue-500 text-white text-[10px] font-bold uppercase tracking-wide px-2 py-0.5 rounded-b-md">
                              Most Popular
                            </span>
                          )}
                          <div className="flex items-center justify-between">
                            <div>
                              <p className="text-[11px] font-semibold uppercase tracking-wider text-gray-400 mb-0.5">
                                {price.name || (isYearly ? 'Yearly Plan' : label.charAt(0).toUpperCase() + label.slice(1) + 'ly Plan')}
                              </p>
                              <p className="text-2xl font-bold text-gray-900">
                                {sym}{amt}
                                <span className="text-sm font-normal text-gray-500"> / month</span>
                              </p>
                            </div>
                            <div className={`w-6 h-6 rounded-full border-2 flex items-center justify-center flex-shrink-0 ${
                              isSelected ? 'border-blue-500 bg-blue-500' : 'border-gray-300'
                            }`}>
                              {isSelected && (
                                <svg className="w-3.5 h-3.5 text-white" fill="none" stroke="currentColor" strokeWidth={3} viewBox="0 0 24 24">
                                  <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                                </svg>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* Error */}
                {checkoutError && (
                  <p className="text-red-500 text-xs text-center mb-3">{checkoutError}</p>
                )}

                {/* CTA button */}
                <button
                  onClick={() => selectedPrice && handleCheckout(selectedPrice.id)}
                  disabled={!selectedPrice || checkoutLoading !== null}
                  className="w-full py-4 rounded-full text-white font-bold text-base transition-opacity disabled:opacity-50"
                  style={{ background: 'linear-gradient(135deg, #4f7cff 0%, #1a4fd8 100%)' }}
                >
                  {checkoutLoading ? '…' : selectedPrice
                    ? `Get ${selectedPrice.name || (selectedPrice.interval === 'year' ? 'Yearly' : 'Monthly')} Plan`
                    : 'Get Plan'}
                </button>

                {/* Money-back guarantee */}
                <div className="mt-5 pt-5 border-t border-gray-100 text-center">
                  <p className="font-semibold text-gray-800 text-sm flex items-center justify-center gap-1.5">
                    <span className="inline-flex items-center justify-center w-5 h-5 rounded bg-green-500 text-white text-xs">$</span>
                    100% Money-Back Guarantee
                  </p>
                  <p className="text-xs text-gray-400 mt-1">Not satisfied? We&apos;ll refund you — no questions asked.</p>
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Close outermost container */}
    </main>
    </div>
  );
}

export default App;

