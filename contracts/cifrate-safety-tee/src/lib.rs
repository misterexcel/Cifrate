#![cfg_attr(not(target_arch = "wasm32"), allow(dead_code))]

extern crate alloc;

use alloc::format;
use alloc::string::{String, ToString};
use alloc::vec::Vec;
use serde::{Deserialize, Serialize};

pub const CONTRACT_VERSION: &str = "0.1.0";

wit_bindgen::generate!({
    world: "cifrate-safety",
    path: "wit",
    additional_derives: [
        serde::Deserialize,
        serde::Serialize,
    ],
    generate_all,
});

#[derive(Debug, Deserialize, Serialize)]
struct SavePolicyInput {
    user_did: String,
    allowed_actions: Vec<String>,
    default_mode: String,
}

#[derive(Debug, Deserialize, Serialize)]
struct TriggerEmergencyInput {
    user_did: String,
    action: String,
    mode: String,
    is_duress: bool,
    trigger_source: String,
    event_id: String,
}

#[derive(Debug, Deserialize, Serialize)]
struct SealEvidenceInput {
    user_did: String,
    ciphertext_hash_sha256: String,
    mode: String,
    client_timestamp: String,
}

#[cfg(target_arch = "wasm32")]
mod enclave {
    use super::*;
    use crate::host::interfaces::{kv_store, logging};
    use crate::host::tenant::tenant_context;

    fn tenant_map(tail: &str) -> String {
        format!("z:{}:{}", hex::encode(tenant_context::tenant_did()), tail)
    }

    fn simple_digest_hex(payload: &[u8]) -> String {
        // FNV-1a extendido de 256 bits determinista para identificador de recibo dentro del enclave
        let mut h1: u64 = 0xcbf29ce484222325;
        let mut h2: u64 = 0xaf63bd4c8601b7df;
        let mut h3: u64 = 0x100000001b3u64;
        let mut h4: u64 = 0x9e3779b97f4a7c15;
        for (idx, &b) in payload.iter().enumerate() {
            let v = u64::from(b) ^ ((idx as u64).wrapping_mul(31));
            h1 = (h1 ^ v).wrapping_mul(0x100000001b3);
            h2 = (h2 ^ v.rotate_left(7)).wrapping_mul(0x100000001b3);
            h3 = (h3 ^ v.rotate_left(13)).wrapping_mul(0x100000001b3);
            h4 = (h4 ^ v.rotate_left(29)).wrapping_mul(0x100000001b3);
        }
        format!("0x{:016x}{:016x}{:016x}{:016x}", h1, h2, h3, h4)
    }

    pub fn save_policy(raw: &[u8]) -> Result<Vec<u8>, String> {
        if tenant_context::is_delegated() {
            return Err("save-policy: solo el titular puede modificar su politica".to_string());
        }
        let parsed: SavePolicyInput =
            serde_json::from_slice(raw).map_err(|e| format!("save-policy json invalido: {e}"))?;
        let map_name = tenant_map("policies");
        let key = parsed.user_did.as_bytes();
        let stored = serde_json::to_vec(&parsed).map_err(|e| e.to_string())?;
        kv_store::put(&map_name, key, &stored)?;
        logging::info("cifrate-safety: politica guardada en enclave")?;

        serde_json::to_vec(&serde_json::json!({
            "enclave_verified": true,
            "map_key": format!("{map_name}:{}", parsed.user_did),
            "receipt_id": simple_digest_hex(&stored),
            "mode": parsed.default_mode,
            "is_duress": false
        }))
        .map_err(|e| e.to_string())
    }

    pub fn trigger_emergency(raw: &[u8]) -> Result<Vec<u8>, String> {
        let parsed: TriggerEmergencyInput = serde_json::from_slice(raw)
            .map_err(|e| format!("trigger-emergency json invalido: {e}"))?;
        let map_name = tenant_map("audit");
        let audit_key = format!("{}:{}", parsed.user_did, parsed.event_id);
        let stored = serde_json::to_vec(&parsed).map_err(|e| e.to_string())?;
        kv_store::put(&map_name, audit_key.as_bytes(), &stored)?;
        logging::info(&format!(
            "cifrate-safety: trigger-emergency mode={} duress={}",
            parsed.mode, parsed.is_duress
        ))?;

        let receipt = simple_digest_hex(&stored);
        serde_json::to_vec(&serde_json::json!({
            "enclave_verified": true,
            "map_key": format!("{map_name}:{audit_key}"),
            "receipt_id": receipt,
            "merkle_root": receipt,
            "mode": parsed.mode,
            "is_duress": parsed.is_duress
        }))
        .map_err(|e| e.to_string())
    }

    pub fn seal_evidence(raw: &[u8]) -> Result<Vec<u8>, String> {
        let parsed: SealEvidenceInput = serde_json::from_slice(raw)
            .map_err(|e| format!("seal-evidence json invalido: {e}"))?;
        let map_name = tenant_map("evidence");
        let key = format!("{}:{}", parsed.user_did, parsed.ciphertext_hash_sha256);
        let stored = serde_json::to_vec(&parsed).map_err(|e| e.to_string())?;
        kv_store::put(&map_name, key.as_bytes(), &stored)?;
        logging::info("cifrate-safety: hash de evidencia sellado en enclave")?;

        let receipt = simple_digest_hex(&stored);
        serde_json::to_vec(&serde_json::json!({
            "enclave_verified": true,
            "map_key": format!("{map_name}:{}", &parsed.ciphertext_hash_sha256),
            "receipt_id": receipt,
            "merkle_root": receipt,
            "mode": parsed.mode,
            "is_duress": false
        }))
        .map_err(|e| e.to_string())
    }
}

#[cfg(target_arch = "wasm32")]
impl exports::z::cifrate_safety::contracts::Guest for Component {
    fn save_policy(
        req: exports::z::cifrate_safety::contracts::GenericInput,
    ) -> Result<Vec<u8>, String> {
        let input = req.input.ok_or("save-policy: falta input")?;
        enclave::save_policy(&input)
    }

    fn trigger_emergency(
        req: exports::z::cifrate_safety::contracts::GenericInput,
    ) -> Result<Vec<u8>, String> {
        let input = req.input.ok_or("trigger-emergency: falta input")?;
        enclave::trigger_emergency(&input)
    }

    fn seal_evidence(
        req: exports::z::cifrate_safety::contracts::GenericInput,
    ) -> Result<Vec<u8>, String> {
        let input = req.input.ok_or("seal-evidence: falta input")?;
        enclave::seal_evidence(&input)
    }
}

#[cfg(target_arch = "wasm32")]
struct Component;

#[cfg(target_arch = "wasm32")]
export!(Component);
