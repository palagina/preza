# Managing Multiple Node.js Versions with nvm

## Your Current Setup

You have the following Node.js versions installed:
- **v8.6.0** - Very old, for legacy projects
- **v14.21.3** - Currently set as default (for your old project)
- **v18.20.5** - **Used for Preza** ✅
- **v22.13.0** - Latest version

## How to Switch Between Projects

### Automatic Switching (Recommended)

When you `cd` into a project directory, nvm can automatically switch to the correct version if a `.nvmrc` file exists.

**This project (Preza) now has a `.nvmrc` file**, so you can just run:

```bash
cd /Users/mariia.palagina/Desktop/Workshop/Preza
nvm use
```

It will automatically use Node 18!

### Manual Switching

#### For Preza (this project):
```bash
cd /Users/mariia.palagina/Desktop/Workshop/Preza
nvm use 18
```

#### For your Node 14 project:
```bash
cd /path/to/your/old/project
nvm use 14
```

#### Check current version:
```bash
node --version
```

## Automatic Switching Setup (Optional but Awesome!)

Add this to your `~/.zshrc` to automatically switch Node versions when you `cd` into a project:

```bash
# Add to ~/.zshrc
autoload -U add-zsh-hook
load-nvmrc() {
  local node_version="$(nvm version)"
  local nvmrc_path="$(nvm_find_nvmrc)"

  if [ -n "$nvmrc_path" ]; then
    local nvmrc_node_version=$(nvm version "$(cat "${nvmrc_path}")")

    if [ "$nvmrc_node_version" = "N/A" ]; then
      nvm install
    elif [ "$nvmrc_node_version" != "$node_version" ]; then
      nvm use
    fi
  elif [ "$node_version" != "$(nvm version default)" ]; then
    echo "Reverting to nvm default version"
    nvm use default
  fi
}
add-zsh-hook chpwd load-nvmrc
load-nvmrc
```

After adding this, every time you `cd` into a directory:
- If it has a `.nvmrc` file → uses that version automatically
- If not → uses your default version (currently Node 14)

## Quick Commands

```bash
# List installed versions
nvm ls

# Install a new version
nvm install 20

# Use a specific version for current session
nvm use 18

# Set a version as default
nvm alias default 18

# Install latest LTS version
nvm install --lts

# Uninstall a version
nvm uninstall 8
```

## For This Project Specifically

**Every time you work on Preza:**

```bash
cd /Users/mariia.palagina/Desktop/Workshop/Preza
nvm use 18  # or just 'nvm use' if you have the auto-switch setup
npm run dev  # Start development
```

**When you're done and switch to your Node 14 project:**

```bash
cd /path/to/your/node14/project
nvm use 14
```

## Summary

✅ **No conflicts** - Each project can use its own Node version
✅ **Easy switching** - Just run `nvm use <version>`
✅ **Automatic** - With `.nvmrc` files and the zsh hook
✅ **Clean** - Keeps your system organized

You're all set! 🚀
