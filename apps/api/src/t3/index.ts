import type { Environment } from "@terminal3/t3n-sdk";
import { env } from "../config/env.js";
import type { IT3Gateway } from "./t3-gateway.interface.js";
import { T3LiveGateway } from "./t3-live-gateway.js";
import { T3MockGateway } from "./t3-mock-gateway.js";
import { createT3nKvService, type T3nKvService } from "./t3n-kv.service.js";

let gatewayInstance: IT3Gateway | null = null;
let kvServiceInstance: T3nKvService | null = null;

export function getT3Gateway(): IT3Gateway {
  if (!gatewayInstance) {
    gatewayInstance =
      env.T3_MODE === "live"
        ? new T3LiveGateway(env.T3_ENV as Environment)
        : new T3MockGateway(env.T3_ENV);
  }
  return gatewayInstance;
}

export function getT3nKvService(): T3nKvService {
  if (!kvServiceInstance) {
    kvServiceInstance = createT3nKvService(getT3Gateway());
  }
  return kvServiceInstance;
}
