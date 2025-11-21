# Pre-Deployment Checklist

Use this checklist before deploying Preza to production.

## Backend Deployment

### Prerequisites
- [ ] Vercel account created
- [ ] Gemini API key obtained from https://aistudio.google.com/app/apikey
- [ ] Vercel CLI installed: `npm install -g vercel`

### Setup
- [ ] `cd backend`
- [ ] `npm install` completed successfully
- [ ] Created `backend/.env` from `backend/.env.example`
- [ ] Added real Gemini API key to `backend/.env`
- [ ] `npm run dev` works locally
- [ ] Tested endpoint with curl (see BACKEND_IMPLEMENTATION.md)

### Deployment
- [ ] `vercel login` completed
- [ ] `vercel` initial deployment successful
- [ ] `vercel env add GEMINI_API_KEY` added to all environments
- [ ] `npm run deploy` production deployment successful
- [ ] Noted production URL (e.g., https://preza-backend.vercel.app)

### Verification
- [ ] Backend URL is accessible
- [ ] Test API call returns valid JSON
- [ ] Rate limiting works (test 6 rapid requests)
- [ ] CORS headers present in response
- [ ] Vercel dashboard shows successful deployments

## Frontend Build

### Configuration
- [ ] `cd ..` (return to root directory)
- [ ] Created `.env` from `.env.example`
- [ ] Set `VITE_BACKEND_URL` to production backend URL
- [ ] **VERIFIED**: No `VITE_GEMINI_API_KEY` in `.env` file
- [ ] **VERIFIED**: `backend/.env` is in `.gitignore`

### Dependencies
- [ ] `npm install` completed successfully
- [ ] No security vulnerabilities: `npm audit`
- [ ] All dependencies up to date: `npm outdated`

### Build
- [ ] `npm run build` completes without errors
- [ ] `dist` folder created
- [ ] Manifest file present in `dist/manifest.json`
- [ ] All assets copied to `dist`

### Local Testing
- [ ] Open `chrome://extensions/` in Chrome
- [ ] Enable "Developer mode"
- [ ] Load unpacked extension from `dist` folder
- [ ] Extension icon appears in toolbar
- [ ] Side panel opens successfully

### Feature Testing
- [ ] **Text Input**: Paste text and generate presentation
- [ ] **PDF Upload**: Upload PDF file
- [ ] **DOCX Upload**: Upload DOCX file
- [ ] **Image Upload**: Upload JPG/PNG image
- [ ] **Multiple Files**: Upload multiple files together
- [ ] **Language Switching**: Test all 7 languages
- [ ] **Rate Limiting**: Make 6 requests to trigger limit
- [ ] **Error Handling**: Test with invalid input
- [ ] **Download**: Verify PPTX file downloads
- [ ] **Auto-Reset**: UI resets after 3 seconds
- [ ] **Textarea Expansion**: Test with long text

### Packaging
- [ ] `cd dist`
- [ ] `zip -r ../preza-extension.zip .`
- [ ] ZIP file size < 100MB (Web Store limit)
- [ ] ZIP file created successfully

## Chrome Web Store Submission

### Developer Account
- [ ] Chrome Web Store Developer account created
- [ ] $5 registration fee paid
- [ ] Developer profile completed

### Store Assets Prepared
- [ ] Icon 128x128 ready (`public/icons/icon128.png`)
- [ ] Screenshots prepared (1280x800 or 640x400):
  - [ ] Main interface
  - [ ] File upload demo
  - [ ] Generated presentation example
- [ ] Promotional tile (440x280, optional)
- [ ] Store description written (see DEPLOYMENT.md)
- [ ] Privacy policy hosted (with public URL)

### Submission
- [ ] Go to Chrome Web Store Developer Dashboard
- [ ] Click "New Item"
- [ ] Upload `preza-extension.zip`
- [ ] Fill in required fields:
  - [ ] Name: Preza - Document to Presentation Converter
  - [ ] Summary
  - [ ] Description
  - [ ] Category: Productivity
  - [ ] Language: English
- [ ] Upload screenshots
- [ ] Add privacy policy URL
- [ ] Justify permissions:
  - [ ] `storage`: For preferences and Installation ID
  - [ ] `sidePanel`: For dedicated workspace
- [ ] Submit for review

## Security Checklist

### API Key Protection
- [ ] **CRITICAL**: No `VITE_GEMINI_API_KEY` in any committed files
- [ ] **CRITICAL**: `.env` is in `.gitignore`
- [ ] **CRITICAL**: `backend/.env` is in `.gitignore`
- [ ] API key only in Vercel environment variables
- [ ] Frontend uses `VITE_BACKEND_URL` only

### Rate Limiting
- [ ] Installation ID generated on first run
- [ ] Installation ID stored in `chrome.storage.local`
- [ ] Backend receives `X-Installation-ID` header
- [ ] 5 presentations/hour limit enforced
- [ ] 20 presentations/day limit enforced
- [ ] Clear error messages shown on rate limit

### Privacy
- [ ] No user data stored on backend
- [ ] Images processed locally only
- [ ] Text sent to backend is not logged
- [ ] Installation ID is anonymous
- [ ] Privacy policy accurate and complete

## Git Checklist

### Before Committing
- [ ] **VERIFY**: No `.env` file in repository
- [ ] **VERIFY**: No `backend/.env` file in repository
- [ ] **VERIFY**: No API keys in any files
- [ ] `.gitignore` includes:
  - [ ] `.env`
  - [ ] `backend/.env`
  - [ ] `dist`
  - [ ] `node_modules`
  - [ ] `backend/node_modules`
  - [ ] `backend/.vercel`

### Final Commit
```bash
git status  # Verify no sensitive files
git add .
git commit -m "feat: add Vercel backend with rate limiting for Chrome Web Store deployment"
git push
```

## Monitoring Setup

### Vercel
- [ ] Vercel project dashboard bookmarked
- [ ] Email notifications enabled
- [ ] Deployment webhooks configured (optional)

### Chrome Web Store
- [ ] Developer dashboard bookmarked
- [ ] Email notifications enabled
- [ ] Analytics tracking enabled

### Testing Schedule
- [ ] Day 1: Monitor Vercel logs every 2 hours
- [ ] Day 2-7: Monitor daily
- [ ] Week 2+: Monitor weekly

## Rollback Plan

If issues arise:

### Backend Rollback
```bash
cd backend
vercel rollback
```

### Extension Rollback
1. Go to Chrome Web Store Developer Dashboard
2. Select extension
3. Click "Package" tab
4. Upload previous version ZIP
5. Submit for expedited review

### Emergency Backend Fix
```bash
cd backend
# Make fixes
vercel --prod  # Deploy immediately
```

## Post-Deployment

### First 24 Hours
- [ ] Monitor Vercel logs for errors
- [ ] Check Chrome Web Store review status
- [ ] Test extension from clean browser profile
- [ ] Monitor for user reviews/feedback

### First Week
- [ ] Daily log review
- [ ] Track installation count
- [ ] Monitor rate limit hits
- [ ] Check Gemini API usage
- [ ] Respond to user reviews

### First Month
- [ ] Weekly analytics review
- [ ] Adjust rate limits if needed
- [ ] Plan feature updates
- [ ] Consider Redis upgrade if scaling

## Success Criteria

Extension is successfully deployed when:
- [ ] Available on Chrome Web Store
- [ ] At least 10 test users installed
- [ ] All features working in production
- [ ] Rate limiting functioning correctly
- [ ] No critical errors in Vercel logs
- [ ] User reviews are positive (>4 stars)

## Troubleshooting Contact

If you encounter issues:

1. **Check Documentation**:
   - README.md
   - BACKEND_SETUP.md
   - DEPLOYMENT.md
   - BACKEND_IMPLEMENTATION.md

2. **Debug Tools**:
   - Chrome DevTools Console
   - Vercel Logs: `vercel logs --follow`
   - Network Tab (inspect API calls)

3. **Common Solutions**:
   - Clear `chrome.storage.local`
   - Reload extension
   - Restart Vercel deployment
   - Check environment variables

## Final Verification

Before clicking "Submit" on Chrome Web Store:

```bash
# 1. Verify no API keys in repo
grep -r "VITE_GEMINI_API_KEY" .
# Should return: .env.example only

# 2. Verify backend is live
curl https://your-backend.vercel.app/api/generate \
  -X POST \
  -H "Content-Type: application/json" \
  -H "X-Installation-ID: test" \
  -d '{"text": "test", "hasImages": false, "imageCount": 0}'
# Should return: valid JSON

# 3. Verify ZIP is correct
unzip -l preza-extension.zip | grep manifest.json
# Should show: manifest.json

# 4. Verify .env is not in ZIP
unzip -l preza-extension.zip | grep ".env"
# Should return: nothing
```

---

**Ready?** Check off all items above, then submit to Chrome Web Store! 🚀

**Remember**: It typically takes 1-3 days for initial review. Check your email for updates from the Chrome Web Store team.
