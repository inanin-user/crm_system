const DEV = process.env.NEXT_PUBLIC_DEV_TAB_AUTH === "true"; // inlined at build time
const KEY = "tab_auth_token";
const MAX_AGE = 60 * 60 * 24 * 7;

function writeCookie(token: string) {
  document.cookie = `auth_token=${token}; path=/; max-age=${MAX_AGE}; samesite=lax`;
}

function readCookie(): string | null {
  const m = document.cookie.match(/(?:^|;\s*)auth_token=([^;]*)/);
  return m ? decodeURIComponent(m[1]) : null;
}

// call right after a successful login
export function saveTabToken() {
  if (!DEV) return;
  const token = readCookie();
  if (token) sessionStorage.setItem(KEY, token);
}

export function clearTabToken() {
  if (DEV) sessionStorage.removeItem(KEY);
}

function applyTabToken() {
  const token = sessionStorage.getItem(KEY);
  if (token && readCookie() !== token) writeCookie(token);
}

// call once on app start
export function initTabAuth() {
  if (!DEV) return;
  applyTabToken();

  // every fetch (including Next's own navigation requests) sends this tab's token
  const originalFetch = window.fetch;
  window.fetch = (...args) => {
    applyTabToken();
    return originalFetch(...args);
  };

  // full page loads and switching back to this tab
  window.addEventListener("focus", applyTabToken);
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) applyTabToken();
  });
  window.addEventListener("beforeunload", applyTabToken);
}