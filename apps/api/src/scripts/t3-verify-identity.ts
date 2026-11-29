import type { Environment } from "@terminal3/t3n-sdk";
import { env } from "../config/env.js";
import { T3LiveGateway } from "../t3/t3-live-gateway.js";

async function main(): Promise<void> {
  const gateway = new T3LiveGateway(env.T3_ENV as Environment);
  await gateway.init();

  const status = gateway.getStatus();
  if (!status.ready || !status.tenantDid) {
    throw new Error(
      `T3LiveGateway no inicializó en vivo (step=${status.initStep}, error=${status.error ?? "desconocido"})`
    );
  }

  console.log(`[verify] Tenant DID: ${status.tenantDid}`);

  const owner = await gateway.createIdentity("verify_usuaria");
  const guardian = await gateway.createIdentity("verify_guardiana");

  if (!owner.didT3n.startsWith("did:t3n:") || !guardian.didT3n.startsWith("did:t3n:")) {
    throw new Error("DIDs generados no tienen prefijo did:t3n:");
  }
  if (
    owner.didT3n === guardian.didT3n ||
    owner.didT3n === status.tenantDid ||
    guardian.didT3n === status.tenantDid
  ) {
    throw new Error("Los DIDs generados no son distintos entre sí y respecto al tenantDid");
  }

  console.log(`[verify] DID Usuaria real:   ${owner.didT3n}`);
  console.log(`[verify] DID Guardiana real: ${guardian.didT3n}`);

  const vc = await gateway.issueGuardianCredential({
    ownerDidT3n: owner.didT3n,
    contactDidT3n: guardian.didT3n,
    aliasLabel: "Guardiana Verificada"
  });

  if (!vc.vcReceiptId.startsWith("vc_t3n_")) {
    throw new Error(`vcReceiptId inesperado: ${vc.vcReceiptId}`);
  }
  console.log(`[verify] VC registrada en T3N: ${vc.vcReceiptId}`);

  const ledger = await gateway.getLiveLedgerSummary();
  console.log("[verify] Resumen real del ledger T3N:");
  console.log(JSON.stringify(ledger, null, 2));
}

main().catch((err) => {
  console.error("[verify] Error:", err);
  process.exit(1);
});
