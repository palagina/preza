# ⚠️ Important: Node.js Version Requirement

This project requires **Node.js version 16 or higher**.

## Your Current Setup

You are currently using Node.js v14.21.3, which is outdated and doesn't support modern JavaScript syntax required by this project.

## How to Upgrade Node.js

### Option 1: Using nvm (Node Version Manager) - Recommended

```bash
# Install nvm if you haven't already
curl -o- https://raw.githubusercontent.com/nvm-sh/nvm/v0.39.0/install.sh | bash

# Close and reopen your terminal, then:
nvm install 20
nvm use 20
nvm alias default 20
```

### Option 2: Download from Node.js website

Visit https://nodejs.org/ and download the LTS version (20.x recommended)

## After Upgrading

Once you've upgraded to Node.js 16+, run:

```bash
cd /Users/mariia.palagina/Desktop/Workshop/Preza
npm install
npm run build
```

## Why Upgrade?

- Node.js 14 reached end-of-life in April 2023
- Modern tools like Vite require newer Node versions
- Security vulnerabilities are no longer patched in v14
- Better performance and features in newer versions

---

**Do not proceed with `npm install` until you've upgraded Node.js!**
