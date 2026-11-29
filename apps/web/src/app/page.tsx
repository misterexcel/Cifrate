"use client";

import { useEffect, useState } from "react";
import type { CamouflagePreset } from "@cifrate/shared";
import { CalculatorFacade } from "@/components/CalculatorFacade";
import { LandingPage } from "@/components/LandingPage";
import { WeatherFacade } from "@/components/WeatherFacade";
import { getCamouflagePreset } from "@/lib/camouflage";

export default function HomePage() {
  const [preset, setPreset] = useState<CamouflagePreset>("NONE");

  useEffect(() => {
    setPreset(getCamouflagePreset());
  }, []);

  if (preset === "CLIMA_SANTIAGO") {
    return <WeatherFacade />;
  }

  if (preset === "CALCULADORA") {
    return <CalculatorFacade />;
  }

  return <LandingPage />;
}
