"use client";

import { useEffect, useRef, useState } from "react";
import { vibrateSilently } from "@/lib/native-bridge";

interface HoldToTriggerButtonProps {
  requireHold: boolean;
  holdDurationMs?: number;
  disabled?: boolean;
  onTrigger: () => void;
  className?: string;
  progressBarClassName?: string;
  holdHint?: string;
  children: React.ReactNode;
}

export function HoldToTriggerButton({
  requireHold,
  holdDurationMs = 1800,
  disabled = false,
  onTrigger,
  className = "",
  progressBarClassName = "bg-white/25",
  holdHint,
  children
}: HoldToTriggerButtonProps) {
  const [holding, setHolding] = useState(false);
  const [progress, setProgress] = useState(0);
  const rafRef = useRef<number | null>(null);
  const startRef = useRef<number>(0);
  const triggeredRef = useRef(false);

  const cancelHold = () => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    setHolding(false);
    setProgress(0);
  };

  useEffect(() => {
    return () => {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
      }
    };
  }, []);

  const startHold = () => {
    if (disabled || !requireHold) return;
    triggeredRef.current = false;
    setHolding(true);
    startRef.current = performance.now();
    vibrateSilently(25);

    const step = (now: number) => {
      const elapsed = now - startRef.current;
      const pct = Math.min(100, (elapsed / holdDurationMs) * 100);
      setProgress(pct);
      if (pct >= 100) {
        rafRef.current = null;
        setHolding(false);
        setProgress(0);
        if (!triggeredRef.current) {
          triggeredRef.current = true;
          vibrateSilently(90);
          onTrigger();
        }
        return;
      }
      rafRef.current = requestAnimationFrame(step);
    };

    rafRef.current = requestAnimationFrame(step);
  };

  if (!requireHold) {
    return (
      <button
        type="button"
        disabled={disabled}
        onClick={onTrigger}
        className={className}
      >
        {children}
      </button>
    );
  }

  return (
    <button
      type="button"
      disabled={disabled}
      onPointerDown={startHold}
      onPointerUp={cancelHold}
      onPointerLeave={cancelHold}
      onPointerCancel={cancelHold}
      onContextMenu={(e) => e.preventDefault()}
      className={`relative overflow-hidden select-none touch-none ${className}`}
    >
      {holding && (
        <span
          aria-hidden="true"
          style={{ width: `${progress}%` }}
          className={`pointer-events-none absolute inset-y-0 left-0 transition-none ${progressBarClassName}`}
        />
      )}
      <span className="relative z-10 flex w-full flex-col items-center justify-center">
        {children}
        {holdHint && (
          <span className="mt-0.5 text-[10px] font-medium opacity-80">
            {holding ? `${Math.round(progress)}%` : holdHint}
          </span>
        )}
      </span>
    </button>
  );
}
