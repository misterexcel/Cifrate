import test from "node:test";
import assert from "node:assert/strict";

process.env.NODE_ENV = "test";
process.env.DATABASE_URL =
  process.env.DATABASE_URL ||
  "postgresql://cifrate:cifrate_dev@localhost:5433/cifrate_db?schema=public";
process.env.JWT_SECRET =
  process.env.JWT_SECRET ||
  "cifrate_test_secret_at_least_32_characters_long_001";
process.env.T3_MODE = "mock";

const cryptoLib = await import("./crypto.js");
const { T3MockGateway } = await import("../t3/t3-mock-gateway.js");

test("hashPin y verifyPin validan PIN normal y rechazan incorrectos", async () => {
  const hash = await cryptoLib.hashPin("246810");
  assert.ok(hash.startsWith("scrypt$"));
  assert.equal(await cryptoLib.verifyPin("246810", hash), true);
  assert.equal(await cryptoLib.verifyPin("000000", hash), false);
});

test("signSessionToken y verifySessionToken preservan sub, didT3n e isDuress", async () => {
  const token = await cryptoLib.signSessionToken({
    sub: "user_1",
    didT3n: "did:t3n:0123456789abcdef0123456789abcdef01234567",
    isDuress: false
  });
  const decoded = await cryptoLib.verifySessionToken(token);
  assert.equal(decoded.sub, "user_1");
  assert.equal(decoded.isDuress, false);

  const duressToken = await cryptoLib.signSessionToken({
    sub: "user_2",
    didT3n: "did:t3n:abcdef0123456789abcdef0123456789abcdef01",
    isDuress: true
  });
  const decodedDuress = await cryptoLib.verifySessionToken(duressToken);
  assert.equal(decodedDuress.isDuress, true);
});

test("normalizeWhatsAppPhone, maskWhatsAppPhone y AES-256-GCM Zero-Plaintext", () => {
  assert.equal(cryptoLib.normalizeWhatsAppPhone("+56 9 8765-4321"), "56987654321");
  assert.equal(cryptoLib.normalizeWhatsAppPhone("987654321"), "56987654321");
  assert.equal(cryptoLib.normalizeWhatsAppPhone("0987654321"), "56987654321");
  assert.throws(() => cryptoLib.normalizeWhatsAppPhone("123"));

  assert.equal(cryptoLib.maskWhatsAppPhone("56987654321"), "+56 9 •••• 4321");

  const cipher = cryptoLib.encryptContactSecret("56987654321");
  assert.ok(cipher.startsWith("v1$"));
  assert.equal(cipher.includes("56987654321"), false);
  assert.equal(cryptoLib.decryptContactSecret(cipher), "56987654321");

  const parts = cipher.split("$");
  const badTag = (parts[2]!.startsWith("A") ? "B" : "A") + parts[2]!.slice(1);
  assert.throws(() =>
    cryptoLib.decryptContactSecret([parts[0], parts[1], badTag, parts[3]].join("$"))
  );
});

test("T3MockGateway ejecuta ciclo completo (DID, VC, delegación, invoke y seal)", async () => {
  const gw = new T3MockGateway("testnet");
  await gw.init();
  assert.equal(gw.getStatus().ready, true);

  const owner = await gw.createIdentity("Usuaria Test");
  const guardian = await gw.createIdentity("Guardiana Test");
  assert.ok(owner.didT3n.startsWith("did:t3n:"));
  assert.notEqual(owner.didT3n, guardian.didT3n);

  const vc = await gw.issueGuardianCredential({
    ownerDidT3n: owner.didT3n,
    contactDidT3n: guardian.didT3n,
    aliasLabel: "Guardiana Test"
  });
  assert.ok(vc.vcReceiptId.startsWith("vc_mock_"));

  const policy = await gw.delegateEmergencyPolicy({
    userDidT3n: owner.didT3n,
    allowedActions: ["notify_circle", "seal_evidence"],
    mode: "SIMULATION"
  });
  assert.ok(policy.t3MapKey.includes("policy"));

  const simInvoke = await gw.invokeAgentCommand({
    userDidT3n: owner.didT3n,
    action: "guided_drill_2min",
    mode: "SIMULATION",
    isDuress: false,
    triggerSource: "PANIC_BUTTON"
  });
  assert.ok(simInvoke.t3InvokeId.startsWith("inv_mock_"));
  assert.match(simInvoke.merkleRoot, /^0x[0-9a-f]{64}$/);

  const sealed = await gw.sealEvidenceHash({
    userDidT3n: owner.didT3n,
    ciphertextHashSha256: "a".repeat(64),
    mode: "REAL"
  });
  assert.match(sealed.merkleRoot, /^0x[0-9a-f]{64}$/);
});
