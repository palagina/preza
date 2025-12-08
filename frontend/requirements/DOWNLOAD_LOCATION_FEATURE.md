# Download Location Feature

## Overview
Added functionality to show users where their generated presentation was downloaded, eliminating the need to search for files.

## Implementation Details

### 1. Chrome Extension Permissions
**File**: `frontend/public/manifest.json`
- Added `"downloads"` permission to enable Chrome downloads API access

### 2. Backend Return Value
**File**: `frontend/src/lib/pptxGenerator.ts`
- Changed `generatePresentation()` return type from `Promise<void>` to `Promise<string>`
- Returns the downloaded file name: `${data.title}.pptx`

### 3. Frontend State Management
**File**: `frontend/src/sidepanel/App.tsx`
- Added state: `const [downloadedFileName, setDownloadedFileName] = useState<string | null>(null)`
- Captures fileName after successful generation
- Clears fileName when:
  - User dismisses the success status
  - User starts a new generation

### 4. UI Component
**File**: `frontend/src/sidepanel/App.tsx`
- Added "Show in Downloads Folder" button that appears after successful download
- Uses Chrome downloads API to reveal file in system file manager
- Button is only shown when:
  - Status is 'downloaded'
  - downloadedFileName is available

### 5. Chrome Downloads API Integration
```typescript
chrome.downloads.search({ filename: downloadedFileName }, (results) => {
  if (results && results.length > 0) {
    chrome.downloads.show(results[0].id);
  }
});
```

### 6. Internationalization
Added `"showInDownloads"` translation key to all 7 languages:
- **English**: "Show in Downloads Folder"
- **Spanish**: "Mostrar en carpeta de Descargas"
- **French**: "Afficher dans le dossier Téléchargements"
- **Russian**: "Показать в папке Загрузки"
- **German**: "Im Download-Ordner anzeigen"
- **Japanese**: "ダウンロードフォルダで表示"
- **Chinese**: "在下载文件夹中显示"

## User Experience Flow

1. User generates a presentation
2. Status shows "Presentation downloaded successfully!"
3. A blue button appears below: "Show in Downloads Folder"
4. Clicking the button opens the system file manager and highlights the downloaded file
5. User can immediately access their presentation without searching

## Technical Benefits

- **No manual file searching**: Direct access to downloaded file
- **Cross-platform**: Works on Windows, macOS, and Linux
- **Fully translated**: Supports all 7 extension languages
- **Clean state management**: Button disappears when user starts new generation
- **Graceful degradation**: If file not found in downloads, nothing happens (no errors)

## Testing Checklist

- [ ] Generate a presentation and verify button appears
- [ ] Click button and verify file is shown in system file manager
- [ ] Dismiss status and verify button disappears
- [ ] Start new generation and verify button is cleared
- [ ] Test in all 7 languages
- [ ] Verify downloads permission is granted on extension install
