"use client";

import { useEffect, useRef, useState } from "react";

interface GoogleCredentialResponse {
  credential?: string;
}

interface GoogleAccountsApi {
  accounts?: {
    id?: {
      initialize: (cfg: {
        client_id: string;
        callback: (response: GoogleCredentialResponse) => void;
      }) => void;
      renderButton: (
        parent: HTMLElement,
        options: {
          theme?: "outline" | "filled_blue" | "filled_black";
          size?: "large" | "medium" | "small";
          text?: "signin_with" | "signup_with" | "continue_with";
          shape?: "rectangular" | "pill";
          width?: number;
        }
      ) => void;
    };
  };
}

interface GoogleSignInButtonProps {
  onCredential: (idToken: string) => void | Promise<void>;
  text?: "signin_with" | "signup_with" | "continue_with";
  theme?: "outline" | "filled_blue" | "filled_black";
}

const GOOGLE_CLIENT_ID =
  process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID?.trim().replace(/^["']|["']$/g, "") ||
  "";

export function GoogleSignInButton({
  onCredential,
  text = "continue_with",
  theme = "filled_black"
}: GoogleSignInButtonProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const callbackRef = useRef(onCredential);
  const [scriptError, setScriptError] = useState(false);

  callbackRef.current = onCredential;

  useEffect(() => {
    if (!GOOGLE_CLIENT_ID || typeof window === "undefined") {
      return;
    }

    let cancelled = false;

    const initButton = () => {
      if (cancelled || !containerRef.current) return;
      const g = (window as unknown as { google?: GoogleAccountsApi }).google;
      const idApi = g?.accounts?.id;
      if (!idApi) return;

      containerRef.current.innerHTML = "";
      idApi.initialize({
        client_id: GOOGLE_CLIENT_ID,
        callback: (res) => {
          if (res.credential) {
            void callbackRef.current(res.credential);
          }
        }
      });
      idApi.renderButton(containerRef.current, {
        theme,
        size: "large",
        text,
        shape: "pill",
        width: 320
      });
    };

    const existing = document.querySelector<HTMLScriptElement>(
      'script[src="https://accounts.google.com/gsi/client"]'
    );

    if ((window as unknown as { google?: GoogleAccountsApi }).google?.accounts?.id) {
      initButton();
      return () => {
        cancelled = true;
      };
    }

    if (existing) {
      existing.addEventListener("load", initButton);
      return () => {
        cancelled = true;
        existing.removeEventListener("load", initButton);
      };
    }

    const script = document.createElement("script");
    script.src = "https://accounts.google.com/gsi/client";
    script.async = true;
    script.defer = true;
    script.onload = initButton;
    script.onerror = () => {
      if (!cancelled) setScriptError(true);
    };
    document.head.appendChild(script);

    return () => {
      cancelled = true;
    };
  }, [text, theme]);

  if (!GOOGLE_CLIENT_ID) {
    return (
      <div className="rounded-xl border border-slate-700/80 bg-slate-950/60 px-3 py-2.5 text-center text-[11px] text-slate-400">
        Acceso con Google disponible al configurar{" "}
        <code className="text-slate-300">NEXT_PUBLIC_GOOGLE_CLIENT_ID</code>.
      </div>
    );
  }

  if (scriptError) {
    return (
      <div className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-center text-[11px] text-slate-400">
        No se pudo cargar Google Sign-In sin conexión. Usa tu did:t3n y PIN.
      </div>
    );
  }

  return (
    <div className="flex justify-center">
      <div ref={containerRef} className="min-h-[42px]" />
    </div>
  );
}
