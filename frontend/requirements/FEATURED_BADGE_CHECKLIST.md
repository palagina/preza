# Chrome Web Store Featured Badge Checklist

Last Updated: December 10, 2025

## 🎯 Goal
Get Preza featured on Chrome Web Store to increase visibility and downloads.

---

## ✅ Current Status: GOOD FOUNDATION

### What's Already Working:
- ✅ Manifest V3 compliant
- ✅ Backend proxy for API key security
- ✅ MongoDB-based rate limiting (persistent)
- ✅ Content moderation with OpenAI
- ✅ Multi-language support (50+ locales)
- ✅ TypeScript with proper typing
- ✅ Clean React architecture
- ✅ Privacy policy on Chrome Web Store dashboard
- ✅ New tab pattern (appropriate for this use case)
- ✅ No syntax errors

---

## 🚨 CRITICAL - Must Fix Before Featured Application

### 1. Remove Console Logs (Production Code Quality)
**Status:** ❌ Not Done  
**Priority:** CRITICAL  
**Effort:** 1-2 hours

**Current Issue:**
- 20+ console.log/error/warn statements in production code
- Found in: geminiClient.ts, limitsUtil.ts, App.tsx, parsers, etc.

**Action Required:**
```typescript
// REMOVE these patterns:
console.log('Limits:', remaining);
console.error('Error generating presentation:', error);
console.warn('[Identity] Error getting profile:', error);
```

**Solution:**
- Remove all console statements OR
- Replace with proper logging service (Sentry, LogRocket)
- Keep user-facing errors in UI, not console

**Files to Clean:**
- frontend/src/lib/geminiClient.ts
- frontend/src/lib/limitsUtil.ts
- frontend/src/lib/pdfParser.ts
- frontend/src/lib/imageParser.ts
- frontend/src/lib/docxParser.ts
- frontend/src/sidepanel/App.tsx
- frontend/src/lib/chromeMock.ts
- frontend/src/main.tsx

---

### 2. Clean Up Production Code
**Status:** ❌ Not Done  
**Priority:** CRITICAL  
**Effort:** 30 minutes

**Current Issue:**
- Commented-out code in service-worker.ts
- Unused backup/old files identified but not deleted

**Action Required:**

**A. Clean service-worker.ts:**
Remove all commented code blocks from `frontend/src/background/service-worker.ts`

**B. Delete unused files:**
```bash
rm backend/server.js.backup
rm backend/api/generate.js
rm frontend/src/lib/pptxGenerator.old.ts
rm frontend/src/lib/prompts.ts
rm frontend/src/sidepanel/components/ApiKeyConfig.tsx
rm frontend/src/sidepanel/SidePanel.tsx  # (if duplicate)
```

**C. Verify no dead code:**
- Run `npm run build` and check for warnings
- Use ESLint to identify unused imports/variables

---

### 3. Improve Error Messages
**Status:** ⚠️ Partial  
**Priority:** HIGH  
**Effort:** 2-3 hours

**Current Issue:**
- Generic errors: "Failed to generate presentation"
- Not actionable for users

**Action Required:**
Update error messages to be specific and actionable:

```typescript
// BAD
throw new Error('Failed to generate presentation');

// GOOD
throw new Error('Unable to connect to server. Please check your internet connection and try again.');
throw new Error('File too large (max 10MB). Please use a smaller file.');
throw new Error('Rate limit exceeded. You have 2 presentations remaining today. Resets in 3 hours.');
```

**Files to Update:**
- frontend/src/lib/geminiClient.ts
- frontend/src/lib/pdfParser.ts
- frontend/src/lib/docxParser.ts
- frontend/src/lib/imageParser.ts
- frontend/src/sidepanel/App.tsx

---

### 4. Fix Review Bonus Gaming Issue
**Status:** ❌ Vulnerable  
**Priority:** HIGH  
**Effort:** 2-4 hours

**Current Issue:**
- Users can click "I left a review" without actually reviewing
- 15-second delay is client-side only (easily bypassed)
- Potential Chrome Web Store policy violation

**Options:**

**Option A: Remove Feature** (FASTEST - 15 minutes)
- Delete review bonus banner and API endpoint
- Simplest solution, zero risk

**Option B: Honor System with Disclaimer** (1 hour)
- Add disclaimer: "By clicking, you confirm you left a review"
- Track bonus claims per user (prevent spam)
- Accept that some users may cheat (low stakes)

**Option C: Add Verification** (HARD - may not be possible)
- Chrome Web Store API doesn't provide review verification
- Would need external service or manual verification
- **Not recommended** - too complex for benefit

**Recommendation:** Option A (remove) or Option B (honor system)

**Files Involved:**
- frontend/src/sidepanel/App.tsx (UI logic)
- backend/server.js (/api/grant-review-bonus endpoint)

---

## ⚠️ IMPORTANT - Strongly Recommended

### 5. Add Unit Tests
**Status:** ❌ None  
**Priority:** MEDIUM  
**Effort:** 1-2 days

**Why:**
- Shows code maturity and quality
- Featured extensions typically have tests
- Prevents regressions

**Suggested Coverage:**
```bash
# Install testing dependencies
npm install --save-dev vitest @testing-library/react jsdom

# Test these critical functions:
- lib/pdfParser.ts - parsePDF()
- lib/docxParser.ts - parseDOCX()
- lib/imageParser.ts - parseImage()
- lib/limitsUtil.ts - fetchLimitsFromBackend()
- lib/geminiClient.ts - generateSlidesFromText()
```

**Minimum Goal:**
- 5-10 unit tests for core utilities
- 1-2 integration tests for main flow

---

### 6. Accessibility Improvements
**Status:** ⚠️ Basic  
**Priority:** MEDIUM  
**Effort:** 3-4 hours

**Current Gaps:**
- Missing ARIA labels on interactive elements
- Limited keyboard navigation
- No skip links or focus management

**Action Required:**

**A. Add ARIA Labels:**
```tsx
// File upload button
<label htmlFor="file-upload" aria-label="Upload documents or images">

// Generate button
<button aria-label="Generate PowerPoint presentation" aria-disabled={disabled}>

// Language selector
<select aria-label="Select interface language">
```

**B. Keyboard Navigation:**
- Test all features with keyboard only (Tab, Enter, Escape)
- Add keyboard shortcuts for common actions
- Ensure focus indicators are visible

**C. Screen Reader Testing:**
- Test with VoiceOver (Mac) or NVDA (Windows)
- Ensure status messages are announced
- Add live regions for dynamic content

**Files to Update:**
- frontend/src/sidepanel/App.tsx
- frontend/src/sidepanel/components/FileUpload.tsx
- frontend/src/sidepanel/components/LanguageSelector.tsx

---

### 7. Security Headers Configuration
**Status:** ⚠️ Disabled  
**Priority:** MEDIUM  
**Effort:** 2-3 hours

**Current Issue:**
```javascript
// backend/server.js - CSP and COEP disabled
app.use(helmet({
  contentSecurityPolicy: false,
  crossOriginEmbedderPolicy: false
}));
```

**Action Required:**
Configure CSP properly instead of disabling:

```javascript
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'"],
      imgSrc: ["'self'", "data:", "https:"],
      connectSrc: ["'self'", "https://generativelanguage.googleapis.com"],
      fontSrc: ["'self'"],
      objectSrc: ["'none'"],
      mediaSrc: ["'self'"],
      frameSrc: ["'none'"],
    },
  },
  crossOriginEmbedderPolicy: true
}));
```

**Test After:**
- Verify extension still works
- Check browser console for CSP violations
- Adjust directives as needed

---

### 8. Localization Quality Check
**Status:** ⚠️ Unverified  
**Priority:** LOW-MEDIUM  
**Effort:** Variable (depends on approach)

**Current Issue:**
- 50+ locale files but quality unknown
- May contain auto-translated/placeholder text

**Options:**

**Option A: Keep High-Quality Only** (2-3 hours)
- Manually verify 7 main languages (EN, RU, ES, DE, FR, ZH, JA)
- Remove or mark others as "community contributed"
- Update manifest.json locales list

**Option B: Mark Unverified** (1 hour)
- Add disclaimer in settings: "Some languages are community-contributed"
- Keep all locales but manage expectations

**Option C: Get Professional Translation** (EXPENSIVE)
- Hire translators for top 10 languages
- Cost: $50-200 per language
- Best for serious Featured bid

**Recommendation:** Option A (keep verified only)

---

## 📊 Priority Matrix

| Task | Priority | Effort | Impact | Order |
|------|----------|--------|--------|-------|
| Remove console logs | CRITICAL | 2h | High | 1️⃣ |
| Clean production code | CRITICAL | 30m | Medium | 2️⃣ |
| Improve error messages | HIGH | 3h | High | 3️⃣ |
| Fix review bonus | HIGH | 1-4h | Medium | 4️⃣ |
| Add unit tests | MEDIUM | 2d | Medium | 5️⃣ |
| Accessibility | MEDIUM | 4h | Medium | 6️⃣ |
| Security headers | MEDIUM | 3h | Low | 7️⃣ |
| Localization check | LOW | 3h | Low | 8️⃣ |

---

## 🕒 Timeline to Featured-Ready

### Phase 1: Critical Fixes (1-2 days)
- ✅ Remove all console logs
- ✅ Clean commented/unused code
- ✅ Improve error messages
- ✅ Fix or remove review bonus

**Outcome:** Ready for regular CWS submission

### Phase 2: Quality Improvements (3-5 days)
- ✅ Add unit tests (basic coverage)
- ✅ Accessibility audit and fixes
- ✅ Security headers configuration

**Outcome:** Ready for Featured application

### Phase 3: Polish (Optional)
- ✅ Localization quality check
- ✅ Performance optimization
- ✅ User testing feedback

**Outcome:** Strong Featured candidate

---

## 📋 Pre-Submission Checklist

Before applying for Featured Badge:

- [ ] Zero console logs in production build
- [ ] No commented code in production files
- [ ] All unused files deleted
- [ ] Error messages are user-friendly and actionable
- [ ] Review bonus system resolved (removed or verified)
- [ ] At least 5-10 unit tests passing
- [ ] Keyboard navigation works throughout
- [ ] ARIA labels on all interactive elements
- [ ] Security headers properly configured (not disabled)
- [ ] Tested on Chrome latest version
- [ ] No critical bugs in last 2 weeks
- [ ] User reviews trending positive (4.0+ stars)
- [ ] Active support (respond to reviews/issues)

---

## 🎯 Chrome's Featured Badge Criteria

Based on Chrome Web Store documentation and observation:

### Required:
✅ **High-quality user experience** - Polished UI, smooth interactions  
✅ **Privacy & Security** - Clear policy, minimal permissions, secure code  
✅ **Code Quality** - No console logs, clean production code, tests  
✅ **Stability** - Low crash rate, no critical bugs  
✅ **User Engagement** - Positive reviews, active usage  

### Bonus Points:
⭐ Accessibility features (ARIA, keyboard nav, screen reader support)  
⭐ Comprehensive testing (unit, integration, e2e)  
⭐ Performance optimization (fast load, efficient)  
⭐ Regular updates and active maintenance  
⭐ Unique value proposition (solves real problem well)  

---

## 💡 Quick Wins for Maximum Impact

If you only have 1 day:

1. **Remove console logs** (2 hours) - Biggest code quality signal
2. **Clean commented code** (30 min) - Shows production readiness
3. **Fix top 3 error messages** (2 hours) - Improves UX immediately
4. **Remove review bonus** (15 min) - Eliminates policy risk

These 4 tasks alone significantly improve your Featured chances.

---

## 🔗 Resources

- [Chrome Web Store Developer Policies](https://developer.chrome.com/docs/webstore/program-policies/)
- [Featured Extensions Guidelines](https://developer.chrome.com/docs/webstore/best-practices/)
- [Web Accessibility Standards (WCAG)](https://www.w3.org/WAI/WCAG21/quickref/)
- [React Testing Library](https://testing-library.com/react)
- [Helmet.js CSP Configuration](https://helmetjs.github.io/)

---

## 📝 Notes

- Featured status is earned, not guaranteed - focus on genuine quality
- Start with critical fixes, then iterate based on user feedback
- Monitor analytics after each improvement
- Apply for Featured after 2-4 weeks of stable, high-quality release
- Be patient - Google reviews Featured applications manually

---

**Last Review:** December 10, 2025  
**Next Review:** After Phase 1 completion
