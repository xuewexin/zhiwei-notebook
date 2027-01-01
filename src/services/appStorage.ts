// Use a fresh, tab-local memory store for the demo, including preferences,
// onboarding, review history and sync settings. Never replace window.localStorage.
export const isDemo = typeof window !== 'undefined'
  && new URLSearchParams(window.location.search).get('demo') === '1';

const memory = new Map<string, string>();
export const appStorage: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> = {
  getItem(key) {
    return isDemo ? memory.get(key) ?? null : localStorage.getItem(key);
  },
  setItem(key, value) {
    if (isDemo) memory.set(key, value);
    else localStorage.setItem(key, value);
  },
  removeItem(key) {
    if (isDemo) memory.delete(key);
    else localStorage.removeItem(key);
  },
};
