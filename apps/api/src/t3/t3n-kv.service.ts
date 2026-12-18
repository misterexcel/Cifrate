import {
  T3N_KV_KEYS,
  deserializeT3nKvValue,
  isT3nKvKey,
  isValidDidT3n,
  serializeT3nKvValue,
  type T3nKvCountsByType,
  type T3nKvKey,
  type T3nKvStorageMode,
  type T3nKvValueMap
} from "@cifrate/shared";
import type { IT3Gateway } from "./t3-gateway.interface.js";

/**
 * Contrato interno de persistencia cruda para el T3N KV Map.
 */
export interface IT3nKvStore {
  getStorageMode(): T3nKvStorageMode;
  getRaw(didT3n: string, key: T3nKvKey): Promise<string | null>;
  setRaw(didT3n: string, key: T3nKvKey, serializedJson: string): Promise<void>;
}

/**
 * Fallback en memoria claramente aislado para desarrollo local y pruebas
 * cuando `T3N_API_KEY` / TEE no está configurado o inicializado.
 */
export class InMemoryT3nKvStore implements IT3nKvStore {
  private readonly entries = new Map<string, string>();

  getStorageMode(): T3nKvStorageMode {
    return "memory_fallback";
  }

  private toScopedKey(didT3n: string, key: T3nKvKey): string {
    return `${didT3n.trim()}::${key}`;
  }

  async getRaw(didT3n: string, key: T3nKvKey): Promise<string | null> {
    return this.entries.get(this.toScopedKey(didT3n, key)) ?? null;
  }

  async setRaw(
    didT3n: string,
    key: T3nKvKey,
    serializedJson: string
  ): Promise<void> {
    this.entries.set(this.toScopedKey(didT3n, key), serializedJson);
  }

  clear(): void {
    this.entries.clear();
  }
}

/**
 * Adaptador que conecta con `IT3Gateway` (T3N TEE private map) cuando está listo en modo `live`,
 * y cae de forma segura al fallback en memoria cuando se opera en modo `mock` o sin TEE listo.
 */
export class T3GatewayKvStore implements IT3nKvStore {
  private readonly gateway: IT3Gateway;
  private readonly fallback: InMemoryT3nKvStore;

  constructor(gateway: IT3Gateway, fallback?: InMemoryT3nKvStore) {
    this.gateway = gateway;
    this.fallback = fallback ?? new InMemoryT3nKvStore();
  }

  private isLiveTeeReady(): boolean {
    const status = this.gateway.getStatus();
    return status.mode === "live" && status.ready;
  }

  getStorageMode(): T3nKvStorageMode {
    return this.isLiveTeeReady() ? "t3n_tee" : "memory_fallback";
  }

  async getRaw(didT3n: string, key: T3nKvKey): Promise<string | null> {
    if (this.isLiveTeeReady()) {
      return await this.gateway.kvGet(didT3n, key);
    }
    return await this.fallback.getRaw(didT3n, key);
  }

  async setRaw(
    didT3n: string,
    key: T3nKvKey,
    serializedJson: string
  ): Promise<void> {
    if (this.isLiveTeeReady()) {
      await this.gateway.kvSet(didT3n, key, serializedJson);
      return;
    }
    await this.fallback.setRaw(didT3n, key, serializedJson);
  }
}

/**
 * Capa tipada de acceso (`get` / `set`) al T3N KV Map asociado a un `did:t3n`.
 * Valida el DID y el esquema JSON de cada llave antes de serializar o al deserializar.
 */
export class T3nKvService {
  private readonly store: IT3nKvStore;
  private readonly savedRecordIndex = new Set<string>();

  constructor(store?: IT3nKvStore) {
    this.store = store ?? new InMemoryT3nKvStore();
  }

  getStorageMode(): T3nKvStorageMode {
    return this.store.getStorageMode();
  }

  getRecordsCounts(): T3nKvCountsByType {
    const counts: T3nKvCountsByType = {
      [T3N_KV_KEYS.PROFILE_HEALTH]: 0,
      [T3N_KV_KEYS.CONTEXT_LOCATION_PINS]: 0,
      [T3N_KV_KEYS.CONTEXT_SCHEDULE]: 0,
      [T3N_KV_KEYS.PERMISSIONS_GUARDIAN]: 0,
      total: 0
    };

    for (const entry of this.savedRecordIndex) {
      const separatorIdx = entry.indexOf("::");
      if (separatorIdx === -1) continue;
      const rawKey = entry.slice(separatorIdx + 2);
      if (isT3nKvKey(rawKey)) {
        counts[rawKey] += 1;
        counts.total += 1;
      }
    }

    return counts;
  }

  private assertDid(didT3n: string): string {
    const normalized = didT3n.trim();
    if (!isValidDidT3n(normalized)) {
      throw new Error(`DID T3N inválido: "${didT3n}"`);
    }
    return normalized;
  }

  async get<K extends T3nKvKey>(
    didT3n: string,
    key: K
  ): Promise<T3nKvValueMap[K] | null> {
    const normalizedDid = this.assertDid(didT3n);
    const raw = await this.store.getRaw(normalizedDid, key);
    if (raw === null) {
      return null;
    }
    return deserializeT3nKvValue(key, raw);
  }

  async set<K extends T3nKvKey>(
    didT3n: string,
    key: K,
    value: T3nKvValueMap[K]
  ): Promise<void> {
    const normalizedDid = this.assertDid(didT3n);
    const serialized = serializeT3nKvValue(key, value);
    await this.store.setRaw(normalizedDid, key, serialized);
    this.savedRecordIndex.add(`${normalizedDid}::${key}`);
  }

  async getMany<K extends T3nKvKey>(
    didT3n: string,
    keys: readonly K[]
  ): Promise<Partial<Pick<T3nKvValueMap, K>>> {
    const normalizedDid = this.assertDid(didT3n);
    const uniqueKeys = Array.from(new Set(keys));
    const entries = await Promise.all(
      uniqueKeys.map(async (key) => {
        const value = await this.get(normalizedDid, key);
        return [key, value] as const;
      })
    );

    const result: Partial<Pick<T3nKvValueMap, K>> = {};
    for (const [key, value] of entries) {
      if (value !== null) {
        result[key] = value;
      }
    }
    return result;
  }
}

export function createT3nKvService(gateway?: IT3Gateway): T3nKvService {
  if (gateway) {
    return new T3nKvService(new T3GatewayKvStore(gateway));
  }
  return new T3nKvService(new InMemoryT3nKvStore());
}
