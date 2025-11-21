# Security Considerations for Embedded API Keys

## ⚠️ Important Security Information

When you embed a Gemini API key in your Chrome extension using the `.env` file approach, you should understand the following:

## What Happens

1. **The API key is embedded in the built extension** (in the `dist` folder)
2. **Anyone who installs your extension can extract the key** by inspecting the code
3. **All API usage is charged to YOUR Google Cloud account**
4. **Users get a simpler experience** - no configuration needed

## Security Implications

### ✅ **Safe for:**
- Personal use extensions (you're the only user)
- Internal company tools with trusted users
- Demos and prototypes with usage monitoring
- Free tier usage with quota limits set

### ❌ **Not recommended for:**
- Public Chrome Web Store releases
- Open source projects on GitHub
- Extensions with many unknown users
- Production apps with high usage

## Protection Strategies

### 1. **Set API Quotas** (Recommended!)
Visit https://console.cloud.google.com/apis/api/generativelanguage.googleapis.com/quotas

- Set **daily request limits** (e.g., 100 requests/day)
- Set **per-user limits** (e.g., 10 requests/minute)
- Enable **billing alerts** to monitor costs

### 2. **Monitor Usage**
- Check usage at: https://aistudio.google.com/app/apikey
- Review the Gemini API dashboard regularly
- Set up billing alerts in Google Cloud Console

### 3. **Use a Backend Proxy** (Most Secure)
Instead of embedding the key in the extension:
- Create a simple backend server (Node.js/Python)
- Store the API key on YOUR server
- Extension calls YOUR server → Server calls Gemini
- You can add rate limiting, authentication, etc.

### 4. **Restrict API Key** (Partial Protection)
In Google Cloud Console, you can:
- Restrict the key to specific APIs only
- Set application restrictions (though Chrome extensions are hard to restrict)
- Monitor usage patterns

## Current Setup

This extension uses **Option A: Embedded API Key** for maximum simplicity.

**Your responsibility:**
- ✅ Set quota limits in Google Cloud Console
- ✅ Monitor usage regularly
- ✅ Revoke and regenerate key if you see suspicious activity
- ✅ Don't push `.env` to public GitHub repos (already in `.gitignore`)

## Alternative: User-Provided Keys

If you want users to provide their own API keys:

1. **Remove** or don't set `VITE_GEMINI_API_KEY` in `.env`
2. **The extension will show an API key input field**
3. **Each user uses their own quota**
4. **More secure, but requires user setup**

To switch back to user-provided keys, simply delete the `.env` file or remove the `VITE_GEMINI_API_KEY` line.

---

## Recommendation

For your use case (simple user experience), the embedded key approach is fine **IF**:

1. You set up quota limits (do this now!)
2. You monitor usage weekly
3. You're prepared to regenerate the key if needed
4. The extension is for personal use or a small trusted group

For a public release, consider implementing a backend proxy service.
