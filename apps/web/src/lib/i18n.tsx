"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState
} from "react";

export type AppLocale = "es" | "en";
export type EmergencyRegion = "CL" | "GLOBAL";

interface I18nContextValue {
  locale: AppLocale;
  setLocale: (next: AppLocale) => void;
  region: EmergencyRegion;
  setRegion: (next: EmergencyRegion) => void;
  isEn: boolean;
  t: (es: string, en: string) => string;
}

const LOCALE_STORAGE_KEY = "cifrate_locale";
const REGION_STORAGE_KEY = "cifrate_region";

const I18nContext = createContext<I18nContextValue>({
  locale: "es",
  setLocale: () => {},
  region: "CL",
  setRegion: () => {},
  isEn: false,
  t: (es) => es
});

function detectBrowserLocale(): AppLocale {
  if (typeof navigator === "undefined") return "es";
  const preferred = (
    navigator.languages?.[0] ||
    navigator.language ||
    "es"
  ).toLowerCase();
  return preferred.startsWith("es") ? "es" : "en";
}

function detectBrowserRegion(detectedLocale: AppLocale): EmergencyRegion {
  if (typeof navigator === "undefined") return "CL";
  const lang = (
    navigator.languages?.[0] ||
    navigator.language ||
    ""
  ).toLowerCase();
  let tz = "";
  try {
    tz = Intl.DateTimeFormat().resolvedOptions().timeZone || "";
  } catch {
    tz = "";
  }
  if (lang.includes("-cl") || tz === "America/Santiago") {
    return "CL";
  }
  return detectedLocale === "es" ? "CL" : "GLOBAL";
}

export function I18nProvider({ children }: { children: React.ReactNode }) {
  const [locale, setLocaleState] = useState<AppLocale>("es");
  const [region, setRegionState] = useState<EmergencyRegion>("CL");

  useEffect(() => {
    const savedLocale = localStorage.getItem(LOCALE_STORAGE_KEY);
    const initialLocale: AppLocale =
      savedLocale === "es" || savedLocale === "en"
        ? savedLocale
        : detectBrowserLocale();

    const savedRegion = localStorage.getItem(REGION_STORAGE_KEY);
    const initialRegion: EmergencyRegion =
      savedRegion === "CL" || savedRegion === "GLOBAL"
        ? savedRegion
        : detectBrowserRegion(initialLocale);

    setLocaleState(initialLocale);
    setRegionState(initialRegion);
    document.documentElement.lang = initialLocale;
  }, []);

  const setLocale = useCallback((next: AppLocale) => {
    setLocaleState(next);
    if (typeof window !== "undefined") {
      localStorage.setItem(LOCALE_STORAGE_KEY, next);
      document.documentElement.lang = next;
    }
  }, []);

  const setRegion = useCallback((next: EmergencyRegion) => {
    setRegionState(next);
    if (typeof window !== "undefined") {
      localStorage.setItem(REGION_STORAGE_KEY, next);
    }
  }, []);

  const value = useMemo<I18nContextValue>(
    () => ({
      locale,
      setLocale,
      region,
      setRegion,
      isEn: locale === "en",
      t: (es: string, en: string) => (locale === "en" ? en : es)
    }),
    [locale, setLocale, region, setRegion]
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nContextValue {
  return useContext(I18nContext);
}
