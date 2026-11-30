function bytesToBase64(bytes: Uint8Array): string {
  let binary = "";
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const slice = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...slice);
  }
  return btoa(binary);
}

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export function base64ToBytes(base64: string): Uint8Array {
  const binary = atob(base64.trim());
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

export async function decryptBufferAesGcm(params: {
  ciphertextBase64: string;
  ivBase64: string;
  keyBase64: string;
}): Promise<Uint8Array> {
  const rawKey = base64ToBytes(params.keyBase64);
  const iv = base64ToBytes(params.ivBase64);
  const cipherBytes = base64ToBytes(params.ciphertextBase64);

  const keyCopy = new Uint8Array(rawKey);
  const ivCopy = new Uint8Array(iv);
  const cipherCopy = new Uint8Array(cipherBytes);

  try {
    const key = await crypto.subtle.importKey(
      "raw",
      keyCopy.buffer,
      { name: "AES-GCM", length: 256 },
      false,
      ["decrypt"]
    );
    const plainBuffer = await crypto.subtle.decrypt(
      { name: "AES-GCM", iv: ivCopy },
      key,
      cipherCopy.buffer
    );
    return new Uint8Array(plainBuffer);
  } finally {
    rawKey.fill(0);
    keyCopy.fill(0);
  }
}

export interface EncryptedEvidencePackage {
  ciphertextBase64: string;
  ivBase64: string;
  ciphertextHashSha256: string;
  ephemeralKeyBase64: string;
  byteLength: number;
}

export async function computeSha256Hex(bytes: Uint8Array): Promise<string> {
  const copy = new Uint8Array(bytes);
  const digestBuffer = await crypto.subtle.digest("SHA-256", copy.buffer);
  return bytesToHex(new Uint8Array(digestBuffer));
}

/**
 * Cifra un buffer en RAM usando AES-256-GCM y calcula el SHA-256 del texto cifrado.
 * Sobreescribe el buffer en claro con ceros al finalizar.
 */
export async function encryptBufferAesGcm(
  plainBytes: Uint8Array
): Promise<EncryptedEvidencePackage> {
  try {
    const key = await crypto.subtle.generateKey(
      { name: "AES-GCM", length: 256 },
      true,
      ["encrypt"]
    );
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const plainBuffer = new Uint8Array(plainBytes).buffer;
    const encryptedBuffer = await crypto.subtle.encrypt(
      { name: "AES-GCM", iv },
      key,
      plainBuffer
    );

    const cipherBytes = new Uint8Array(encryptedBuffer);
    const digestBuffer = await crypto.subtle.digest("SHA-256", cipherBytes);
    const rawKeyBuffer = await crypto.subtle.exportKey("raw", key);

    return {
      ciphertextBase64: bytesToBase64(cipherBytes),
      ivBase64: bytesToBase64(iv),
      ciphertextHashSha256: bytesToHex(new Uint8Array(digestBuffer)),
      ephemeralKeyBase64: bytesToBase64(new Uint8Array(rawKeyBuffer)),
      byteLength: cipherBytes.byteLength
    };
  } finally {
    plainBytes.fill(0);
  }
}
