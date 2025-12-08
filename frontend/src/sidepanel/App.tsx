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
import type { ParsedDocument, FileType, ProcessingStatus as ProcessingStatusType } from '../types';

function App() {
  const { t } = useTranslation();
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const [status, setStatus] = useState<ProcessingStatusType>({
    stage: 'idle',
    statusKey: 'idle',
    progress: 0,
  });
  const [files, setFiles] = useState<File[]>([]);
  const [inputText, setInputText] = useState<string>('');
  const [remaining, setRemaining] = useState<{ hourly: number; monthly: number | null } | null>({
    hourly: 5,
    monthly: 15
  });
  const [nextReset, setNextReset] = useState<{ hourly: number; monthly: number | null } | null>({
    hourly: Date.now() + 3600000,
    monthly: Date.now() + 2592000000
  });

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
      const allImages: string[] = [];

      // Add user's text input first
      if (inputText.trim()) {
        combinedText += inputText.trim() + '\n\n';
      }

      // Parse all uploaded files
      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        const fileExtension = file.name.split('.').pop()?.toLowerCase() as FileType;

        setStatus({
          stage: 'parsing',
          statusKey: 'extractingContent',
          fileName: file.name,
          fileIndex: i + 1,
          fileCount: files.length,
          progress: Math.round((i / files.length) * 15),
        });
        await new Promise(resolve => setTimeout(resolve, 350));

        let parsedDocument: ParsedDocument;

        if (fileExtension === 'pdf') {
          parsedDocument = await parsePDF(file);
        } else if (fileExtension === 'docx') {
          parsedDocument = await parseDOCX(file);
        } else if (['jpg', 'jpeg', 'png', 'gif', 'webp'].includes(fileExtension)) {
          parsedDocument = await parseImage(file);
        } else {
          console.warn(`Skipping unsupported file type: ${file.name}`);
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
      const geminiPromise = geminiClient.generateSlidesFromText(
        combinedText,
        allImages.length > 0 ? allImages : undefined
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
      const fileName = await pptxGenerator.generatePresentation(
        {
          title: inputText.trim() ? 
            inputText.split('\n')[0].substring(0, 50) : 
            (files.length > 0 ? files[0].name.replace(/\.[^/.]+$/, '') : 'Presentation'),
          slides: geminiResponse.slides,
        },
        geminiResponse.theme,
        allImages
      );

      // Store the downloaded file name

      // Update remaining presentations count
      if (geminiResponse.remaining) {
        setRemaining(geminiResponse.remaining);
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
      console.error('Error generating presentation:', error);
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
              <p className="text-base text-gray-700 font-medium">
                {t('app.subtitle')}
              </p>
            </div>
            <LanguageSelector />
          </div>
        </div>

        {/* Status Display */}
        <ProcessingStatus status={status} onDismiss={handleDismissStatus} />
        {/* Presentation Limit Notification */}
        {status.stage === 'idle' && remaining && (
          (remaining.hourly === 0 || (remaining.monthly !== null && remaining.monthly === 0)) && (
            <div className="bg-red-100 border border-red-300 text-red-800 rounded-lg px-4 py-3 mb-4 text-sm font-semibold flex items-center gap-2">
              <svg className="w-5 h-5 text-red-500" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01M21 12c0 4.97-4.03 9-9 9s-9-4.03-9-9 4.03-9 9-9 9 4.03 9 9z" /></svg>
              {remaining.hourly === 0 && (
                <span>{t('alerts.hourlyLimit')}</span>
              )}
              {remaining.monthly !== null && remaining.monthly === 0 && (
                <span>{t('alerts.monthlyLimit', { resetDate: formatResetDate(nextReset?.monthly ?? null) })}</span>
              )}
            </div>
          )
        )}


        {/* Unified Input Section */}
        <div className="bg-emerald-500 rounded-2xl shadow-xl border-2 border-emerald-600 overflow-hidden">
          <div className="p-8 space-y-6">
            {/* Instructions Accordion */}
            <AccordionInstructions t={t} />

            {/* Text Input */}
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
                className={`inline-block px-5 py-2.5 bg-gray-200 text-gray-700 rounded-xl text-sm font-semibold hover:bg-gray-300 transition-colors shadow-sm ${
                  status.stage !== 'idle' ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'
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
                !!(remaining && (remaining.hourly === 0 || (remaining.monthly !== null && remaining.monthly === 0)))
              }
              className="mx-auto block bg-violet-500 hover:bg-violet-600 disabled:bg-gray-400 disabled:cursor-not-allowed text-white font-bold py-2 px-6 rounded-xl transition-all duration-300 shadow-xl hover:shadow-violet-600/50 transform hover:-translate-y-1 min-w-fit whitespace-nowrap"
            >
              <span className="text-base">{(status.stage === 'idle' || status.stage === 'downloaded') ? t('buttons.generate') : t('buttons.processing')}</span>
            </button>

            {/* Remaining Presentations Counter */}
            {remaining && (
              <div className="bg-white/20 backdrop-blur-sm rounded-xl p-4 border-2 border-white/30">
                <div className="text-white space-y-2">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center space-x-2">
                      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                      </svg>
                      <span className="font-semibold text-sm">{t('rateLimit')}</span>
                    </div>
                    <div className="text-lg font-bold">{remaining.monthly !== null ? remaining.monthly : '∞'} {t('perMonth')}</div>
                  </div>
                  {nextReset?.monthly && (
                    <div className="text-xs opacity-80">
                      {t('resetIn')}: {formatResetDate(nextReset.monthly)}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
        

      {/* Rating Component */}
      <div className="mt-8">
        {/* Rating stars and feedback/review links */}
        <Rating />
      </div>
      {/* Close outermost container */}
    </div>
    </div>
  );
}

export default App;
