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
