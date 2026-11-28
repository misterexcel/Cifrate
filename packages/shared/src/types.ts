export type ExecutionMode = "REAL" | "SIMULATION";

export type ContactStatus = "INVITED" | "VERIFIED" | "REVOKED";

export type JourneyStatus =
  | "ACTIVE"
  | "COMPLETED_SAFE"
  | "ESCALATED_TIMEOUT"
  | "ESCALATED_DURESS"
  | "CANCELLED";

export type EmergencyStatus = "TRIGGERED" | "DISPATCHED" | "RESOLVED";

export type EvidenceType = "AUDIO" | "IMAGE" | "DOCUMENT";

export interface ChileHelpline {
  code: string;
  name: string;
  description: string;
  telHref: string;
}

export interface T3GatewayStatus {
  mode: "live" | "mock";
  env: string;
  wasmLoaded: boolean;
  trustAnchorVerified: boolean;
  ready: boolean;
  tenantDid?: string;
}

export interface HealthResponse {
  status: "ok" | "degraded";
  service: string;
  timestamp: string;
  db: "connected" | "disconnected";
  t3Runtime: T3GatewayStatus;
}
