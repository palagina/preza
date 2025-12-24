import { useState, useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import ProcessingStatus from './components/ProcessingStatus';
import LanguageSelector from './components/LanguageSelector';
import { parsePDF } from '../lib/pdfParser';
import { parseDOCX } from '../lib/docxParser';
import { parseImage } from '../lib/imageParser';
import { GeminiClient } from '../lib/geminiClient';
import { PowerPointGenerator } from '../lib/pptxGenerator';
import Rating from './components/Rating';
import AccordionInstructions from './components/AccordionInstructions';
import type { ProcessingStatus as ProcessingStatusType } from '../types';
import { fetchLimitsFromBackend } from '../lib/limitsUtil';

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
  const [used, setUsed] = useState<{ hourly: number; monthly: number } | null>(null);
  const [nextReset, setNextReset] = useState<{ hourly: number | null; monthly: number | null } | null>(null);
  const [rated, setRated] = useState<boolean>(false);
  const [showReviewButton, setShowReviewButton] = useState<boolean>(false);
  const [bonusMessage, setBonusMessage] = useState<string>('');

  // Fetch limits using limitsUtil
  const fetchLimits = async () => {
    try {
      const { remaining, used, nextReset, rated } = await fetchLimitsFromBackend();
      setRemaining(remaining);
      setUsed(used);
      setNextReset(nextReset);
      setRated(rated || false);
    } catch (error) {
      // Silent fail - limits will show default values
    }
  };

  // Handle star click - open review and show button after delay
  const handleStarClick = () => {
    // Hide the bonus banner
    setBonusMessage('');
    
    // Show "I left a review" button after 10 seconds
    // This gives users more time to actually leave a review
    setTimeout(() => {
      setShowReviewButton(true);
    }, 10000);
  };

  // Claim review bonus
  const claimReviewBonus = async () => {
    try {
      const installationId = await (await import('../lib/limitsUtil')).getOrCreateInstallationId();
      const BACKEND_URL = import.meta.env.VITE_BACKEND_URL || 'http://localhost:3000';
      
      const response = await fetch(`${BACKEND_URL}/api/grant-review-bonus`, {
        method: 'POST',
        headers: {
          'x-installation-id': installationId
        }
      });
      
      const data = await response.json();
      
      if (response.ok) {
        setRated(true);
        setShowReviewButton(false);
        setBonusMessage('✨ ' + data.message);
        
        // Update remaining count and used count (hourly is reset on bonus)
        if (remaining) {
          setRemaining({
            hourly: data.hourlyLeft,
            monthly: data.monthlyLeft
          });
          setUsed({
            hourly: 0,
            monthly: Math.max(0, (used?.monthly ?? 0) - 5)
          });
        }
        
        // Clear success message after 5 seconds
        setTimeout(() => setBonusMessage(''), 5000);
      } else {
        // Show specific error messages from backend
        const errorMsg = data.message || data.error || 'Failed to claim bonus';
        setBonusMessage('❌ ' + errorMsg);
        setTimeout(() => setBonusMessage(''), 5000);
      }
    } catch (error) {
      alert('Failed to claim bonus. Please try again.');
    }
  };

  // Run fetchLimits every time the extension is opened (on mount)
  useEffect(() => {
    fetchLimits();
  }, []);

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

  const handleGenerate = async () => {
    try {
      // Clear previous download info
      
      if (files.length === 0 && !inputText.trim()) {
        alert(t('alerts.noContent'));
        return;
      }

      if (status.stage === 'downloaded' || status.stage === 'error') {
        setStatus({
          stage: 'idle',
          statusKey: 'idle',
          progress: 0,
        });
      }

      // Start progress at 0
      setStatus({
        stage: 'parsing',
        statusKey: 'parsing',
        progress: 0,
      });


      // Small delay to show 0%
      await new Promise(resolve => setTimeout(resolve, 300));

      let combinedText = '';
      const allImages = [];
      const documentFiles: string[] = [];
      const imageFiles: string[] = [];

      // Add user's text input first
      if (inputText.trim()) {
        combinedText += inputText.trim() + '\n\n';
      }

      // Parse all uploaded files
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

        let parsedDocument;

        if (fileExtension === 'pdf') {
          parsedDocument = await parsePDF(file);
          documentFiles.push(file.name);
        } else if (fileExtension === 'docx') {
          parsedDocument = await parseDOCX(file);
          documentFiles.push(file.name);
        } else if (fileExtension && ["jpg", "jpeg", "png", "gif", "webp"].includes(fileExtension)) {
          parsedDocument = await parseImage(file);
          imageFiles.push(file.name);
        } else {
          // Skip unsupported file types silently
          continue;
        }

        // Combine text
        if (parsedDocument.text) {
          combinedText += `\n\n--- From ${file.name} ---\n${parsedDocument.text}`;
        }

        // Collect images
        if (parsedDocument.images) {
          allImages.push(...parsedDocument.images);
        }
      }

      if (!combinedText.trim()) {
        throw new Error(t('errors.noContent'));
      }

      // Slow progress for analysis
      setStatus({
        stage: 'analyzing',
        statusKey: 'analyzingStructure',
        progress: 18,
      });
      await new Promise(resolve => setTimeout(resolve, 1200));

      setStatus({
        stage: 'analyzing',
        statusKey: 'analyzing',
        progress: 32,
      });
      await new Promise(resolve => setTimeout(resolve, 1800));

      // Generate presentation using backend
      const geminiClient = new GeminiClient();
      // Pass fileName and imageNames for backend tracking
      const fileName = documentFiles.length > 0 ? documentFiles.join(', ') : undefined;
      const imageNames = imageFiles.length > 0 ? imageFiles : undefined;
      
      const geminiPromise = geminiClient.generateSlidesFromText(
        combinedText,
        allImages.length > 0 ? allImages : undefined,
        fileName,
        imageNames,
        i18n.language
      );

      // Simulate slow progress during AI generation
      for (let p = 38; p <= 78; p += 5) {
        setStatus({
          stage: 'generating',
          statusKey: 'generating',
          progress: p,
        });
        await new Promise(resolve => setTimeout(resolve, 600));
      }

      const geminiResponse = await geminiPromise;

      setStatus({
        stage: 'generating',
        statusKey: 'finalizingPresentation',
        progress: 90,
      });
      await new Promise(resolve => setTimeout(resolve, 500));

      const pptxGenerator = new PowerPointGenerator();
      
      // Extract Pexels images from slides and add to allImages array
      const processedSlides = geminiResponse.slides.map(slide => {
        if (slide.imageData && !slide.imageIndex) {
          // Add Pexels image to allImages array
          const imageIndex = allImages.length;
          allImages.push(slide.imageData);
          
          // Update slide to reference the image by index
          return {
            ...slide,
            useImage: true,
            imageIndex: imageIndex
          };
        }
        return slide;
      });
      
      await pptxGenerator.generatePresentation(
        {
          title: inputText.trim() ? 
            inputText.split('\n')[0].substring(0, 50) : 
            (files.length > 0 ? files[0].name.replace(/\.[^/.]+$/, '') : 'Presentation'),
          slides: processedSlides,
          metadata: {
            theme: geminiResponse.themeId
          }
        },
        geminiResponse.theme,
        allImages
      );

      // Update remaining presentations count
      if (geminiResponse.remaining) {
        setRemaining(geminiResponse.remaining);
      }
      if (geminiResponse.used) {
        setUsed(geminiResponse.used);
      }
      if (geminiResponse.nextReset) {
        setNextReset(geminiResponse.nextReset);
      }

      // Clear files and text after successful generation
      setFiles([]);
      setInputText('');

      setStatus({
        stage: 'downloaded',
        statusKey: 'downloaded',
        progress: 100,
      });
    } catch (error) {
      setStatus({
        stage: 'idle',
        statusKey: 'error',
        errorMessage: error instanceof Error ? error.message : undefined,
        progress: 0,
      });
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 flex justify-center p-6">
      <div className="max-w-2xl w-full">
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
        {status.stage === 'idle' && remaining && (
          (remaining.hourly === 0 || remaining.monthly === 0) && (
            <div className="bg-red-100 border border-red-300 text-red-800 rounded-lg px-4 py-3 mb-4 text-sm font-semibold flex items-center gap-2">
              <svg className="w-5 h-5 text-red-500" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01M21 12c0 4.97-4.03 9-9 9s-9-4.03-9-9 4.03-9 9-9 9 4.03 9 9z" /></svg>
              {remaining.hourly === 0 && (
                <span>{t('alerts.hourlyLimit')}</span>
              )}
              {remaining.monthly === 0 && (
                <span>{t('alerts.monthlyLimit', { resetDate: formatResetDate(nextReset?.monthly ?? null) })}</span>
              )}
            </div>
          )
        )}

        <div className="bg-emerald-500 rounded-2xl shadow-xl border-2 border-emerald-600 overflow-hidden">
          <div className="p-8 space-y-6">
            <AccordionInstructions t={t} />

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
                disabled={['parsing', 'analyzing', 'generating'].includes(status.stage)}
              />
            </div>

            {/* File Upload */}
            <div>
              <input
                id="file-upload"
                type="file"
                multiple
                accept=".pdf,.docx,.doc,.jpg,.jpeg,.png,.gif,.webp"
                onChange={(e) => {
                  if (e.target.files) {
                    handleFilesAdded(Array.from(e.target.files));
                  }
                }}
                className="hidden"
                disabled={['parsing', 'analyzing', 'generating'].includes(status.stage)}
              />
              <label
                htmlFor="file-upload"
                className={`inline-block px-5 py-2.5 rounded-xl text-sm font-semibold transition-colors shadow-sm ${
                  ['parsing', 'analyzing', 'generating'].includes(status.stage)
                    ? 'bg-gray-200 text-gray-700 opacity-50 cursor-not-allowed'
                    : 'bg-gray-200 text-gray-700 hover:bg-gray-300 cursor-pointer'
                }`}
              >
                {t('inputs.chooseFiles')}
              </label>
            </div>

            {/* File List */}
            {files.length > 0 && (
              <div className="space-y-3">
                <label className="block text-base font-bold text-white">
                  {t('inputs.selectedFiles')} ({files.length})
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
            <button
              onClick={handleGenerate}
              disabled={
                ['parsing', 'analyzing', 'generating'].includes(status.stage) ||
                (files.length === 0 && !inputText.trim()) ||
                !!(remaining && (remaining.hourly === 0 || remaining.monthly === 0))
              }
              className="mx-auto block bg-violet-500 hover:bg-violet-600 disabled:bg-gray-400 disabled:cursor-not-allowed text-white font-bold py-2 px-6 rounded-xl transition-all duration-300 shadow-xl hover:shadow-violet-600/50 transform hover:-translate-y-1 min-w-fit whitespace-nowrap w-64 text-center"
            >
              <span className="text-base">{(status.stage === 'idle' || status.stage === 'downloaded') ? t('buttons.generate') : t('buttons.processing')}</span>
            </button>

            {/* Remaining Presentations Counter */}
            {remaining && used && (
              <div className="text-white space-y-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-2">
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                    <span className="font-semibold text-sm">{t('rateLimit')} {remaining.monthly} {t('perMonth')}</span>
                  </div>
                </div>
                
                {/* Hourly Usage (only show if monthly limit not exhausted) */}
                {remaining.monthly > 0 && (
                  <div className="text-xs opacity-90">
                    <span className="font-medium">{used.hourly}/5 {t('hourlyUsage')}</span>
                    {nextReset?.hourly && remaining.hourly < 5 && (
                      <span className="opacity-75"> • {t('resets')} {formatResetDate(nextReset.hourly)}</span>
                    )}
                  </div>
                )}
                
                {nextReset?.monthly && (
                  <div className="text-xs opacity-80">
                    {t('monthlyResets')} {formatResetDate(nextReset.monthly)}
                  </div>
                )}
                
                {/* Review Bonus Inline */}
                {remaining.monthly <= 5 && !rated && !bonusMessage && (
                  <div className="flex items-center gap-2 flex-wrap">
                    <div className="flex items-center gap-1.5">
                      <svg className="w-4 h-4 text-yellow-300" fill="currentColor" viewBox="0 0 20 20">
                        <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" />
                      </svg>
                      <span className="font-semibold text-sm text-yellow-300">{t('rateUsPromo')}</span>
                    </div>
                    {showReviewButton && (
                      <button
                        onClick={claimReviewBonus}
                        className="bg-yellow-300 text-gray-900 font-semibold text-xs py-1 px-3 rounded-lg hover:bg-yellow-200 transition-colors duration-200"
                      >
                        ✓ I left a review
                      </button>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* Success Message */}
            {bonusMessage && (
              <div className="bg-green-500 text-white rounded-lg px-4 py-3 mt-4 shadow-lg font-semibold text-center">
                {bonusMessage}
              </div>
            )}
          </div>
        </div>
        

      {/* Rating Component */}
      <div className="mt-8">
        {/* Rating stars and feedback/review links */}
        <Rating onStarClick={handleStarClick} />
      </div>
      {/* Close outermost container */}
    </div>
    </div>
  );
}

export default App;

