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
  initStep?: string;
  error?: string;
}

export interface HealthResponse {
  status: "ok" | "degraded";
  service: string;
  timestamp: string;
  db: "connected" | "disconnected";
  t3Runtime: T3GatewayStatus;
}

export interface RegisterDidRequest {
  aliasPublic: string;
  normalPin: string;
  duressPin: string;
}

export interface RegisterDidResponse {
  userId: string;
  didT3n: string;
  aliasPublic: string;
  sessionToken: string;
}

export interface UnlockRequest {
  didT3n: string;
  pin: string;
}

export interface UnlockResponse {
  mode: "normal" | "decoy";
  sessionToken?: string;
  aliasPublic?: string;
}

export interface UserProfileResponse {
  id: string;
  didT3n: string;
  aliasPublic: string;
  camouflagePreset: string;
  contactsCount: number;
  verifiedContactsCount: number;
  createdAt: string;
}

export interface TrustedContactDto {
  id: string;
  aliasLabel: string;
  contactDidT3n: string | null;
  vcReceiptId: string | null;
  status: ContactStatus;
  inviteExpiresAt: string;
  createdAt: string;
  verifiedAt: string | null;
}

export interface InviteContactRequest {
  aliasLabel: string;
}

export interface InviteContactResponse {
  contactId: string;
  aliasLabel: string;
  inviteToken: string;
  invitePath: string;
  inviteExpiresAt: string;
  status: ContactStatus;
}

export interface InvitePreviewResponse {
  ownerAlias: string;
  aliasLabel: string;
  expiresAt: string;
}

export interface AcceptInviteRequest {
  token: string;
  guardianAlias?: string;
}

export interface AcceptInviteResponse {
  contactDidT3n: string;
  vcReceiptId: string;
  ownerAlias: string;
  aliasLabel: string;
  status: ContactStatus;
}
