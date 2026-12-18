import { randomBytes } from "node:crypto";
import {
  T3nClient,
  TenantClient,
  createEthAuthInput,
  discoverWhoami,
  eth_get_address,
  fanOutGrant,
  formatTokens,
  getNodeUrl,
  invoke,
  loadWasmComponent,
  metamask_sign,
  resolveTrustAnchor,
  setEnvironment,
  type BoundGrant,
  type Environment,
  type WasmComponent
} from "@terminal3/t3n-sdk";
import type { T3GatewayStatus, T3LiveLedgerSummary } from "@cifrate/shared";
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

const CONTRACT_TAIL = "cifrate-safety";
const CONTRACT_VERSION = "0.1.0";

function normalizeEthKey(raw: string): string {
  const trimmed = raw.trim();
  return /^[0-9a-fA-F]{64}$/.test(trimmed) ? `0x${trimmed}` : trimmed;
}

interface EnclaveReceipt {
  enclave_verified?: boolean;
  map_key?: string;
  receipt_id?: string;
  merkle_root?: string;
}

/**
 * Aislamiento estricto de @terminal3/t3n-sdk en Node ESM.
 * Ningún otro módulo ni el frontend Next.js/Capacitor importa el SDK ni su WASM.
 */
export class T3LiveGateway implements IT3Gateway {
  private readonly t3Env: Environment;
  private wasmComponent: WasmComponent | null = null;
  private trustAnchor: Awaited<ReturnType<typeof resolveTrustAnchor>> | null = null;
  private client: T3nClient | null = null;
  private tenantClient: TenantClient | null = null;
  private agentClient: T3nClient | null = null;
  private agentStatelessKey: string | undefined;
  private agentDid: string | undefined;
  private tenantDid: string | undefined;
  private contractName: string | undefined;
  private trustAnchorVerified = false;
  private guardiansMapReady = false;
  private vaultKvMapReady = false;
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
      this.trustAnchor = trustAnchor;
      this.trustAnchorVerified = !("unsafe_trust_server" in trustAnchor);

      const rawKey = env.T3N_TENANT_PRIVATE_KEY.trim() || env.T3N_API_KEY.trim();
      const privateKey = normalizeEthKey(rawKey);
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
      console.log("[T3LiveGateway] Autenticando identidad Tenant...");
      const did = await this.client.authenticate(createEthAuthInput(address));
      this.tenantDid = did.toString();

      this.tenantClient = new TenantClient({
        environment: this.t3Env,
        t3n: this.client,
        baseUrl: getNodeUrl(),
        tenantDid: this.tenantDid
      });
      this.contractName = this.tenantClient.canonicalName(CONTRACT_TAIL);

      const rawAgentKey = env.T3N_AGENT_API_KEY.trim();
      if (rawAgentKey) {
        this.initStep = "authenticating_agent";
        if (rawAgentKey.startsWith("t3n_key_")) {
          const who = await discoverWhoami({
            baseUrl: getNodeUrl(),
            apiKey: rawAgentKey
          });
          this.agentStatelessKey = rawAgentKey;
          this.agentDid = who.did;
        } else {
          const agentKey = normalizeEthKey(rawAgentKey);
          const agentAddr = eth_get_address(agentKey);
          this.agentClient = new T3nClient({
            wasmComponent: this.wasmComponent,
            trustAnchor,
            handlers: {
              EthSign: metamask_sign(agentAddr, undefined, agentKey)
            }
          });
          await this.agentClient.handshake();
          const aDid = await this.agentClient.authenticate(
            createEthAuthInput(agentAddr)
          );
          this.agentDid = aDid.toString();
        }
        console.log(`[T3LiveGateway] Agente listo -> ${this.agentDid}`);
      }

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

  async getLiveLedgerSummary(): Promise<T3LiveLedgerSummary | null> {
    if (!this.ready || !this.client) {
      return null;
    }
    try {
      const [balance, usage] = await Promise.all([
        this.client.getBalance(),
        this.client.getUsage({ limit: 100, kinds: ["charge"] })
      ]);
      const totalChargedBaseUnits = usage.entries.reduce(
        (acc, entry) => acc + entry.amount,
        0
      );
      return {
        availableTokens: formatTokens(balance.available),
        reservedTokens: formatTokens(balance.reserved),
        chargeTxCount: usage.entries.length,
        totalChargedTokens: formatTokens(totalChargedBaseUnits),
        creditExhausted: balance.credit_exhausted
      };
    } catch (err) {
      console.warn("[T3LiveGateway] Error leyendo balance/usage de T3N:", err);
      return null;
    }
  }

  private async ensureGuardiansMap(): Promise<void> {
    if (this.guardiansMapReady) {
      return;
    }
    const { tenantClient } = this.ensureReady();
    const contractId = env.T3N_CONTRACT_ID ? Number(env.T3N_CONTRACT_ID) : null;
    const acl =
      contractId && Number.isFinite(contractId)
        ? {
            readers: { only: [contractId] },
            writers: { only: [contractId] }
          }
        : {
            readers: { only: [] as number[] },
            writers: { only: [] as number[] }
          };

    try {
      await tenantClient.maps.create({
        tail: "guardians",
        visibility: "private",
        ...acl
      });
    } catch (err) {
      if (!/already.?exists/i.test(String((err as Error).message))) {
        throw err;
      }
    }
    this.guardiansMapReady = true;
  }

  private async ensureVaultKvMap(): Promise<void> {
    if (this.vaultKvMapReady) {
      return;
    }
    const { tenantClient } = this.ensureReady();
    const contractId = env.T3N_CONTRACT_ID ? Number(env.T3N_CONTRACT_ID) : null;
    const acl =
      contractId && Number.isFinite(contractId)
        ? {
            readers: { only: [contractId] },
            writers: { only: [contractId] }
          }
        : {
            readers: { only: [] as number[] },
            writers: { only: [] as number[] }
          };

    try {
      await tenantClient.maps.create({
        tail: "vault-kv",
        visibility: "private",
        ...acl
      });
    } catch (err) {
      if (!/already.?exists/i.test(String((err as Error).message))) {
        throw err;
      }
    }
    this.vaultKvMapReady = true;
  }

  private ensureReady(): {
    client: T3nClient;
    tenantClient: TenantClient;
    tenantDid: string;
    contractName: string;
  } {
    if (
      !this.ready ||
      !this.client ||
      !this.tenantClient ||
      !this.tenantDid ||
      !this.contractName
    ) {
      throw new Error("T3LiveGateway no inicializado");
    }
    return {
      client: this.client,
      tenantClient: this.tenantClient,
      tenantDid: this.tenantDid,
      contractName: this.contractName
    };
  }

  private async callAsAgent(
    functionName: "trigger-emergency" | "seal-evidence",
    input: Record<string, unknown>
  ): Promise<EnclaveReceipt | null> {
    const { tenantDid, contractName } = this.ensureReady();
    const request = {
      contract_id: contractName,
      contract_version: CONTRACT_VERSION,
      function_name: functionName,
      pii_did: tenantDid,
      input
    };

    if (this.agentStatelessKey) {
      return await invoke<EnclaveReceipt>({
        baseUrl: getNodeUrl(),
        apiKey: this.agentStatelessKey,
        request
      });
    }
    if (this.agentClient) {
      return await this.agentClient.executeAndDecode<EnclaveReceipt>(request);
    }
    return null;
  }

  async createIdentity(_alias: string): Promise<CreatedIdentityResult> {
    this.ensureReady();
    if (!this.wasmComponent || !this.trustAnchor) {
      throw new Error("T3LiveGateway sin WASM o TrustAnchor inicializado");
    }

    const keyBuf = randomBytes(32);
    const ephemeralKey = `0x${keyBuf.toString("hex")}`;
    const address = eth_get_address(ephemeralKey);
    const ephemeralClient = new T3nClient({
      wasmComponent: this.wasmComponent,
      trustAnchor: this.trustAnchor,
      handlers: {
        EthSign: metamask_sign(address, undefined, ephemeralKey)
      }
    });

    try {
      await ephemeralClient.handshake();
      const did = await ephemeralClient.authenticate(createEthAuthInput(address));
      const didT3n = did.toString();
      const tenantIdHex = didT3n.replace(/^did:t3n:/, "");
      return {
        didT3n,
        tenantIdHex,
        creditsConsumed: 1.0
      };
    } finally {
      keyBuf.fill(0);
      await ephemeralClient.signOut().catch(() => {});
    }
  }

  async issueGuardianCredential(
    input: IssueGuardianCredentialInput
  ): Promise<IssueGuardianCredentialResult> {
    const { tenantClient, tenantDid } = this.ensureReady();
    await this.ensureGuardiansMap();

    const issuedAt = new Date().toISOString();
    const payload = {
      schema: "cifrate.guardian.vc.v1",
      type: "GUARDIANA_AUTORIZADA",
      issuerDid: tenantDid,
      ownerDid: input.ownerDidT3n,
      subjectDid: input.contactDidT3n,
      aliasLabel: input.aliasLabel,
      issuedAt,
      status: "VERIFIED"
    };
    const serialized = JSON.stringify(payload);
    const vcReceiptId = `vc_t3n_${sha256Hex(serialized).slice(0, 24)}`;

    await tenantClient.maps.entrySet("guardians", vcReceiptId, serialized);

    return {
      vcReceiptId,
      creditsConsumed: 1.5
    };
  }

  async delegateEmergencyPolicy(
    input: DelegateEmergencyPolicyInput
  ): Promise<DelegateEmergencyPolicyResult> {
    const { client, tenantDid, contractName } = this.ensureReady();

    if (this.agentDid) {
      await client.updateMemberDelegation(
        fanOutGrant<BoundGrant>(
          {
            grantee: this.agentDid,
            contract_id: contractName,
            scopes: [],
            allowed_hosts: []
          },
          ["trigger-emergency", "seal-evidence"]
        )
      );
    }

    const res = await client.executeAndDecode<EnclaveReceipt>({
      contract_id: contractName,
      contract_version: CONTRACT_VERSION,
      function_name: "save-policy",
      input: {
        user_did: input.userDidT3n,
        allowed_actions: input.allowedActions,
        default_mode: input.mode
      }
    });

    return {
      t3MapKey: res.map_key ?? `z:${tenantDid.replace("did:t3n:", "")}:policies`,
      delegationTxHash: res.receipt_id ?? `0x${sha256Hex(input.userDidT3n)}`,
      creditsConsumed: 1.2
    };
  }

  async invokeAgentCommand(
    input: InvokeAgentCommandInput
  ): Promise<InvokeAgentCommandResult> {
    const { client, contractName } = this.ensureReady();
    const eventId = sha256Hex(
      `${input.userDidT3n}:${input.action}:${Date.now()}`
    ).slice(0, 16);

    const enclaveInput = {
      user_did: input.userDidT3n,
      action: input.action,
      mode: input.mode,
      is_duress: input.isDuress,
      trigger_source: input.triggerSource,
      event_id: eventId
    };

    const receipt =
      (await this.callAsAgent("trigger-emergency", enclaveInput)) ??
      (await client.executeAndDecode<EnclaveReceipt>({
        contract_id: contractName,
        contract_version: CONTRACT_VERSION,
        function_name: "trigger-emergency",
        input: enclaveInput
      }));

    return {
      t3InvokeId: receipt.receipt_id ?? `inv_live_${eventId}`,
      merkleRoot: receipt.merkle_root ?? `0x${sha256Hex(eventId)}`,
      creditsConsumed: 2.0
    };
  }

  async sealEvidenceHash(
    input: SealEvidenceHashInput
  ): Promise<SealEvidenceHashResult> {
    const { client, contractName } = this.ensureReady();
    const t3Timestamp = new Date().toISOString();
    const enclaveInput = {
      user_did: input.userDidT3n,
      ciphertext_hash_sha256: input.ciphertextHashSha256,
      mode: input.mode,
      client_timestamp: t3Timestamp
    };

    const receipt =
      (await this.callAsAgent("seal-evidence", enclaveInput)) ??
      (await client.executeAndDecode<EnclaveReceipt>({
        contract_id: contractName,
        contract_version: CONTRACT_VERSION,
        function_name: "seal-evidence",
        input: enclaveInput
      }));

    return {
      t3MapKey:
        receipt.map_key ??
        `z:${input.userDidT3n.slice(0, 16)}:evidence:${input.ciphertextHashSha256.slice(0, 12)}`,
      merkleRoot:
        receipt.merkle_root ??
        `0x${sha256Hex(`${input.ciphertextHashSha256}:${t3Timestamp}`)}`,
      t3Timestamp,
      creditsConsumed: 2.5
    };
  }

  async kvGet(didT3n: string, key: string): Promise<string | null> {
    const { tenantClient } = this.ensureReady();
    await this.ensureVaultKvMap();
    const scopedKey = `${didT3n.trim()}::${key.trim()}`;
    return await tenantClient.maps.entryGet("vault-kv", scopedKey);
  }

  async kvSet(
    didT3n: string,
    key: string,
    serializedValue: string
  ): Promise<void> {
    const { tenantClient } = this.ensureReady();
    await this.ensureVaultKvMap();
    const scopedKey = `${didT3n.trim()}::${key.trim()}`;
    await tenantClient.maps.entrySet("vault-kv", scopedKey, serializedValue);
  }
}
