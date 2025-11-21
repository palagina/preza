import { useState } from 'react';

interface TextInputProps {
  onSubmit: (text: string) => void;
  disabled?: boolean;
}

function TextInput({ onSubmit, disabled = false }: TextInputProps) {
  const [text, setText] = useState('');

  const handleSubmit = () => {
    if (text.trim() && !disabled) {
      onSubmit(text);
      setText(''); // Clear after submission
    }
  };

  const handlePaste = async () => {
    try {
      const clipboardText = await navigator.clipboard.readText();
      setText(clipboardText);
    } catch (error) {
      console.error('Failed to read clipboard:', error);
      alert('Failed to read clipboard. Please paste manually.');
    }
  };

  return (
    <div className="space-y-4">
      <div>
        <label htmlFor="text-input" className="block text-sm font-medium text-gray-700 mb-2">
          Enter or paste your text
        </label>
        <textarea
          id="text-input"
          className="w-full h-64 px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent resize-none"
          placeholder="Paste your content here... Articles, notes, meeting transcripts, or any text you want to convert into a presentation."
          value={text}
          onChange={(e) => setText(e.target.value)}
          disabled={disabled}
        />
      </div>

      <div className="flex gap-3">
        <button
          className={`
            flex-1 px-6 py-3 rounded-lg font-medium transition-all
            ${disabled || !text.trim()
              ? 'bg-gray-300 text-gray-500 cursor-not-allowed'
              : 'bg-blue-500 text-white hover:bg-blue-600 active:scale-95'
            }
          `}
          onClick={handleSubmit}
          disabled={disabled || !text.trim()}
        >
          🚀 Generate Presentation
        </button>

        <button
          className={`
            px-6 py-3 rounded-lg font-medium border border-gray-300 transition-all
            ${disabled
              ? 'bg-gray-100 text-gray-400 cursor-not-allowed'
              : 'bg-white text-gray-700 hover:bg-gray-50 active:scale-95'
            }
          `}
          onClick={handlePaste}
          disabled={disabled}
        >
          📋 Paste from Clipboard
        </button>
      </div>

      <div className="text-xs text-gray-500">
        <p>💡 Tip: The AI works best with structured content like:</p>
        <ul className="list-disc list-inside ml-2 mt-1">
          <li>Articles with clear sections</li>
          <li>Meeting notes with key points</li>
          <li>Research summaries</li>
          <li>Product descriptions</li>
        </ul>
      </div>
    </div>
  );
}

export default TextInput;
