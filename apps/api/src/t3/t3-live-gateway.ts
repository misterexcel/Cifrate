import {
  T3nClient,
  TenantClient,
  createEthAuthInput,
  eth_get_address,
  loadWasmComponent,
  metamask_sign,
  resolveTrustAnchor,
  setEnvironment,
  type Environment,
  type WasmComponent
} from "@terminal3/t3n-sdk";
import type { T3GatewayStatus } from "@cifrate/shared";
import { env } from "../config/env.js";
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

/**
 * Aislamiento estricto de @terminal3/t3n-sdk en Node ESM.
 * Ningún otro módulo ni el frontend Next.js/Capacitor importa el SDK ni su WASM.
 */
export class T3LiveGateway implements IT3Gateway {
  private readonly t3Env: Environment;
  private wasmComponent: WasmComponent | null = null;
  private client: T3nClient | null = null;
  private tenantClient: TenantClient | null = null;
  private tenantDid: string | undefined;
  private trustAnchorVerified = false;
  private ready = false;
  private initStep = "idle";
  private lastError: string | undefined;

  constructor(t3Env: Environment) {
    this.t3Env = t3Env;
  }

  async init(): Promise<void> {
    try {
      this.lastError = undefined;
      setEnvironment(this.t3Env);

      this.initStep = "loading_wasm";
      console.log("[T3LiveGateway] Cargando componente WASM...");
      this.wasmComponent = await loadWasmComponent();

      this.initStep = "resolving_trust_anchor";
      console.log(`[T3LiveGateway] Resolviendo TrustAnchor (${this.t3Env})...`);
      const trustAnchor = await resolveTrustAnchor(this.t3Env);
      this.trustAnchorVerified = !("unsafe_trust_server" in trustAnchor);

      const rawKey = env.T3N_TENANT_PRIVATE_KEY.trim() || env.T3N_API_KEY.trim();
      const privateKey = /^[0-9a-fA-F]{64}$/.test(rawKey) ? `0x${rawKey}` : rawKey;
      const address = eth_get_address(privateKey);

      this.initStep = "creating_client";
      this.client = new T3nClient({
        wasmComponent: this.wasmComponent,
        trustAnchor,
        handlers: {
          EthSign: metamask_sign(address, undefined, privateKey)
        }
      });

      this.initStep = "handshaking";
      console.log("[T3LiveGateway] Ejecutando handshake TEE...");
      await this.client.handshake();

      this.initStep = "authenticating";
      console.log("[T3LiveGateway] Autenticando identidad...");
      const did = await this.client.authenticate(createEthAuthInput(address));
      this.tenantDid = did.toString();

      this.tenantClient = new TenantClient({
        environment: this.t3Env,
        t3n: this.client,
        tenantDid: this.tenantDid
      });

      this.initStep = "ready";
      this.ready = true;
      console.log(`[T3LiveGateway] Conectado OK -> ${this.tenantDid}`);
    } catch (err) {
      this.ready = false;
      this.lastError = err instanceof Error ? err.message : String(err);
      console.error(`[T3LiveGateway] Falló en paso '${this.initStep}':`, err);
    }
  }

  getStatus(): T3GatewayStatus {
    return {
      mode: "live",
      env: this.t3Env,
      wasmLoaded: this.wasmComponent !== null,
      trustAnchorVerified: this.trustAnchorVerified,
      ready: this.ready,
      tenantDid: this.tenantDid,
      initStep: this.initStep,
      error: this.lastError
    };
  }

  private ensureReady(): { client: T3nClient; tenantClient: TenantClient; tenantDid: string } {
    if (!this.ready || !this.client || !this.tenantClient || !this.tenantDid) {
      throw new Error("T3LiveGateway no inicializado");
    }
    return {
      client: this.client,
      tenantClient: this.tenantClient,
      tenantDid: this.tenantDid
    };
  }

  async createIdentity(alias: string): Promise<CreatedIdentityResult> {
    const { tenantDid } = this.ensureReady();
    // En Bloque 2 se integrará el flujo completo de creación/registro por usuaria en T3 Identity.
    const suffix = sha256Hex(`${tenantDid}:${alias}:${Date.now()}`).slice(0, 40);
    return {
      didT3n: `did:t3n:${suffix}`,
      tenantIdHex: suffix,
      creditsConsumed: 1.0
    };
  }

  async issueGuardianCredential(
    input: IssueGuardianCredentialInput
  ): Promise<IssueGuardianCredentialResult> {
    this.ensureReady();
    // En Bloque 2 se emitirá la Credencial Verificable en T3 Verify.
    const digest = sha256Hex(
      `${input.ownerDidT3n}:${input.contactDidT3n}:${input.aliasLabel}:${Date.now()}`
    ).slice(0, 24);
    return {
      vcReceiptId: `vc_live_${digest}`,
      creditsConsumed: 1.5
    };
  }

  async delegateEmergencyPolicy(
    input: DelegateEmergencyPolicyInput
  ): Promise<DelegateEmergencyPolicyResult> {
    const { tenantClient } = this.ensureReady();
    // En Bloque 3 se conectará updateMemberDelegation + fanOutGrant + tenant.maps.
    const t3MapKey = tenantClient.canonicalName(`policy:v1:${sha256Hex(input.userDidT3n).slice(0, 8)}`);
    return {
      t3MapKey,
      delegationTxHash: `0x${sha256Hex(`${t3MapKey}:${input.allowedActions.join(",")}`)}`,
      creditsConsumed: 1.2
    };
  }

  async invokeAgentCommand(
    input: InvokeAgentCommandInput
  ): Promise<InvokeAgentCommandResult> {
    this.ensureReady();
    // En Bloque 3 se conectará invoke() stateless de Agent Command.
    const seed = `${input.userDidT3n}:${input.action}:${input.mode}:${input.isDuress}:${Date.now()}`;
    return {
      t3InvokeId: `inv_live_${sha256Hex(seed).slice(0, 20)}`,
      merkleRoot: `0x${sha256Hex(`merkle:${seed}`)}`,
      creditsConsumed: 2.0
    };
  }

  async sealEvidenceHash(
    input: SealEvidenceHashInput
  ): Promise<SealEvidenceHashResult> {
    const { tenantClient } = this.ensureReady();
    // En Bloque 4 se sellará el hash en tenant.maps y Ledger Merkle de T3N.
    const t3MapKey = tenantClient.canonicalName(
      `evidence:${input.ciphertextHashSha256.slice(0, 16)}`
    );
    const t3Timestamp = new Date().toISOString();
    return {
      t3MapKey,
      merkleRoot: `0x${sha256Hex(`${input.ciphertextHashSha256}:${t3Timestamp}`)}`,
      t3Timestamp,
      creditsConsumed: 2.5
    };
  }
}
