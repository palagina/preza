import { useState, useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import ProcessingStatus from './components/ProcessingStatus';
import LanguageSelector from './components/LanguageSelector';
import { parsePDF } from '../lib/pdfParser';
import { parseDOCX } from '../lib/docxParser';
import { parseImage } from '../lib/imageParser';
import { GeminiClient } from '../lib/geminiClient';
import { PowerPointGenerator } from '../lib/pptxGenerator';
import type { ParsedDocument, FileType, ProcessingStatus as ProcessingStatusType } from '../types';

function App() {
  const { t } = useTranslation();
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const [status, setStatus] = useState<ProcessingStatusType>({
    stage: 'idle',
    message: t('status.idle'),
    progress: 0,
  });
  const [files, setFiles] = useState<File[]>([]);
  const [inputText, setInputText] = useState<string>('');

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
    setFiles(prev => [...prev, ...newFiles]);
  };

  const handleFileRemove = (index: number) => {
    setFiles(prev => prev.filter((_, i) => i !== index));
  };

  const handleDismissStatus = () => {
    setStatus({
      stage: 'idle',
      message: t('status.idle'),
      progress: 0,
    });
  };

  const handleGenerate = async () => {
    try {
      if (files.length === 0 && !inputText.trim()) {
        alert(t('alerts.noContent'));
        return;
      }

      setStatus({
        stage: 'parsing',
        message: t('status.parsing'),
        progress: 10,
      });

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
          message: `${t('status.parsing')} ${file.name} (${i + 1}/${files.length})...`,
          progress: 10 + (i / files.length) * 30,
        });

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

      setStatus({
        stage: 'analyzing',
        message: t('status.analyzing'),
        progress: 50,
      });

      // Generate presentation using backend
      const geminiClient = new GeminiClient();
      const geminiResponse = await geminiClient.generateSlidesFromText(
        combinedText,
        allImages.length > 0 ? allImages : undefined
      );

      setStatus({
        stage: 'generating',
        message: t('status.generating'),
        progress: 90,
      });

      const pptxGenerator = new PowerPointGenerator();
      await pptxGenerator.generatePresentation(
        {
          title: inputText.trim() ? 
            inputText.split('\n')[0].substring(0, 50) : 
            (files.length > 0 ? files[0].name.replace(/\.[^/.]+$/, '') : 'Presentation'),
          slides: geminiResponse.slides,
        },
        geminiResponse.theme,
        allImages
      );

      setStatus({
        stage: 'downloaded',
        message: t('status.downloaded'),
        progress: 100,
      });

      // Reset form after 3 seconds
      setTimeout(() => {
        setFiles([]);
        setInputText('');
        setStatus({
          stage: 'idle',
          message: t('status.idle'),
          progress: 0,
        });
      }, 3000);
    } catch (error) {
      console.error('Error generating presentation:', error);
      setStatus({
        stage: 'error',
        message: error instanceof Error ? error.message : t('status.error'),
        progress: 0,
      });
    }
  };

  return (
    <div className="min-h-screen bg-white p-6">
      <LanguageSelector />
      <div className="max-w-3xl mx-auto">
        {/* Header */}
        <div className="mb-10 text-center">
          <h1 className="text-5xl font-bold text-emerald-900 mb-3 tracking-tight">
            {t('app.title')}
          </h1>
          <p className="text-lg text-gray-700 font-medium">
            {t('app.subtitle')}
          </p>
        </div>

        {/* Status Display */}
        <ProcessingStatus status={status} onDismiss={handleDismissStatus} />

        {/* Unified Input Section */}
        <div className="bg-emerald-500 rounded-2xl shadow-2xl border-2 border-emerald-600 overflow-hidden mb-8">
          <div className="p-10 space-y-8">
            {/* Instructions */}
            <div className="bg-white/20 backdrop-blur-sm rounded-xl p-6 border-2 border-white/30">
              <h2 className="text-xl font-bold text-white mb-3">{t('instructions.title')}</h2>
              <p className="text-base text-white leading-relaxed mb-2">
                {t('instructions.description')}
              </p>
              <p className="text-sm text-white/90 font-medium">
                {t('instructions.supportedFormats')}
              </p>
            </div>

            {/* Text Input */}
            <div>
              <textarea
                ref={textareaRef}
                value={inputText}
                onChange={(e) => setInputText(e.target.value)}
                placeholder={t('inputs.textPlaceholder')}
                className="w-full min-h-[144px] px-5 py-4 bg-white border-2 border-emerald-300 rounded-xl focus:ring-4 focus:ring-emerald-300 focus:border-emerald-400 resize-y text-base transition-all duration-300 placeholder:text-gray-500 text-gray-900 font-medium shadow-lg overflow-y-auto"
                style={{ maxHeight: '50vh' }}
                disabled={status.stage !== 'idle'}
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
                disabled={status.stage !== 'idle'}
              />
              <label
                htmlFor="file-upload"
                className={`inline-block px-6 py-3 bg-gray-200 text-gray-700 rounded-xl text-base font-semibold hover:bg-gray-300 transition-colors shadow-sm ${
                  status.stage !== 'idle' ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'
                }`}
              >
                {t('inputs.chooseFiles')}
              </label>
            </div>

            {/* File List */}
            {files.length > 0 && (
              <div className="space-y-4">
                <label className="block text-lg font-bold text-white">
                  {t('inputs.selectedFiles')} ({files.length})
                </label>
                <div className="space-y-3">
                  {files.map((file, index) => (
                    <div
                      key={index}
                      className="flex items-center justify-between bg-white px-5 py-4 rounded-xl border-2 border-emerald-300 shadow-lg"
                    >
                      <span className="text-base text-gray-900 truncate flex-1 font-semibold">
                        {file.name}
                      </span>
                      <button
                        onClick={() => handleFileRemove(index)}
                        className="ml-4 text-red-600 hover:text-red-800 text-base font-bold transition-colors"
                        disabled={status.stage !== 'idle'}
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
              disabled={(status.stage !== 'idle' && status.stage !== 'downloaded') || (files.length === 0 && !inputText.trim())}
              className="w-full bg-violet-500 hover:bg-violet-600 disabled:bg-gray-400 disabled:cursor-not-allowed text-white font-bold py-5 px-6 rounded-xl transition-all duration-300 shadow-2xl hover:shadow-violet-600/50 transform hover:-translate-y-1"
            >
              <span className="text-lg">{(status.stage === 'idle' || status.stage === 'downloaded') ? t('buttons.generate') : t('buttons.processing')}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default App;
