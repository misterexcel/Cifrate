const SESSION_TOKEN_KEY = "clima_santiago_session_jwt";
const DID_REF_KEY = "clima_santiago_station_ref";

export function saveSession(didT3n: string, token: string): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(DID_REF_KEY, didT3n);
  window.sessionStorage.setItem(SESSION_TOKEN_KEY, token);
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
}
