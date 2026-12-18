const SESSION_TOKEN_KEY = "clima_santiago_session_jwt";
const DID_REF_KEY = "clima_santiago_station_ref";
const SANDBOX_MODE_KEY = "clima_santiago_sandbox_mode";

export function saveSession(didT3n: string, token: string): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(DID_REF_KEY, didT3n);
  window.sessionStorage.setItem(SESSION_TOKEN_KEY, token);
  window.sessionStorage.removeItem(SANDBOX_MODE_KEY);
}

export function saveSandboxSession(didT3n: string, token: string): void {
  if (typeof window === "undefined") return;
  window.sessionStorage.setItem(SESSION_TOKEN_KEY, token);
  window.sessionStorage.setItem(SANDBOX_MODE_KEY, "1");
  window.sessionStorage.setItem(`${DID_REF_KEY}_sandbox`, didT3n);
}

export function isSandboxSession(): boolean {
  if (typeof window === "undefined") return false;
  return window.sessionStorage.getItem(SANDBOX_MODE_KEY) === "1";
}

export function getSavedDid(): string | null {
  if (typeof window === "undefined") return null;
  return window.localStorage.getItem(DID_REF_KEY);
}

export function getSessionToken(): string | null {
  if (typeof window === "undefined") return null;
  return window.sessionStorage.getItem(SESSION_TOKEN_KEY);
}

export function clearEphemeralSession(): void {
  if (typeof window === "undefined") return;
  window.sessionStorage.removeItem(SESSION_TOKEN_KEY);
  window.sessionStorage.removeItem(SANDBOX_MODE_KEY);
  window.sessionStorage.removeItem(`${DID_REF_KEY}_sandbox`);
}
