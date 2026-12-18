import type {
  AcceptInviteRequest,
  AcceptInviteResponse,
  ActiveJourneyResponse,
  AgentPolicyDto,
  BatchCreateSpaceAlertsRequest,
  CamouflagePreset,
  CheckinJourneyRequest,
  CheckinJourneyResponse,
  CreateSpaceAlertRuleRequest,
  CreateSpaceInviteRequest,
  CreateSpaceInviteResponse,
  CreateSpacePostRequest,
  CreateSpaceRequest,
  DispatchGuardianAlertResult,
  EmergencyEventDto,
  EmergencyOverviewResponse,
  EvidenceBlobResponse,
  EvidenceRecordDto,
  ExtendJourneyRequest,
  GoogleAuthRequest,
  GoogleAuthResponse,
  GuardianVaultStateResponse,
  InviteContactRequest,
  InviteContactResponse,
  InvitePreviewResponse,
  JoinSpacePreviewResponse,
  JoinSpaceRequest,
  JoinSpaceResponse,
  LinkGoogleRequest,
  LinkGoogleResponse,
  MyCredentialsResponse,
  PushPublicKeyResponse,
  PushStatusResponse,
  PushTestResponse,
  QuickSpaceAlertsResponse,
  RegisterDidRequest,
  RegisterDidResponse,
  SafeJourneyDto,
  SaveGuardianKvRequest,
  SaveGuardianKvResponse,
  SavePolicyRequest,
  SavePushSubscriptionRequest,
  SealEvidenceRequest,
  SimulateGuardianAlertRequest,
  SpaceAlertRuleDto,
  SpaceDetailResponse,
  SpaceMemberDto,
  SpacePostDto,
  SpaceSummaryDto,
  StartGuardianSandboxResponse,
  StartJourneyRequest,
  T3MetricsResponse,
  TransferSpaceOwnerRequest,
  TriggerEmergencyRequest,
  TriggerSpaceAlertRequest,
  TriggerSpaceAlertResponse,
  TrustedContactDto,
  UnlockRequest,
  UnlockResponse,
  UpdateCamouflageRequest,
  UpdateContactPhoneRequest,
  UpdateSpaceAlertRuleRequest,
  UpdateSpaceMemberRoleRequest,
  UpdateSpaceRequest,
  UpdateWhistleblowCaseRequest,
  UserProfileResponse,
  VerifyCredentialResponse,
  VerifyEvidenceResponse,
  VoteSpacePostRequest,
  WhatsAppDeliveryMode
} from "@cifrate/shared";
import { getSessionToken } from "./session";

const API_BASE = (
  process.env.NEXT_PUBLIC_API_URL?.trim().replace(/^["']|["']$/g, "") ||
  "http://localhost:4000"
).replace(/\/+$/, "");

async function requestJson<T>(
  path: string,
  init: RequestInit = {},
  authenticated = false
): Promise<T> {
  const headers = new Headers(init.headers);
  if (init.body !== undefined && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  if (authenticated) {
    const token = getSessionToken();
    if (!token) {
      throw new Error("Sesión no iniciada");
    }
    headers.set("Authorization", `Bearer ${token}`);
  }

  const res = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers
  });

  const data = (await res.json().catch(() => ({}))) as { error?: string };
  if (!res.ok) {
    throw new Error(data.error || `Error HTTP ${res.status}`);
  }

  return data as T;
}

export const apiClient = {
  registerDid(body: RegisterDidRequest): Promise<RegisterDidResponse> {
    return requestJson<RegisterDidResponse>("/api/auth/register-did", {
      method: "POST",
      body: JSON.stringify(body)
    });
  },

  unlock(body: UnlockRequest): Promise<UnlockResponse> {
    return requestJson<UnlockResponse>("/api/auth/unlock", {
      method: "POST",
      body: JSON.stringify(body)
    });
  },

  getProfile(): Promise<UserProfileResponse> {
    return requestJson<UserProfileResponse>("/api/auth/me", {}, true);
  },

  listCircle(): Promise<{
    contacts: TrustedContactDto[];
    whatsappMode?: WhatsAppDeliveryMode;
  }> {
    return requestJson<{
      contacts: TrustedContactDto[];
      whatsappMode?: WhatsAppDeliveryMode;
    }>("/api/circle", {}, true);
  },

  inviteContact(body: InviteContactRequest): Promise<InviteContactResponse> {
    return requestJson<InviteContactResponse>(
      "/api/circle/invite",
      {
        method: "POST",
        body: JSON.stringify(body)
      },
      true
    );
  },

  updateContactPhone(
    contactId: string,
    body: UpdateContactPhoneRequest
  ): Promise<TrustedContactDto> {
    return requestJson<TrustedContactDto>(
      `/api/circle/${encodeURIComponent(contactId)}/phone`,
      {
        method: "PATCH",
        body: JSON.stringify(body)
      },
      true
    );
  },

  revokeContact(contactId: string): Promise<{ revoked: boolean }> {
    return requestJson<{ revoked: boolean }>(
      `/api/circle/${encodeURIComponent(contactId)}`,
      { method: "DELETE" },
      true
    );
  },

  previewInvite(token: string): Promise<InvitePreviewResponse> {
    return requestJson<InvitePreviewResponse>(
      `/api/circle/invite-preview?token=${encodeURIComponent(token)}`
    );
  },

  acceptInvite(body: AcceptInviteRequest): Promise<AcceptInviteResponse> {
    return requestJson<AcceptInviteResponse>("/api/circle/accept", {
      method: "POST",
      body: JSON.stringify(body)
    });
  },

  getEmergencyOverview(): Promise<EmergencyOverviewResponse> {
    return requestJson<EmergencyOverviewResponse>(
      "/api/emergency/overview",
      {},
      true
    );
  },

  saveEmergencyPolicy(body: SavePolicyRequest): Promise<AgentPolicyDto> {
    return requestJson<AgentPolicyDto>(
      "/api/emergency/policy",
      {
        method: "POST",
        body: JSON.stringify(body)
      },
      true
    );
  },

  triggerEmergency(body: TriggerEmergencyRequest): Promise<EmergencyEventDto> {
    return requestJson<EmergencyEventDto>(
      "/api/emergency/trigger",
      {
        method: "POST",
        body: JSON.stringify(body)
      },
      true
    );
  },

  getActiveJourney(): Promise<ActiveJourneyResponse> {
    return requestJson<ActiveJourneyResponse>("/api/journeys/active", {}, true);
  },

  startJourney(body: StartJourneyRequest): Promise<SafeJourneyDto> {
    return requestJson<SafeJourneyDto>(
      "/api/journeys/start",
      {
        method: "POST",
        body: JSON.stringify(body)
      },
      true
    );
  },

  checkinJourney(
    journeyId: string,
    body: CheckinJourneyRequest
  ): Promise<CheckinJourneyResponse> {
    return requestJson<CheckinJourneyResponse>(
      `/api/journeys/${encodeURIComponent(journeyId)}/checkin`,
      {
        method: "POST",
        body: JSON.stringify(body)
      },
      true
    );
  },

  cancelJourney(journeyId: string): Promise<SafeJourneyDto> {
    return requestJson<SafeJourneyDto>(
      `/api/journeys/${encodeURIComponent(journeyId)}/cancel`,
      {
        method: "POST"
      },
      true
    );
  },

  extendJourney(
    journeyId: string,
    body: ExtendJourneyRequest = { addMinutes: 15 }
  ): Promise<SafeJourneyDto> {
    return requestJson<SafeJourneyDto>(
      `/api/journeys/${encodeURIComponent(journeyId)}/extend`,
      {
        method: "POST",
        body: JSON.stringify(body)
      },
      true
    );
  },

  listEvidence(): Promise<{ evidences: EvidenceRecordDto[] }> {
    return requestJson<{ evidences: EvidenceRecordDto[] }>(
      "/api/evidence",
      {},
      true
    );
  },

  sealEvidence(body: SealEvidenceRequest): Promise<EvidenceRecordDto> {
    return requestJson<EvidenceRecordDto>(
      "/api/evidence/seal",
      {
        method: "POST",
        body: JSON.stringify(body)
      },
      true
    );
  },

  getEvidenceBlob(evidenceId: string): Promise<EvidenceBlobResponse> {
    return requestJson<EvidenceBlobResponse>(
      `/api/evidence/${encodeURIComponent(evidenceId)}/blob`,
      {},
      true
    );
  },

  verifyEvidence(params: {
    hash?: string;
    merkle?: string;
  }): Promise<VerifyEvidenceResponse> {
    const query = new URLSearchParams();
    if (params.hash?.trim()) query.set("hash", params.hash.trim());
    if (params.merkle?.trim()) query.set("merkle", params.merkle.trim());
    return requestJson<VerifyEvidenceResponse>(
      `/api/evidence/verify?${query.toString()}`
    );
  },

  getT3Metrics(): Promise<T3MetricsResponse> {
    return requestJson<T3MetricsResponse>("/api/metrics/t3");
  },

  updateCamouflagePreset(
    body: UpdateCamouflageRequest
  ): Promise<{ camouflagePreset: CamouflagePreset }> {
    return requestJson<{ camouflagePreset: CamouflagePreset }>(
      "/api/auth/camouflage",
      {
        method: "PATCH",
        body: JSON.stringify(body)
      },
      true
    );
  },

  googleAuth(body: GoogleAuthRequest): Promise<GoogleAuthResponse> {
    return requestJson<GoogleAuthResponse>("/api/auth/google", {
      method: "POST",
      body: JSON.stringify(body)
    });
  },

  linkGoogleAccount(body: LinkGoogleRequest): Promise<LinkGoogleResponse> {
    return requestJson<LinkGoogleResponse>(
      "/api/auth/link-google",
      {
        method: "POST",
        body: JSON.stringify(body)
      },
      true
    );
  },

  unlinkGoogleAccount(): Promise<LinkGoogleResponse> {
    return requestJson<LinkGoogleResponse>(
      "/api/auth/link-google",
      {
        method: "DELETE"
      },
      true
    );
  },

  listSpaces(): Promise<{ spaces: SpaceSummaryDto[] }> {
    return requestJson<{ spaces: SpaceSummaryDto[] }>("/api/spaces", {}, true);
  },

  createSpace(body: CreateSpaceRequest): Promise<SpaceSummaryDto> {
    return requestJson<SpaceSummaryDto>(
      "/api/spaces",
      {
        method: "POST",
        body: JSON.stringify(body)
      },
      true
    );
  },

  getSpaceDetail(spaceId: string): Promise<SpaceDetailResponse> {
    return requestJson<SpaceDetailResponse>(
      `/api/spaces/${encodeURIComponent(spaceId)}`,
      {},
      true
    );
  },

  createSpaceInvite(
    spaceId: string,
    body: CreateSpaceInviteRequest = {}
  ): Promise<CreateSpaceInviteResponse> {
    return requestJson<CreateSpaceInviteResponse>(
      `/api/spaces/${encodeURIComponent(spaceId)}/invites`,
      {
        method: "POST",
        body: JSON.stringify(body)
      },
      true
    );
  },

  previewSpaceJoin(code: string): Promise<JoinSpacePreviewResponse> {
    return requestJson<JoinSpacePreviewResponse>(
      `/api/spaces/join-preview?code=${encodeURIComponent(code)}`
    );
  },

  joinSpace(body: JoinSpaceRequest): Promise<JoinSpaceResponse> {
    const token = getSessionToken();
    return requestJson<JoinSpaceResponse>("/api/spaces/join", {
      method: "POST",
      headers: token ? { Authorization: `Bearer ${token}` } : undefined,
      body: JSON.stringify(body)
    });
  },

  createSpacePost(
    spaceId: string,
    body: CreateSpacePostRequest
  ): Promise<SpacePostDto> {
    return requestJson<SpacePostDto>(
      `/api/spaces/${encodeURIComponent(spaceId)}/posts`,
      {
        method: "POST",
        body: JSON.stringify(body)
      },
      true
    );
  },

  voteSpacePost(
    spaceId: string,
    postId: string,
    body: VoteSpacePostRequest
  ): Promise<SpacePostDto> {
    return requestJson<SpacePostDto>(
      `/api/spaces/${encodeURIComponent(spaceId)}/posts/${encodeURIComponent(postId)}/vote`,
      {
        method: "POST",
        body: JSON.stringify(body)
      },
      true
    );
  },

  updateSpaceMemberRole(
    spaceId: string,
    memberId: string,
    body: UpdateSpaceMemberRoleRequest
  ): Promise<SpaceMemberDto> {
    return requestJson<SpaceMemberDto>(
      `/api/spaces/${encodeURIComponent(spaceId)}/members/${encodeURIComponent(memberId)}/role`,
      {
        method: "PATCH",
        body: JSON.stringify(body)
      },
      true
    );
  },

  revokeSpaceMember(
    spaceId: string,
    memberId: string
  ): Promise<{ revoked: boolean }> {
    return requestJson<{ revoked: boolean }>(
      `/api/spaces/${encodeURIComponent(spaceId)}/members/${encodeURIComponent(memberId)}`,
      { method: "DELETE" },
      true
    );
  },

  getMyCredentials(): Promise<MyCredentialsResponse> {
    return requestJson<MyCredentialsResponse>(
      "/api/spaces/my-credentials",
      {},
      true
    );
  },

  verifyCredential(params: {
    vc?: string;
    spaceDid?: string;
  }): Promise<VerifyCredentialResponse> {
    const query = new URLSearchParams();
    if (params.vc?.trim()) query.set("vc", params.vc.trim());
    if (params.spaceDid?.trim()) query.set("spaceDid", params.spaceDid.trim());
    return requestJson<VerifyCredentialResponse>(
      `/api/spaces/verify-credential?${query.toString()}`
    );
  },

  getPushPublicKey(): Promise<PushPublicKeyResponse> {
    return requestJson<PushPublicKeyResponse>("/api/push/public-key");
  },

  getPushStatus(): Promise<PushStatusResponse> {
    return requestJson<PushStatusResponse>("/api/push/status", {}, true);
  },

  subscribePush(body: SavePushSubscriptionRequest): Promise<PushStatusResponse> {
    return requestJson<PushStatusResponse>(
      "/api/push/subscribe",
      {
        method: "POST",
        body: JSON.stringify(body)
      },
      true
    );
  },

  unsubscribePush(endpoint?: string): Promise<PushStatusResponse> {
    return requestJson<PushStatusResponse>(
      "/api/push/subscribe",
      {
        method: "DELETE",
        body: JSON.stringify(endpoint ? { endpoint } : {})
      },
      true
    );
  },

  sendTestPush(): Promise<PushTestResponse> {
    return requestJson<PushTestResponse>(
      "/api/push/test",
      { method: "POST" },
      true
    );
  },

  updateSpace(
    spaceId: string,
    body: UpdateSpaceRequest
  ): Promise<SpaceSummaryDto> {
    return requestJson<SpaceSummaryDto>(
      `/api/spaces/${encodeURIComponent(spaceId)}`,
      {
        method: "PATCH",
        body: JSON.stringify(body)
      },
      true
    );
  },

  deleteSpace(spaceId: string): Promise<{ deleted: boolean; spaceId: string }> {
    return requestJson<{ deleted: boolean; spaceId: string }>(
      `/api/spaces/${encodeURIComponent(spaceId)}`,
      { method: "DELETE" },
      true
    );
  },

  transferSpaceOwner(
    spaceId: string,
    body: TransferSpaceOwnerRequest
  ): Promise<{ transferred: boolean; newOwnerUserId: string }> {
    return requestJson<{ transferred: boolean; newOwnerUserId: string }>(
      `/api/spaces/${encodeURIComponent(spaceId)}/transfer-owner`,
      {
        method: "POST",
        body: JSON.stringify(body)
      },
      true
    );
  },

  revokeSpaceInvite(
    spaceId: string,
    inviteId: string
  ): Promise<{ revoked: boolean; inviteId: string }> {
    return requestJson<{ revoked: boolean; inviteId: string }>(
      `/api/spaces/${encodeURIComponent(spaceId)}/invites/${encodeURIComponent(inviteId)}`,
      { method: "DELETE" },
      true
    );
  },

  updateWhistleblowCase(
    spaceId: string,
    postId: string,
    body: UpdateWhistleblowCaseRequest
  ): Promise<SpacePostDto> {
    return requestJson<SpacePostDto>(
      `/api/spaces/${encodeURIComponent(spaceId)}/posts/${encodeURIComponent(postId)}/case`,
      {
        method: "PATCH",
        body: JSON.stringify(body)
      },
      true
    );
  },

  listQuickSpaceAlerts(): Promise<QuickSpaceAlertsResponse> {
    return requestJson<QuickSpaceAlertsResponse>(
      "/api/spaces/quick-alerts",
      {},
      true
    );
  },

  createSpaceAlerts(
    spaceId: string,
    body: CreateSpaceAlertRuleRequest | BatchCreateSpaceAlertsRequest
  ): Promise<{ alertRules: SpaceAlertRuleDto[] }> {
    return requestJson<{ alertRules: SpaceAlertRuleDto[] }>(
      `/api/spaces/${encodeURIComponent(spaceId)}/alerts`,
      {
        method: "POST",
        body: JSON.stringify(body)
      },
      true
    );
  },

  updateSpaceAlert(
    spaceId: string,
    alertId: string,
    body: UpdateSpaceAlertRuleRequest
  ): Promise<SpaceAlertRuleDto> {
    return requestJson<SpaceAlertRuleDto>(
      `/api/spaces/${encodeURIComponent(spaceId)}/alerts/${encodeURIComponent(alertId)}`,
      {
        method: "PATCH",
        body: JSON.stringify(body)
      },
      true
    );
  },

  deleteSpaceAlert(
    spaceId: string,
    alertId: string
  ): Promise<{ deleted: boolean }> {
    return requestJson<{ deleted: boolean }>(
      `/api/spaces/${encodeURIComponent(spaceId)}/alerts/${encodeURIComponent(alertId)}`,
      { method: "DELETE" },
      true
    );
  },

  triggerSpaceAlert(
    spaceId: string,
    alertId: string,
    body: TriggerSpaceAlertRequest
  ): Promise<TriggerSpaceAlertResponse> {
    return requestJson<TriggerSpaceAlertResponse>(
      `/api/spaces/${encodeURIComponent(spaceId)}/alerts/${encodeURIComponent(alertId)}/trigger`,
      {
        method: "POST",
        body: JSON.stringify(body)
      },
      true
    );
  },

  getGuardianVault(): Promise<GuardianVaultStateResponse> {
    return requestJson<GuardianVaultStateResponse>(
      "/api/guardian/vault",
      {},
      true
    );
  },

  saveGuardianKv(
    body: SaveGuardianKvRequest
  ): Promise<SaveGuardianKvResponse> {
    return requestJson<SaveGuardianKvResponse>(
      "/api/guardian/kv",
      {
        method: "PUT",
        body: JSON.stringify(body)
      },
      true
    );
  },

  simulateGuardianAlert(
    body: SimulateGuardianAlertRequest
  ): Promise<DispatchGuardianAlertResult> {
    return requestJson<DispatchGuardianAlertResult>(
      "/api/guardian/simulate",
      {
        method: "POST",
        body: JSON.stringify(body)
      },
      true
    );
  },

  startGuardianSandbox(): Promise<StartGuardianSandboxResponse> {
    return requestJson<StartGuardianSandboxResponse>("/api/guardian/sandbox", {
      method: "POST"
    });
  }
};
