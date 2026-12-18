import { randomBytes } from "node:crypto";
import type { T3GatewayStatus, T3LiveLedgerSummary } from "@cifrate/shared";
import { sha256Hex } from "../lib/crypto.js";
import type {
  CreatedIdentityResult,
  DelegateEmergencyPolicyInput,
  DelegateEmergencyPolicyResult,
  IT3Gateway,
  InvokeAgentCommandInput,
  InvokeAgentCommandResult,
  IssueGuardianCredentialInput,
  IssueGuardianCredentialResult,
  SealEvidenceHashInput,
  SealEvidenceHashResult
} from "./t3-gateway.interface.js";

export class T3MockGateway implements IT3Gateway {
  private ready = false;
  private readonly envName: string;
  private readonly kvStore = new Map<string, string>();

  constructor(envName: string) {
    this.envName = envName;
  }

  async init(): Promise<void> {
    this.ready = true;
  }

  getStatus(): T3GatewayStatus {
    return {
      mode: "mock",
      env: this.envName,
      wasmLoaded: true,
      trustAnchorVerified: true,
      ready: this.ready,
      tenantDid: "did:t3n:0000000000000000000000000000000000cifrate"
    };
  }

  async getLiveLedgerSummary(): Promise<T3LiveLedgerSummary | null> {
    return null;
  }

  async createIdentity(alias: string): Promise<CreatedIdentityResult> {
    const tenantIdHex = sha256Hex(`${alias}:${Date.now()}:${randomBytes(8).toString("hex")}`).slice(
      0,
      40
    );
    return {
      didT3n: `did:t3n:${tenantIdHex}`,
      tenantIdHex,
      creditsConsumed: 1.0
    };
  }

  async issueGuardianCredential(
    input: IssueGuardianCredentialInput
  ): Promise<IssueGuardianCredentialResult> {
    const digest = sha256Hex(
      `${input.ownerDidT3n}:${input.contactDidT3n}:${input.aliasLabel}:${Date.now()}`
    ).slice(0, 24);
    return {
      vcReceiptId: `vc_mock_${digest}`,
      creditsConsumed: 1.5
    };
  }

  async delegateEmergencyPolicy(
    input: DelegateEmergencyPolicyInput
  ): Promise<DelegateEmergencyPolicyResult> {
    const tid = input.userDidT3n.replace("did:t3n:", "").slice(0, 40);
    const txDigest = sha256Hex(`${input.userDidT3n}:${input.allowedActions.join(",")}:${Date.now()}`);
    return {
      t3MapKey: `z:${tid}:policy:v1`,
      delegationTxHash: `0x${txDigest}`,
      creditsConsumed: 1.2
    };
  }

  async invokeAgentCommand(
    input: InvokeAgentCommandInput
  ): Promise<InvokeAgentCommandResult> {
    const seed = `${input.userDidT3n}:${input.action}:${input.mode}:${input.isDuress}:${Date.now()}`;
    return {
      t3InvokeId: `inv_mock_${sha256Hex(seed).slice(0, 20)}`,
      merkleRoot: `0x${sha256Hex(`merkle:${seed}`)}`,
      creditsConsumed: 2.0
    };
  }

  async sealEvidenceHash(
    input: SealEvidenceHashInput
  ): Promise<SealEvidenceHashResult> {
    const tid = input.userDidT3n.replace("did:t3n:", "").slice(0, 40);
    const stamp = new Date().toISOString();
    return {
      t3MapKey: `z:${tid}:evidence:${input.ciphertextHashSha256.slice(0, 16)}`,
      merkleRoot: `0x${sha256Hex(`${input.ciphertextHashSha256}:${stamp}`)}`,
      t3Timestamp: stamp,
      creditsConsumed: 2.5
    };
  }

  async kvGet(didT3n: string, key: string): Promise<string | null> {
    const scopedKey = `${didT3n.trim()}::${key.trim()}`;
    return this.kvStore.get(scopedKey) ?? null;
  }

  async kvSet(
    didT3n: string,
    key: string,
    serializedValue: string
  ): Promise<void> {
    const scopedKey = `${didT3n.trim()}::${key.trim()}`;
    this.kvStore.set(scopedKey, serializedValue);
  }
}
