# Internationalization (i18n) Implementation

## Overview
The application now supports 7 languages with automatic browser language detection and a manual language selector.

## Supported Languages
- **English** (en) 🇺🇸
- **Russian** (ru) 🇷🇺
- **Spanish** (es) 🇪🇸
- **German** (de) 🇩🇪
- **French** (fr) 🇫🇷
- **Chinese** (zh) 🇨🇳
- **Japanese** (ja) 🇯🇵

## Features
1. **Auto-detection**: The app automatically detects the browser's language setting
2. **Language Selector**: Dropdown in the top-right corner allows manual language switching
3. **Persistence**: Selected language is stored in localStorage
4. **Complete Coverage**: All UI text is translated including:
   - App title and subtitle
   - Instructions
   - Form inputs and placeholders
   - Buttons
   - Status messages
   - Error messages
   - API key configuration
   - Footer

## Technical Implementation

### Libraries Used
- `i18next`: Core internationalization framework
- `react-i18next`: React bindings for i18next
- `i18next-browser-languagedetector`: Automatic language detection

### File Structure
```
src/i18n/
  ├── config.ts              # i18n configuration
  └── locales/
      ├── en.json           # English translations
      ├── ru.json           # Russian translations
      ├── es.json           # Spanish translations
      ├── de.json           # German translations
      ├── fr.json           # French translations
      ├── zh.json           # Chinese translations
      └── ja.json           # Japanese translations
```

### Components
- `LanguageSelector.tsx`: Dropdown component for language selection
- Located in the top-right corner with emerald theme styling

### Usage in Components
Components use the `useTranslation` hook to access translations:

```typescript
import { useTranslation } from 'react-i18next';

function Component() {
  const { t } = useTranslation();
  
  return <h1>{t('app.title')}</h1>;
}
```

## Translation Keys Structure
```json
{
  "app": { ... },           // App branding
  "instructions": { ... },  // User instructions
  "inputs": { ... },        // Form inputs
  "buttons": { ... },       // Action buttons
  "status": { ... },        // Status messages
  "apiKey": { ... },        // API key configuration
  "footer": { ... },        // Footer text
  "alerts": { ... },        // Alert messages
  "errors": { ... },        // Error messages
  "language": { ... }       // Language selector
}
```

## Adding New Languages
1. Create a new JSON file in `src/i18n/locales/` (e.g., `pt.json` for Portuguese)
2. Copy the structure from `en.json` and translate all values
3. Import and add to `src/i18n/config.ts`:
   ```typescript
   import pt from './locales/pt.json';
   
   resources: {
     ...
     pt: { translation: pt },
   }
   ```
4. Add to language selector in `LanguageSelector.tsx`:
   ```typescript
   { code: 'pt', name: 'Português', flag: '🇵🇹' }
   ```

## Language Detection Priority
1. Previously selected language (from localStorage)
2. Browser's language preference (navigator.language)
3. Fallback to English

## Notes
- All translations maintain the professional tone of the UI
- Text lengths vary by language, UI is designed to accommodate this
- Emojis/flags are used only in the language selector dropdown
- The language preference persists across sessions
