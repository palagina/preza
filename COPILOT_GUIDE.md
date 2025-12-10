# Using GitHub Copilot with Preza

This guide explains how to use GitHub Copilot effectively when developing Preza, the AI-powered document to presentation converter.

## 🚀 Quick Start

### 1. Install GitHub Copilot in VS Code

1. **Install the Extension**
   - Open VS Code
   - Go to Extensions (Ctrl+Shift+X / Cmd+Shift+X)
   - Search for "GitHub Copilot"
   - Click "Install" on both:
     - **GitHub Copilot** - Main AI assistant
     - **GitHub Copilot Chat** - Chat interface (recommended)

2. **Sign In**
   - Click "Sign in to GitHub" when prompted
   - Authorize GitHub Copilot in your browser
   - Return to VS Code

3. **Verify Installation**
   - Look for the Copilot icon in the bottom-right status bar
   - If it shows a checkmark (✓), you're ready!
   - If you see an error, check your GitHub Copilot subscription

### 2. Activate Copilot for This Project

GitHub Copilot will automatically read the `.github/copilot-instructions.md` file in this repository, which provides it with:
- Project overview and architecture
- Tech stack details (React, TypeScript, Vite, Gemini AI)
- Development guidelines and best practices
- Chrome Extension Manifest V3 standards

**No additional configuration needed!** Just open this repository in VS Code.

## 💡 How to Use Copilot

### Inline Suggestions (Auto-complete)

As you type, Copilot will suggest code completions:

1. **Accept**: Press `Tab` to accept the suggestion
2. **Reject**: Press `Esc` or keep typing
3. **Next suggestion**: Press `Alt+]` (Windows/Linux) or `Option+]` (Mac)
4. **Previous suggestion**: Press `Alt+[` (Windows/Linux) or `Option+[` (Mac)

**Example**: Start typing a function name and Copilot will suggest the implementation:

```typescript
// Type this comment:
// Function to parse DOCX file and extract text

// Copilot will suggest:
async function parseDocx(file: File): Promise<string> {
  // ... complete implementation
}
```

### Copilot Chat (Recommended)

Use the chat interface for more complex tasks:

1. **Open Chat**: 
   - Press `Ctrl+Shift+I` (Windows/Linux) or `Cmd+Shift+I` (Mac)
   - Or click the Copilot chat icon in the sidebar

2. **Ask Questions**:
   ```
   How do I add a new slide layout to the PPTX generator?
   ```

3. **Request Code**:
   ```
   Create a function to validate Gemini API responses
   ```

4. **Debug Issues**:
   ```
   This rate limiting logic isn't working correctly, can you help?
   ```

5. **Use Slash Commands**:
   - `/explain` - Explain selected code
   - `/fix` - Suggest a fix for problems
   - `/tests` - Generate unit tests
   - `/doc` - Add documentation comments

## 🎯 Project-Specific Tips

### Frontend Development (React + TypeScript)

**1. Component Generation**
```typescript
// Comment: Create a FileUpload component that accepts PDF and DOCX files
// Copilot will generate a complete React component with TypeScript types
```

**2. Type Definitions**
```typescript
// Comment: Interface for slide layout with title, content, and speaker notes
// Copilot will create the TypeScript interface
```

**3. Internationalization**
```typescript
// Comment: Add French translation for "Generate Presentation" button
// Copilot will suggest the i18n key and translation
```

### Backend Development (Express + Gemini AI)

**1. API Endpoints**
```typescript
// Comment: Create POST endpoint for /api/generate with rate limiting
// Copilot will generate Express route with middleware
```

**2. Error Handling**
```typescript
// Comment: Handle Gemini API timeout errors with retry logic
// Copilot will suggest try-catch with exponential backoff
```

**3. Rate Limiting**
```typescript
// Comment: Track presentation count by installation ID
// Copilot will suggest data structure and logic
```

### Chrome Extension Development

**1. Manifest Configuration**
```json
// Comment: Add permission for chrome.downloads API
// Copilot will suggest the correct manifest entry
```

**2. Storage API**
```typescript
// Comment: Save user's language preference to chrome.storage.local
// Copilot will generate chrome.storage API calls
```

**3. Message Passing**
```typescript
// Comment: Send file content from sidepanel to background script
// Copilot will suggest chrome.runtime.sendMessage implementation
```

## 🔥 Common Use Cases

### 1. Adding a New Feature

**Chat Prompt**:
```
I want to add support for .txt files. I need to:
1. Update the file upload validation
2. Add a text parser in src/lib/
3. Update the UI to show .txt as supported
Where should I start?
```

### 2. Fixing a Bug

**Steps**:
1. Select the buggy code
2. Open Copilot Chat
3. Type: `/fix` or "Why is this code throwing an error?"
4. Review and apply the suggestion

### 3. Writing Tests

**Chat Prompt**:
```
Generate unit tests for the pptxGenerator.ts file using Jest
```

Or use the `/tests` command:
1. Open the file you want to test
2. Open Copilot Chat
3. Type: `/tests`

### 4. Understanding Code

**Steps**:
1. Select a complex function
2. Open Copilot Chat
3. Type: `/explain`
4. Copilot will explain what the code does

### 5. Refactoring

**Chat Prompt**:
```
Refactor this function to use async/await instead of promises
```

Or:
```
Extract this logic into a separate utility function
```

## 📚 Best Practices

### 1. Write Descriptive Comments

Good comments help Copilot understand intent:

```typescript
// ❌ Bad: Generate slide
// ✅ Good: Generate a title slide with company logo and presentation date

// ❌ Bad: Parse file
// ✅ Good: Parse DOCX file using Mammoth.js and extract plain text content
```

### 2. Use Copilot Chat for Complex Tasks

For multi-file changes or architecture questions, use Chat instead of inline suggestions:

```
I need to add a new "image grid" layout. This requires:
- Adding the layout to src/types/index.ts
- Implementing it in src/lib/pptxGenerator.ts
- Updating the Gemini prompt in src/lib/prompts.ts
Can you help me plan this?
```

### 3. Review All Suggestions

Copilot is smart but not perfect:
- Always review suggested code
- Check for TypeScript type errors
- Verify Chrome Extension API usage
- Test the code before committing

### 4. Leverage Project Context

Copilot knows about this project's structure. Be specific:

```
Using the existing parseDocx function in src/lib/docxParser.ts as a template,
create a similar parseRTF function
```

### 5. Ask for Explanations

If Copilot suggests something you don't understand:

```
Explain this regex pattern: /\[(.*?)\]/g
```

## 🛠️ Advanced Features

### 1. Workspace Context

Copilot understands your entire workspace:

```
@workspace How is the Gemini API client implemented?
```

```
@workspace Where are the translation files located?
```

### 2. File References

Reference specific files in your prompts:

```
Update #file:manifest.json to add the downloads permission
```

### 3. Symbol Search

Find specific functions or types:

```
Show me the implementation of generatePptx function
```

### 4. Multi-file Edits

Ask Copilot to make changes across files:

```
Add support for .csv files. Update all relevant files including
validators, parsers, and UI components.
```

## 🐛 Troubleshooting

### Copilot Not Working

1. **Check Status Bar**: Look for the Copilot icon (bottom-right)
2. **Check Subscription**: GitHub Copilot requires an active subscription
3. **Sign Out/In**: Click the Copilot icon → Sign out → Sign in
4. **Reload VS Code**: `Ctrl+Shift+P` → "Developer: Reload Window"

### Poor Suggestions

1. **Add More Context**: Write better comments or use Chat
2. **Check File Type**: Ensure the file extension is correct (.ts, .tsx, etc.)
3. **Update Copilot**: Extensions → GitHub Copilot → Update

### Copilot Ignoring Instructions

1. **Verify copilot-instructions.md**: Check `.github/copilot-instructions.md` exists
2. **Be More Specific**: Use detailed prompts
3. **Use Chat**: Complex tasks work better in Chat mode

## 📖 Learn More

- [GitHub Copilot Documentation](https://docs.github.com/en/copilot)
- [VS Code Copilot Guide](https://code.visualstudio.com/docs/copilot/overview)
- [Copilot Chat Tips](https://code.visualstudio.com/docs/copilot/copilot-chat)
- [Copilot Keyboard Shortcuts](https://docs.github.com/en/copilot/using-github-copilot/getting-started-with-github-copilot#keyboard-shortcuts-for-github-copilot)

## 💬 Example Chat Conversations

### Example 1: Adding a Feature

**You**: 
```
I want to add a dark mode toggle to the side panel. How should I implement this?
```

**Copilot**:
```
For dark mode in a Chrome Extension with React, I recommend:

1. Add a toggle in LanguageSelector.tsx or create a new component
2. Store the preference in chrome.storage.local
3. Use Tailwind's dark mode classes (dark:bg-gray-900, etc.)
4. Update tailwind.config.js to use 'class' strategy

Would you like me to show you the code for each step?
```

### Example 2: Debugging

**You**:
```
The rate limiting isn't working. Users can make unlimited requests.
Here's the code: [paste code]
```

**Copilot**:
```
I see the issue. The rate limit check is using:
  if (hourlyCount > LIMITS.hourly)

But it should be:
  if (hourlyCount >= LIMITS.hourly)

This allows 6 requests instead of 5. Also, make sure you're checking
the rate limit BEFORE incrementing the counter.
```

### Example 3: Learning the Codebase

**You**:
```
@workspace How does the app handle file uploads and send them to the backend?
```

**Copilot**:
```
The file upload flow:

1. User selects file in sidepanel/App.tsx
2. File is parsed locally based on type:
   - PDF: pdfParser.ts
   - DOCX: docxParser.ts
   - Image: imageParser.ts (converts to base64)
3. Extracted text is sent to backend via geminiClient.ts
4. Backend calls Gemini API in backend/api/generate.js
5. Response is used to generate PPTX with pptxGenerator.ts
6. File downloads automatically

Images stay local - only text is sent to backend.
```

---

## 🎉 You're Ready!

GitHub Copilot is now configured for this project. Start coding and let Copilot assist you!

**Quick Tips**:
- Use `Tab` to accept suggestions
- Use `Ctrl+Shift+I` (Windows/Linux) or `Cmd+Shift+I` (Mac) to open Chat
- Write good comments for better suggestions
- Review all code before committing

Happy coding! 🚀
