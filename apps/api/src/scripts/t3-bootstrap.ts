import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  T3nClient,
  TenantClient,
  createEthAuthInput,
  discoverWhoami,
  eth_get_address,
  fanOutGrant,
  getContractVersion,
  getNodeUrl,
  invoke,
  loadWasmComponent,
  metamask_sign,
  resolveTrustAnchor,
  setEnvironment,
  type BoundGrant,
  type Environment
} from "@terminal3/t3n-sdk";
import { env } from "../config/env.js";

const CONTRACT_TAIL = "cifrate-safety";
const CONTRACT_VERSION = "0.1.0";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const WASM_PATH = path.resolve(
  __dirname,
  "../../../../contracts/cifrate-safety-tee/target/wasm32-wasip2/release/cifrate_safety_tee.wasm"
);

function normalizeEthKey(raw: string): string {
  const trimmed = raw.trim();
  return /^[0-9a-fA-F]{64}$/.test(trimmed) ? `0x${trimmed}` : trimmed;
}

async function deployedVersion(contractName: string): Promise<string | null> {
  try {
    return await getContractVersion(getNodeUrl(), contractName);
  } catch {
    return null;
  }
}

async function ensurePrivateMap(
  tenant: TenantClient,
  tail: string,
  contractId: number
): Promise<void> {
  const acl = {
    readers: { only: [contractId] },
    writers: { only: [contractId] }
  };
  try {
    await tenant.maps.create({ tail, visibility: "private", ...acl });
    console.log(`[bootstrap] Mapa privado creado: ${tenant.canonicalName(tail)}`);
  } catch (err) {
    if (!/already.?exists/i.test(String((err as Error).message))) {
      throw err;
    }
    await tenant.maps.update(tail, acl);
    console.log(`[bootstrap] ACL de mapa actualizado: ${tenant.canonicalName(tail)}`);
  }
}

async function main(): Promise<void> {
  const t3Env = env.T3_ENV as Environment;
  const ownerRawKey = env.T3N_TENANT_PRIVATE_KEY.trim() || env.T3N_API_KEY.trim();
  const agentRawKey = env.T3N_AGENT_API_KEY.trim();

  if (!ownerRawKey) {
    throw new Error("Falta T3N_API_KEY en apps/api/.env");
  }
  if (!agentRawKey) {
    throw new Error("Falta T3N_AGENT_API_KEY en apps/api/.env");
  }
  if (!existsSync(WASM_PATH)) {
    throw new Error(`No se encontró el binario WASM en ${WASM_PATH}`);
  }

  setEnvironment(t3Env);
  const wasmComponent = await loadWasmComponent();
  const trustAnchor = await resolveTrustAnchor(t3Env);
  const baseUrl = getNodeUrl();

  // 1. Sesión del Tenant Owner
  const ownerKey = normalizeEthKey(ownerRawKey);
  const ownerAddr = eth_get_address(ownerKey);
  const ownerClient = new T3nClient({
    wasmComponent,
    trustAnchor,
    handlers: { EthSign: metamask_sign(ownerAddr, undefined, ownerKey) }
  });
  await ownerClient.handshake();
  const tenantDid = (await ownerClient.authenticate(createEthAuthInput(ownerAddr))).toString();
  const tenant = new TenantClient({
    environment: t3Env,
    t3n: ownerClient,
    baseUrl,
    tenantDid
  });
  const contractName = tenant.canonicalName(CONTRACT_TAIL);
  console.log(`[bootstrap] Tenant Owner DID: ${tenantDid}`);
  console.log(`[bootstrap] Contrato objetivo:  ${contractName} (${CONTRACT_VERSION})`);

  // 2. Identidad del Agente de Emergencia (soporta llave ETH o t3n_key_)
  const isStatelessKey = agentRawKey.startsWith("t3n_key_");
  let agentDid = "";
  let agentClient: T3nClient | null = null;

  if (isStatelessKey) {
    const who = await discoverWhoami({ baseUrl, apiKey: agentRawKey });
    agentDid = who.did;
  } else {
    const agentKey = normalizeEthKey(agentRawKey);
    const agentAddr = eth_get_address(agentKey);
    agentClient = new T3nClient({
      wasmComponent,
      trustAnchor,
      handlers: { EthSign: metamask_sign(agentAddr, undefined, agentKey) }
    });
    await agentClient.handshake();
    agentDid = (await agentClient.authenticate(createEthAuthInput(agentAddr))).toString();
  }
  console.log(`[bootstrap] Cifrate Agent DID: ${agentDid}`);

  if (agentDid === tenantDid) {
    console.warn("[bootstrap] AVISO: El DID del agente coincide con el Tenant Owner; usa una llave distinta en produccion.");
  }

  // 3. Registrar contrato .wasm si esta versión aún no existe en T3N
  const existingVersion = await deployedVersion(contractName);
  let contractId: number | null = env.T3N_CONTRACT_ID ? Number(env.T3N_CONTRACT_ID) : null;

  if (existingVersion !== CONTRACT_VERSION) {
    const reg = await tenant.contracts.register({
      tail: CONTRACT_TAIL,
      version: CONTRACT_VERSION,
      wasm: readFileSync(WASM_PATH)
    });
    contractId = reg.contract_id;
    console.log(`[bootstrap] Contrato registrado OK -> contract_id=${contractId}`);
  } else {
    console.log(`[bootstrap] Contrato ${contractName}@${CONTRACT_VERSION} ya registrado`);
  }

  // 4. Crear o actualizar ACLs de mapas privados si tenemos el contract_id
  if (contractId && Number.isFinite(contractId)) {
    await ensurePrivateMap(tenant, "policies", contractId);
    await ensurePrivateMap(tenant, "audit", contractId);
    await ensurePrivateMap(tenant, "evidence", contractId);
    await ensurePrivateMap(tenant, "guardians", contractId);
  } else {
    console.log("[bootstrap] Sin T3N_CONTRACT_ID en .env (si ya existia el contrato, asegurate de haber creado los mapas)");
  }

  // 5. Firmar delegación granular al Agente con fanOutGrant
  await ownerClient.updateMemberDelegation(
    fanOutGrant<BoundGrant>(
      {
        grantee: agentDid,
        contract_id: contractName,
        scopes: [],
        allowed_hosts: []
      },
      ["trigger-emergency", "seal-evidence"]
    )
  );
  console.log(`[bootstrap] Delegacion firmada: ${agentDid} -> trigger-emergency, seal-evidence`);

  // 6. Prueba real en vivo dentro del enclave TEE como el Agente (modo SIMULATION)
  const testPayload = {
    contract_id: contractName,
    contract_version: CONTRACT_VERSION,
    function_name: "trigger-emergency",
    pii_did: tenantDid,
    input: {
      user_did: tenantDid,
      action: "bootstrap_verify",
      mode: "SIMULATION",
      is_duress: false,
      trigger_source: "BOOTSTRAP_VERIFY",
      event_id: `boot_${Date.now()}`
    }
  };

  const enclaveResult = isStatelessKey
    ? await invoke({ baseUrl, apiKey: agentRawKey, request: testPayload })
    : await agentClient!.executeAndDecode(testPayload);

  console.log("[bootstrap] Respuesta REAL del enclave TEE:");
  console.log(JSON.stringify(enclaveResult, null, 2));
  if (contractId) {
    console.log(`\nGuarda en apps/api/.env -> T3N_CONTRACT_ID="${contractId}"`);
  }
}

main().catch((err) => {
  console.error("[bootstrap] Error:", err);
  process.exit(1);
});
