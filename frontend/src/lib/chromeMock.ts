// Mock Chrome APIs for browser development mode
export const createChromeMock = () => {
  if (typeof chrome !== 'undefined' && chrome.storage) {
    return chrome; // Real Chrome extension environment
  }

  // Mock chrome.storage API using localStorage
  const mockStorage = {
    local: {
      get: (keys: string | string[] | null, callback?: (result: any) => void): Promise<any> => {
        const promise = new Promise((resolve) => {
          const result: any = {};
          const keyList = Array.isArray(keys) ? keys : keys ? [keys] : [];
          
          if (keyList.length === 0) {
            // Get all items
            for (let i = 0; i < localStorage.length; i++) {
              const key = localStorage.key(i);
              if (key) {
                try {
                  result[key] = JSON.parse(localStorage.getItem(key) || 'null');
                } catch {
                  result[key] = localStorage.getItem(key);
                }
              }
            }
          } else {
            // Get specific keys
            keyList.forEach(key => {
              const value = localStorage.getItem(key);
              if (value !== null) {
                try {
                  result[key] = JSON.parse(value);
                } catch {
                  result[key] = value;
                }
              }
            });
          }
          
          resolve(result);
        });

        if (callback) {
          promise.then(callback);
        }

        return promise;
      },
      set: (items: { [key: string]: any }, callback?: () => void): Promise<void> => {
        const promise = new Promise<void>((resolve) => {
          Object.keys(items).forEach(key => {
            localStorage.setItem(key, JSON.stringify(items[key]));
          });
          resolve();
        });

        if (callback) {
          promise.then(callback);
        }

        return promise;
      },
      remove: (keys: string | string[], callback?: () => void): Promise<void> => {
        const promise = new Promise<void>((resolve) => {
          const keyList = Array.isArray(keys) ? keys : [keys];
          keyList.forEach(key => localStorage.removeItem(key));
          resolve();
        });

        if (callback) {
          promise.then(callback);
        }

        return promise;
      },
      clear: (callback?: () => void): Promise<void> => {
        const promise = new Promise<void>((resolve) => {
          localStorage.clear();
          resolve();
        });

        if (callback) {
          promise.then(callback);
        }

        return promise;
      }
    }
  };

  // Mock chrome.runtime API
  const mockRuntime = {
    sendMessage: (message: any, callback?: (response: any) => void): Promise<any> => {
      console.warn('[Browser Mode] chrome.runtime.sendMessage called:', message);
      const promise = Promise.resolve({ 
        success: false, 
        error: 'Background script not available in browser mode' 
      });

      if (callback) {
        promise.then(callback);
      }

      return promise;
    },
    onMessage: {
      addListener: (_callback: Function) => {
        console.warn('[Browser Mode] chrome.runtime.onMessage.addListener called');
      }
    }
  };

  // Mock chrome.downloads API
  const mockDownloads = {
    search: (query: any, callback: (results: any[]) => void) => {
      console.warn('[Browser Mode] chrome.downloads.search called with:', query);
      // Return empty results in browser mode
      callback([]);
    },
    show: (downloadId: number) => {
      console.warn('[Browser Mode] chrome.downloads.show called with id:', downloadId);
    }
  };

  return {
    storage: mockStorage,
    runtime: mockRuntime,
    downloads: mockDownloads
  };
};

// Export a global chrome object for use throughout the app
export const chromeApi = createChromeMock();
