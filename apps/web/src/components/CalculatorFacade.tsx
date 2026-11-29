"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { apiClient } from "@/lib/api-client";
import { getSavedDid, saveSession } from "@/lib/session";
import { PinPadModal } from "./PinPadModal";

const KEYPAD: Array<Array<{ label: string; kind: "num" | "op" | "fn" | "eq" }>> = [
  [
    { label: "C", kind: "fn" },
    { label: "⌫", kind: "fn" },
    { label: "%", kind: "op" },
    { label: "÷", kind: "op" }
  ],
  [
    { label: "7", kind: "num" },
    { label: "8", kind: "num" },
    { label: "9", kind: "num" },
    { label: "×", kind: "op" }
  ],
  [
    { label: "4", kind: "num" },
    { label: "5", kind: "num" },
    { label: "6", kind: "num" },
    { label: "-", kind: "op" }
  ],
  [
    { label: "1", kind: "num" },
    { label: "2", kind: "num" },
    { label: "3", kind: "num" },
    { label: "+", kind: "op" }
  ],
  [
    { label: "0", kind: "num" },
    { label: ".", kind: "num" },
    { label: "00", kind: "num" },
    { label: "=", kind: "eq" }
  ]
];

function evaluateExpression(expr: string): string {
  const normalized = expr.replace(/×/g, "*").replace(/÷/g, "/");
  if (!/^[0-9+\-*/.%() ]+$/.test(normalized)) {
    return "0";
  }
  try {
    const fn = new Function(`"use strict"; return (${normalized});`);
    const result = fn() as unknown;
    if (typeof result === "number" && Number.isFinite(result)) {
      return Number(result.toFixed(6)).toString();
    }
  } catch {
    // Expresión incompleta
  }
  return expr;
}

export function CalculatorFacade() {
  const router = useRouter();
  const [display, setDisplay] = useState("0");
  const [history, setHistory] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const clearTapCountRef = useRef(0);
  const clearTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  function registerClearTap() {
    clearTapCountRef.current += 1;
    if (clearTimerRef.current) {
      clearTimeout(clearTimerRef.current);
    }
    if (clearTapCountRef.current >= 3) {
      clearTapCountRef.current = 0;
      setModalOpen(true);
      return;
    }
    clearTimerRef.current = setTimeout(() => {
      clearTapCountRef.current = 0;
    }, 1000);
  }

  async function handleEquals() {
    const clean = display.trim();
    const savedDid = getSavedDid();

    if (/^\d{4,8}$/.test(clean) && savedDid) {
      try {
        const res = await apiClient.unlock({ didT3n: savedDid, pin: clean });
        if (res.mode === "normal" && res.sessionToken) {
          saveSession(savedDid, res.sessionToken);
          router.push("/vault");
          return;
        }
        if (res.mode === "decoy") {
          // PIN de coacción: mostrar resultado aritmético neutro sin alertar
          setHistory(`${clean} =`);
          setDisplay("0");
          return;
        }
      } catch {
        // Si no coincide o falla red, seguir operando como calculadora normal
      }
    }

    setHistory(`${display} =`);
    setDisplay(evaluateExpression(display));
  }

  function handlePress(label: string) {
    if (label === "C") {
      setDisplay("0");
      setHistory("");
      registerClearTap();
      return;
    }

    if (label === "⌫") {
      setDisplay((prev) => (prev.length <= 1 ? "0" : prev.slice(0, -1)));
      return;
    }

    if (label === "=") {
      void handleEquals();
      return;
    }

    setDisplay((prev) => {
      if (prev === "0" && /^[0-9]$/.test(label)) return label;
      if (prev === "0" && label === "00") return "0";
      return `${prev}${label}`.slice(0, 20);
    });
  }

  return (
    <main className="flex min-h-screen flex-col justify-end bg-slate-950 px-4 pb-8 pt-6 text-slate-100">
      <div className="mx-auto w-full max-w-sm space-y-5">
        <div className="rounded-3xl border border-slate-800/80 bg-slate-900/70 p-6 text-right shadow-inner">
          <div className="min-h-[20px] truncate text-xs text-slate-500">
            {history || "Calculadora estándar"}
          </div>
          <div className="mt-2 truncate font-mono text-4xl font-light tracking-tight text-white">
            {display}
          </div>
        </div>

        <div className="grid gap-2.5">
          {KEYPAD.map((row, rIdx) => (
            <div key={rIdx} className="grid grid-cols-4 gap-2.5">
              {row.map((btn) => {
                const style =
                  btn.kind === "eq"
                    ? "bg-teal-600 text-white hover:bg-teal-500"
                    : btn.kind === "op"
                      ? "bg-slate-800 text-teal-300 hover:bg-slate-700"
                      : btn.kind === "fn"
                        ? "bg-slate-800/70 text-slate-300 hover:bg-slate-700"
                        : "bg-slate-900 text-white hover:bg-slate-800";
                return (
                  <button
                    key={btn.label}
                    type="button"
                    onClick={() => handlePress(btn.label)}
                    className={`h-16 rounded-2xl border border-slate-800/70 text-xl font-medium transition active:scale-95 ${style}`}
                  >
                    {btn.label}
                  </button>
                );
              })}
            </div>
          ))}
        </div>

        <p className="text-center text-[11px] text-slate-600">
          Modo calculadora · Ingresa tu PIN y presiona = (o toca C 3 veces)
        </p>
      </div>

      <PinPadModal open={modalOpen} onClose={() => setModalOpen(false)} />
    </main>
  );
}
