import type { GuardianMetricsSnapshot } from "./t3n-kv.js";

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

export type CamouflagePreset = "NONE" | "CLIMA_SANTIAGO" | "CALCULADORA";

export type WhatsAppDeliveryMode = "cloud" | "fallback";

export interface WhatsAppDispatchSummary {
  mode: WhatsAppDeliveryMode;
  attemptedCount: number;
  deliveredCount: number;
  failedCount: number;
  receiptIds: string[];
}

export interface UpdateCamouflageRequest {
  camouflagePreset: CamouflagePreset;
}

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
  linkedEmailMasked?: string | null;
  hasGoogleLinked?: boolean;
  createdAt: string;
}

export interface GoogleAuthRequest {
  idToken: string;
  aliasPublic?: string;
  normalPin?: string;
  duressPin?: string;
}

export type GoogleAuthResponse =
  | {
      status: "authenticated";
      userId: string;
      didT3n: string;
      aliasPublic: string;
      linkedEmailMasked: string;
      sessionToken: string;
    }
  | {
      status: "needs_pins";
      suggestedAlias: string;
      emailMasked: string;
    };

export interface LinkGoogleRequest {
  idToken: string;
}

export interface LinkGoogleResponse {
  linkedEmailMasked: string | null;
  hasGoogleLinked: boolean;
}

export interface TrustedContactDto {
  id: string;
  aliasLabel: string;
  contactDidT3n: string | null;
  vcReceiptId: string | null;
  status: ContactStatus;
  hasWhatsapp: boolean;
  phoneMasked: string | null;
  inviteExpiresAt: string;
  createdAt: string;
  verifiedAt: string | null;
}

export interface InviteContactRequest {
  aliasLabel: string;
  guardianPhone?: string;
}

export interface InviteContactResponse {
  contactId: string;
  aliasLabel: string;
  phoneMasked: string | null;
  inviteToken: string;
  invitePath: string;
  inviteExpiresAt: string;
  status: ContactStatus;
}

export interface UpdateContactPhoneRequest {
  guardianPhone: string | null;
}

export interface InvitePreviewResponse {
  ownerAlias: string;
  aliasLabel: string;
  expiresAt: string;
}

export interface AcceptInviteRequest {
  token: string;
  guardianAlias?: string;
  guardianPhone?: string;
}

export interface AcceptInviteResponse {
  contactDidT3n: string;
  vcReceiptId: string;
  ownerAlias: string;
  aliasLabel: string;
  phoneMasked: string | null;
  status: ContactStatus;
}

export interface AgentPolicyDto {
  id: string;
  t3MapKey: string;
  delegationTxHash: string | null;
  allowedActions: string[];
  defaultMode: ExecutionMode;
  isActive: boolean;
  createdAt: string;
}

export interface SavePolicyRequest {
  allowedActions: string[];
  defaultMode: ExecutionMode;
}

export interface TriggerEmergencyRequest {
  mode: ExecutionMode;
  action?: string;
}

export interface EmergencyEventDto {
  id: string;
  mode: ExecutionMode;
  triggerSource: string;
  status: EmergencyStatus;
  t3InvokeId: string | null;
  merkleRoot: string | null;
  notifiedGuardiansCount?: number;
  whatsappDispatch?: WhatsAppDispatchSummary | null;
  createdAt: string;
}

export interface EmergencyOverviewResponse {
  activePolicy: AgentPolicyDto | null;
  recentEvents: EmergencyEventDto[];
  verifiedGuardiansCount: number;
  whatsappMode?: WhatsAppDeliveryMode;
}

export interface StartJourneyRequest {
  durationMinutes: 15 | 30 | 60;
  mode: ExecutionMode;
  spaceId?: string;
}

export interface ExtendJourneyRequest {
  addMinutes?: 15 | 30;
}

export interface CheckinJourneyRequest {
  pin: string;
}

export interface SafeJourneyDto {
  id: string;
  spaceId?: string | null;
  spaceName?: string | null;
  spaceType?: SpaceType | null;
  durationMinutes: number;
  mode: ExecutionMode;
  status: JourneyStatus;
  startedAt: string;
  expiresAt: string;
  closedAt: string | null;
  t3ReceiptId: string | null;
}

export interface ActiveJourneyResponse {
  activeJourney: SafeJourneyDto | null;
  recentJourneys: SafeJourneyDto[];
}

export interface CheckinJourneyResponse {
  status: JourneyStatus;
  message: string;
}

export interface SealEvidenceRequest {
  evidenceType: EvidenceType;
  mode: ExecutionMode;
  ciphertextBase64: string;
  ivBase64: string;
  ciphertextHashSha256: string;
}

export interface EvidenceRecordDto {
  id: string;
  evidenceType: EvidenceType;
  mode: ExecutionMode;
  ciphertextHashSha256: string;
  cipherAlgorithm: string;
  t3MapKey: string;
  merkleRoot: string | null;
  t3Timestamp: string | null;
  hasStoredBlob?: boolean;
  ivBase64?: string | null;
  byteLength?: number | null;
  createdAt: string;
}

export interface EvidenceBlobResponse {
  id: string;
  evidenceType: EvidenceType;
  ciphertextBase64: string;
  ivBase64: string | null;
  ciphertextHashSha256: string;
  cipherAlgorithm: string;
  byteLength: number;
}

export interface VerifyEvidenceResponse {
  verified: boolean;
  evidenceId?: string;
  evidenceType?: EvidenceType;
  mode?: ExecutionMode;
  cipherAlgorithm?: string;
  ciphertextHashSha256?: string;
  merkleRoot?: string | null;
  t3MapKey?: string;
  t3Timestamp?: string | null;
  createdAt?: string;
  ownerDidPrefix?: string;
}

export interface T3LiveLedgerSummary {
  availableTokens: string;
  reservedTokens: string;
  chargeTxCount: number;
  totalChargedTokens: string;
  creditExhausted: boolean;
}

export interface T3MetricsResponse {
  usersCount: number;
  verifiedGuardiansCount: number;
  spacesCount?: number;
  spaceDidsCount?: number;
  verifiedSpaceMembersCount?: number;
  uniqueDidsTotal: number;
  sealedEvidencesCount: number;
  policiesDelegatedCount: number;
  invocationsCount: number;
  totalTelemetryOps: number;
  totalCreditsConsumed: number;
  t3Runtime: T3GatewayStatus;
  t3LiveLedger?: T3LiveLedgerSummary | null;
  guardianMetrics?: GuardianMetricsSnapshot;
  generatedAt: string;
}

export type SpaceType =
  | "PROTECTION"
  | "FAMILY"
  | "NEIGHBORS"
  | "CLUB_DAO"
  | "ENTERPRISE";

export type SpaceMemberRole = "OWNER" | "ADMIN" | "MEMBER";

export type SpacePostType =
  | "ANNOUNCEMENT"
  | "CHECKIN"
  | "COMMUNITY_ALERT"
  | "MINUTES"
  | "POLL"
  | "WHISTLEBLOW";

export type WhistleblowCaseStatus = "RECEIVED" | "IN_REVIEW" | "RESOLVED";

export type AlertSeverity = "INFO" | "URGENT" | "CRITICAL";

export type AlertChannel = "PUSH" | "WHATSAPP_AND_PUSH";

export type AlertAudience = "ALL_MEMBERS" | "ADMINS_ONLY";

export interface SpaceAlertRuleDto {
  id: string;
  spaceId: string;
  spaceName?: string;
  spaceType?: SpaceType;
  key: string;
  title: string;
  description: string | null;
  severity: AlertSeverity;
  channel: AlertChannel;
  audience: AlertAudience;
  requiresHold: boolean;
  enabled: boolean;
  isPreset: boolean;
  createdAt: string;
}

export interface CreateSpaceAlertRuleRequest {
  key?: string;
  title: string;
  description?: string;
  severity?: AlertSeverity;
  channel?: AlertChannel;
  audience?: AlertAudience;
  requiresHold?: boolean;
  enabled?: boolean;
  isPreset?: boolean;
}

export interface BatchCreateSpaceAlertsRequest {
  alerts: CreateSpaceAlertRuleRequest[];
}

export interface UpdateSpaceAlertRuleRequest {
  title?: string;
  description?: string | null;
  severity?: AlertSeverity;
  channel?: AlertChannel;
  audience?: AlertAudience;
  requiresHold?: boolean;
  enabled?: boolean;
}

export interface TriggerSpaceAlertRequest {
  mode: ExecutionMode;
  note?: string;
  evidenceRecordId?: string;
}

export interface TriggerSpaceAlertResponse {
  alertId: string;
  spaceId: string;
  spaceName: string;
  mode: ExecutionMode;
  t3InvokeId: string | null;
  merkleRoot: string | null;
  notifiedCount: number;
  whatsappDispatch?: WhatsAppDispatchSummary | null;
  postId?: string | null;
  createdAt: string;
}

export interface QuickSpaceAlertsResponse {
  alerts: SpaceAlertRuleDto[];
}

export interface SpaceSummaryDto {
  id: string;
  spaceDidT3n: string | null;
  name: string;
  description: string | null;
  type: SpaceType;
  maxMembers: number;
  vcRoleLabel: string;
  myRole: SpaceMemberRole;
  membersCount: number;
  activeAlertsCount?: number;
  createdAt: string;
}

export interface SpaceMemberDto {
  id: string;
  userId: string | null;
  memberDidT3n: string;
  aliasLabel: string;
  role: SpaceMemberRole;
  vcRoleLabel: string;
  vcReceiptId: string | null;
  status: ContactStatus;
  joinedAt: string;
}

export interface SpaceInviteDto {
  id: string;
  maxUses: number;
  usesCount: number;
  expiresAt: string;
  isReusable: boolean;
  createdAt: string;
}

export interface SpacePostDto {
  id: string;
  spaceId: string;
  authorAlias: string;
  authorDidPrefix: string;
  type: SpacePostType;
  title: string;
  body: string;
  pollOptions?: string[];
  pollVotes?: Record<string, number>;
  myVote?: string | null;
  isAnonymous?: boolean;
  isConfidential?: boolean;
  caseStatus?: WhistleblowCaseStatus | null;
  resolutionNote?: string | null;
  caseUpdatedAt?: string | null;
  evidenceRecordId?: string | null;
  evidenceSha256?: string | null;
  evidenceMerkleRoot?: string | null;
  t3ReceiptId: string | null;
  merkleRoot: string | null;
  createdAt: string;
}

export interface SpaceDetailResponse {
  space: SpaceSummaryDto;
  members: SpaceMemberDto[];
  invites: SpaceInviteDto[];
  posts: SpacePostDto[];
  alertRules: SpaceAlertRuleDto[];
}

export interface CreateSpaceRequest {
  name: string;
  description?: string;
  type: SpaceType;
}

export interface CreateSpaceInviteRequest {
  maxUses?: number;
  expiresInHours?: number;
}

export interface CreateSpaceInviteResponse {
  inviteId: string;
  inviteCode: string;
  invitePath: string;
  maxUses: number;
  expiresAt: string;
  isReusable: boolean;
}

export interface JoinSpacePreviewResponse {
  spaceId: string;
  spaceDidT3n: string | null;
  spaceName: string;
  description: string | null;
  spaceType: SpaceType;
  ownerAlias: string;
  vcRoleLabel: string;
  remainingUses: number;
  expiresAt: string;
}

export interface JoinSpaceRequest {
  code: string;
  memberAlias?: string;
  createAccount?: boolean;
  normalPin?: string;
  duressPin?: string;
}

export interface JoinSpaceResponse {
  spaceId: string;
  spaceDidT3n: string | null;
  spaceName: string;
  spaceType: SpaceType;
  memberDidT3n: string;
  vcRoleLabel: string;
  vcReceiptId: string;
  aliasLabel: string;
  usedExistingDid: boolean;
  accountCreated?: boolean;
  sessionToken?: string | null;
}

export interface CreateSpacePostRequest {
  type: SpacePostType;
  title: string;
  body: string;
  pollOptions?: string[];
  sealInTee?: boolean;
  isAnonymous?: boolean;
  evidenceRecordId?: string;
}

export interface VoteSpacePostRequest {
  option: string;
}

export interface UpdateSpaceMemberRoleRequest {
  role: "ADMIN" | "MEMBER";
}

export interface VerifiableCredentialDto {
  id: string;
  vcReceiptId: string | null;
  vcRoleLabel: string;
  role: SpaceMemberRole;
  status: ContactStatus;
  holderDidT3n: string;
  holderAlias: string;
  issuerSpaceId: string;
  issuerSpaceName: string;
  issuerSpaceType: SpaceType;
  issuerSpaceDidT3n: string | null;
  issuedAt: string;
}

export interface MyCredentialsResponse {
  holderDidT3n: string;
  holderAlias: string;
  credentials: VerifiableCredentialDto[];
}

export interface VerifyCredentialResponse {
  verified: boolean;
  status?: ContactStatus;
  vcReceiptId?: string;
  vcRoleLabel?: string;
  role?: SpaceMemberRole;
  holderDidPrefix?: string;
  issuerSpaceName?: string;
  issuerSpaceType?: SpaceType;
  issuerSpaceDidT3n?: string | null;
  issuedAt?: string;
  spaceResolved?: boolean;
  activeMembersCount?: number;
}

export interface PushPublicKeyResponse {
  enabled: boolean;
  publicKey: string | null;
}

export interface SavePushSubscriptionRequest {
  endpoint: string;
  keys: {
    p256dh: string;
    auth: string;
  };
  userAgent?: string;
}

export interface PushStatusResponse {
  enabled: boolean;
  subscribedCount: number;
}

export interface PushTestResponse {
  sent: number;
  failed: number;
  mode: "live" | "unconfigured";
}

export interface UpdateSpaceRequest {
  name?: string;
  description?: string | null;
  maxMembers?: number;
}

export interface TransferSpaceOwnerRequest {
  targetMemberId: string;
}

export interface UpdateWhistleblowCaseRequest {
  caseStatus: WhistleblowCaseStatus;
  resolutionNote?: string;
}
