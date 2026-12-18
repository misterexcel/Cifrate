import type {
  ExecutionMode,
  T3GatewayStatus,
  T3LiveLedgerSummary
} from "@cifrate/shared";

export interface CreatedIdentityResult {
  didT3n: string;
  tenantIdHex: string;
  creditsConsumed: number;
}

export interface IssueGuardianCredentialInput {
  ownerDidT3n: string;
  contactDidT3n: string;
  aliasLabel: string;
}

export interface IssueGuardianCredentialResult {
  vcReceiptId: string;
  creditsConsumed: number;
}

export interface DelegateEmergencyPolicyInput {
  userDidT3n: string;
  allowedActions: string[];
  mode: ExecutionMode;
}

export interface DelegateEmergencyPolicyResult {
  t3MapKey: string;
  delegationTxHash: string;
  creditsConsumed: number;
}

export interface InvokeAgentCommandInput {
  userDidT3n: string;
  action: string;
  mode: ExecutionMode;
  isDuress: boolean;
  triggerSource: string;
}

export interface InvokeAgentCommandResult {
  t3InvokeId: string;
  merkleRoot: string;
  creditsConsumed: number;
}

export interface SealEvidenceHashInput {
  userDidT3n: string;
  ciphertextHashSha256: string;
  mode: ExecutionMode;
}

export interface SealEvidenceHashResult {
  t3MapKey: string;
  merkleRoot: string;
  t3Timestamp: string;
  creditsConsumed: number;
}

export interface T3KvEntryResult {
  key: string;
  value: string | null;
}

export interface IT3Gateway {
  init(): Promise<void>;
  getStatus(): T3GatewayStatus;
  getLiveLedgerSummary(): Promise<T3LiveLedgerSummary | null>;
  createIdentity(alias: string): Promise<CreatedIdentityResult>;
  issueGuardianCredential(
    input: IssueGuardianCredentialInput
  ): Promise<IssueGuardianCredentialResult>;
  delegateEmergencyPolicy(
    input: DelegateEmergencyPolicyInput
  ): Promise<DelegateEmergencyPolicyResult>;
  invokeAgentCommand(
    input: InvokeAgentCommandInput
  ): Promise<InvokeAgentCommandResult>;
  sealEvidenceHash(
    input: SealEvidenceHashInput
  ): Promise<SealEvidenceHashResult>;
  kvGet(didT3n: string, key: string): Promise<string | null>;
  kvSet(didT3n: string, key: string, serializedValue: string): Promise<void>;
}
