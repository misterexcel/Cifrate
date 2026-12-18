# Guía Funcional y Recorrido de Módulos — Cifrate

Este documento detalla el recorrido paso a paso de los módulos principales de **Cifrate**: qué acciones realiza la usuaria en la interfaz, qué ejecuta internamente el backend y el enclave **Terminal 3 TEE**, y qué información exacta recibe cada destinatario. Al final se incluye un checklist de pruebas manuales para validar el flujo completo en local o producción.

---

## 1. Bóveda cifrada (`/vault`, `/vault/evidence` y `/vault/settings`)

### Qué hace la usuaria
1. Inicia sesión con su `did:t3n` y PIN normal (o vinculando Google OIDC) y aterriza en **`/vault`**.
2. Desde `/vault` selecciona el modo operativo (**`SIMULATION` / Prueba** o **`REAL`**), activa la política de protección automática y dispone del botón de emergencia principal, accesos rápidos a **Space Alerts**, estado del trayecto *Acompáñame* y líneas de ayuda (`1455`, `133`, `134`, `149` en Chile o `911`, `112`, `988`, `116006` en modo Global).
3. En **`/vault/evidence`** captura audio, fotografía o una bitácora de incidentes; el cifrado `AES-256-GCM` y el cálculo del hash `SHA-256` se ejecutan íntegramente en la RAM del navegador (`apps/web/src/lib/web-crypto.ts`) antes de enviar nada por red.
4. Puede exportar un certificado pericial (PDF / JSON), descargar el archivo cifrado `.enc`, descifrarlo localmente en RAM o comprobar su integridad sin iniciar sesión en **`/verify`**.
5. En **`/vault/settings`** puede elegir camuflaje (`NONE`, `CLIMA_SANTIAGO`, `CALCULADORA`) y activar notificaciones Web Push discretas.

### Qué ocurre por dentro (Backend / TEE)
- **Delegación (`POST /api/emergency/policy`):** `T3Gateway.delegateEmergencyPolicy` ejecuta `save-policy` en el contrato WASM de T3N (y `fanOutGrant` al agente en modo `live`), persiste `AgentPolicy` en PostgreSQL y registra `DELEGATION` en `T3TelemetryLog`.
- **Disparo de emergencia (`POST /api/emergency/trigger`):** invoca `trigger-emergency` en el enclave TEE, guarda `EmergencyEvent` con `t3InvokeId` y `merkleRoot`, y registra `INVOKE` en `T3TelemetryLog`.
- **Sellado forense (`POST /api/evidence/seal`):** almacena únicamente el blob cifrado opaco (`encryptedBlob` + `ivBase64`, nunca texto plano) y ejecuta `seal-evidence` en T3N para obtener `t3MapKey`, `merkleRoot` y `t3Timestamp`.
- **PIN de coacción (`POST /api/auth/unlock` o `POST /api/journeys/:id/checkin`):** si la usuaria introduce su `duressPin`, la interfaz responde en modo señuelo (`mode: "decoy"`) mientras el backend dispara silenciosamente `trigger-emergency` en modo `REAL` (`isDuress: true`).

### Qué recibe cada destinatario
- **En `SIMULATION`:** nadie externo recibe avisos; la usuaria obtiene el recibo verificable TEE en pantalla.
- **En `REAL` / `DURESS`:** las guardianas verificadas en `TrustedContact` reciben notificación vía **Meta WhatsApp Cloud API** (o `fallback` verificable si no hay credenciales) y/o **Web Push** con el alias de la usuaria, el motivo de la alerta, líneas de emergencia y el respaldo truncado `merkleRoot` / `t3InvokeId`.

---

## 2. Guardian AI y simulación de alertas (`/vault/guardian`)

### Qué hace la usuaria
1. Abre **`/vault/guardian`**, organizado en 4 pestañas que corresponden a las 4 llaves del **T3N KV Map**:
   - **Salud (`profile:health`):** tipo de sangre, alergias, medicamentos críticos, condiciones relevantes, contacto médico y notas.
   - **Ubicaciones (`context:location_pins`):** pines de zonas seguras, casa, trabajo o lugares frecuentes con coordenadas (`lat`, `lng`).
   - **Horarios (`context:schedule`):** eventos de agenda etiquetados con nivel de privacidad (`PRIVATE`, `TRUSTED_ONLY`, `EMERGENCY_VISIBLE`).
   - **Guardian AI (`permissions:guardian` + Simulador):** matriz de permisos por destinatario (`hospital`, `police`, `innerCircle`), botón de preset recomendado y simulador de incidente (`PANIC_BUTTON`, `MEDICAL_EMERGENCY`, `JOURNEY_TIMEOUT`, `DURESS_PIN`, `COMMUNITY_ALERT`, `CUSTOM`).
2. Ajusta los interruptores de permisos, guarda cada sección (`PUT /api/guardian/kv`) y ejecuta una simulación seleccionando uno o varios destinatarios (`POST /api/guardian/simulate`).
3. Inspecciona en pantalla los **payloads diferenciados** generados para cada destinatario y el registro de auditoría (`keysReadFromKv` vs. `keysDeniedByPolicy`).

### Qué ocurre por dentro (Backend / TEE)
1. `PUT /api/guardian/kv` valida el `did:t3n` y el esquema JSON con `validateT3nKvValue`, serializa y persiste en `T3nKvService` (mapa privado `vault-kv` en T3N TEE si `storageMode === "t3n_tee"`, o `memory_fallback` en local).
2. `POST /api/guardian/simulate` llama a `dispatchGuardianAlert` (`apps/api/src/guardian/guardian-ai.service.ts`):
   - Lee `permissions:guardian` (si no existe, aplica política *fail-closed* con todo en `false`).
   - Calcula el conjunto mínimo de llaves autorizadas para los destinatarios solicitados y **solo consulta esas llaves** en T3N KV.
   - Construye payloads aislados y filtra `context:schedule` según el destinatario (`PRIVATE` jamás sale; `TRUSTED_ONLY` solo para `inner_circle`; `EMERGENCY_VISIBLE` para destinatarios autorizados).
   - Registra un `GuardianDispatchAuditLog` con `dispatchId` (`grd_...`) que actualiza las métricas de `/vault/impact`.

### Qué recibe cada destinatario (con el preset recomendado)
- **Hospital (`HospitalAlertPayload`):** recibe `medicalProfile` (`profile:health`), ubicación actual + pines guardados (`context:location_pins`) y resumen del incidente. No recibe agenda (`context:schedule` bloqueado).
- **Policía (`PoliceAlertPayload`):** recibe `incidentSummary` y `location` (actual + pines guardados). **No recibe `profile:health`** ni agenda; `profile:health` aparece explícitamente en `keysBlocked`.
- **Círculo cercano (`InnerCircleAlertPayload`):** recibe `alertStatus` (`SIMULATION_DRILL` o `ACTIVE_EMERGENCY`), `summary` y `location`. **No recibe `profile:health`** salvo que la usuaria lo autorice expresamente.

---

## 3. Modo Sandbox / Demo en 1 clic

### Qué hace la usuaria (o evaluador)
1. En **`/vault/guardian`**, sin necesidad de crear cuenta real ni ingresar datos personales, pulsa **Modo Demo** (o inicia Sandbox cuando la pantalla indica que no hay sesión activa).
2. Se activa un banner **MODO DEMO** con un **recorrido guiado de 3 pasos**:
   - **Paso 1 (Datos Demo):** explora la ficha médica ficticia (`O-`, alergias a Penicilina y Látex, autoinyector de Epinefrina), 2 pines de ubicación en Santiago (`Casa (Demo)` y `Comisaría cercana (Demo)`) y 3 eventos de horario con los 3 niveles de privacidad (`EMERGENCY_VISIBLE`, `TRUSTED_ONLY`, `PRIVATE`).
   - **Paso 2 (Permisos + AI):** revisa o modifica la matriz `permissions:guardian` y ejecuta el simulador de Guardian AI para ver cómo cada destinatario recibe un payload diferente.
   - **Paso 3 (Ver Impacto):** navega a **`/vault/impact`** para verificar en tiempo real el incremento de sesiones Sandbox, registros T3N KV y llaves leídas/bloqueadas.

### Qué ocurre por dentro (Backend / TEE)
- `POST /api/guardian/sandbox` invoca `startGuardianSandboxSession(kv)`:
  - Genera un DID aislado `did:t3n:sandbox_<24 hex>` y un `sessionToken` JWT efímero (guardado en `sessionStorage` por `saveSandboxSession`).
  - Precarga las 4 llaves del T3N KV Map con datos ficticios validados y la política `createRecommendedGuardianPermissions()`.
  - Incrementa `sandboxSessionsCount` para visibilidad en `/api/metrics/t3`.

### Qué recibe cada destinatario
- Ningún tercero real es contactado; todos los payloads se devuelven en la respuesta de simulación para inspección auditada.

---

## 4. Space Alerts (`/vault/spaces` y accesos rápidos en `/vault`)

### Qué hace la usuaria
1. En **`/vault/spaces`** crea o abre un Espacio (`PROTECTION`, `FAMILY`, `NEIGHBORS`, `CLUB_DAO` o `ENTERPRISE`).
2. Si es `OWNER` o `ADMIN`, en `SpaceAlertsPanel` puede activar con un clic los **presets recomendados** del tipo de Espacio (por ejemplo, `SOS Silencioso a Guardianas`, `Llegué bien`, `Alerta de Seguridad Barrial`, `Alerta de Seguridad en Terreno`) o crear reglas personalizadas (máximo 12 por Espacio) eligiendo título, severidad (`INFO`, `URGENT`, `CRITICAL`), audiencia (`ALL_MEMBERS` o `ADMINS_ONLY`), canal (`PUSH` o `WHATSAPP_AND_PUSH`) y pulsación sostenida (`requiresHold`).
3. Cualquier miembro verificado del Espacio puede disparar una alerta habilitada en modo **`SIMULATION`** o **`REAL`** desde `/vault/spaces` o desde el bloque de **Alertas Rápidas** en `/vault`, pudiendo adjuntar una nota y una evidencia cifrada existente (`evidenceRecordId`).

### Qué ocurre por dentro (Backend / TEE)
- `POST /api/spaces/:spaceId/alerts/:alertId/trigger`:
  - Invoca `t3.invokeAgentCommand` en TEE (`action: "space_alert_<key>"`) y registra la operación `INVOKE` y créditos en `T3TelemetryLog`.
  - En modo `REAL`, crea un `SpacePost` sellado en TEE (`CHECKIN`, `WHISTLEBLOW` confidencial en `ENTERPRISE` + `ADMINS_ONLY`, o `COMMUNITY_ALERT`), y en Espacios `PROTECTION` registra también un `EmergencyEvent`.

### Qué recibe cada destinatario
- **En `SIMULATION`:** solo la emisora ve confirmación y recibo TEE (`t3InvokeId`, `merkleRoot`); no se publican posts ni se envían avisos.
- **En `REAL`:**
  - Los miembros verificados del Espacio (filtrados por `ALL_MEMBERS` o solo `OWNER`/`ADMIN` si `ADMINS_ONLY`, excluyendo a la emisora) reciben notificación **Web Push (VAPID)** discreta y ven el post sellado en el mural del Espacio.
  - En Espacios `PROTECTION` con canal `WHATSAPP_AND_PUSH`, las guardianas verificadas reciben además el despacho por **WhatsApp Cloud API** (o `fallback` verificable).

---

## 5. Quick Exit (Salida rápida)

### Qué hace la usuaria
- En cualquier pantalla de la aplicación presiona la tecla **`Escape`**, o dentro de `/vault/*` pulsa el botón rojo **Salir rápido (Esc)** fijado en la barra superior (`QuickExitBar`).

### Qué ocurre por dentro (Frontend)
- `QuickExitListener` (montado globalmente en `apps/web/src/app/layout.tsx`) y `QuickExitBar` invocan `triggerQuickExit()` (`apps/web/src/lib/quick-exit.ts`):
  1. Ejecuta `window.sessionStorage.clear()`, eliminando al instante el token JWT efímero y los marcadores de sesión/sandbox en memoria del navegador.
  2. Ejecuta `window.location.replace(target)` hacia `NEXT_PUBLIC_QUICK_EXIT_URL` (por defecto `https://www.meteochile.gob.cl/`), reemplazando la entrada actual del historial de navegación.

### Qué recibe cada destinatario
- Ninguno. Es una medida local de protección física instantánea que no dispara alertas ni deja sesión activa.

---

## 6. Impacto y métricas TEE (`/vault/impact`)

### Qué hace la usuaria (o evaluador)
1. Accede a **`/vault/impact`** (directamente o desde el botón **Impacto** en `/vault` y `/vault/guardian`).
2. Consulta el tablero en vivo y puede refrescarlo manualmente con el botón de recarga (`GET /api/metrics/t3`).

### Qué ocurre por dentro (Backend / TEE)
- `GET /api/metrics/t3` agrega en paralelo:
  - Contadores de PostgreSQL: `uniqueDidsTotal` (`usersCount + verifiedGuardiansCount + spaceDidsCount + verifiedSpaceMembersCount`), `spacesCount`, `invocationsCount`, `sealedEvidencesCount`, `policiesDelegatedCount`, `totalTelemetryOps` y `totalCreditsConsumed`.
  - Estado del runtime TEE (`t3Runtime`) y ledger en vivo de Terminal 3 (`t3LiveLedger`: tokens disponibles, reservados y cargos reales en T3N).
  - Bloque `guardianMetrics`: `storageMode` (`TEE LIVE` o `LOCAL FALLBACK`), `sandboxSessionsCount`, conteo de registros T3N KV por las 4 llaves, total de despachos Guardian AI, llaves leídas vs. bloqueadas y tabla de auditoría reciente (`recentAuditLogs`).

### Qué recibe cada destinatario
- La página es de solo lectura y transparencia técnica; no expone PII ni contenido de las llaves privadas, solo métricas agregadas y metadatos de auditoría (qué llaves fueron compartidas o bloqueadas por política).

---

## 7. Checklist de pruebas manuales (Local o Producción)

Usa esta lista para validar el flujo completo de extremo a extremo:

- [ ] **Healthcheck API:** abrir `GET /health` y confirmar `status: "ok"`, `db: "connected"` y `t3Runtime.ready: true` (en `mock` o `live`).
- [ ] **Modo Sandbox en 1 clic:** ir a `/vault/guardian`, activar **Modo Demo**, verificar el badge `MODO DEMO`, el DID `did:t3n:sandbox_...` y que las pestañas **Salud**, **Ubicaciones** y **Horarios** muestren los datos precargados.
- [ ] **Mínimo privilegio en Guardian AI:** en `/vault/guardian` (pestaña **Guardian AI**), ejecutar una simulación seleccionando `hospital`, `police` e `inner_circle` con el preset recomendado y verificar que:
  - `hospital` incluye `profile:health` y `context:location_pins`.
  - `police` e `inner_circle` **no** incluyen `profile:health` (aparece bloqueada en la auditoría).
  - Ningún destinatario recibe el evento de horario con `privacyLevel: "PRIVATE"`.
- [ ] **Cambio dinámico de permisos:** activar o desactivar un flag en `permissions:guardian`, guardar (`PUT /api/guardian/kv`), volver a simular y confirmar que el cambio se refleja inmediatamente en los payloads y en `keysReadFromKv` / `keysDeniedByPolicy`.
- [ ] **Métricas TEE en `/vault/impact`:** abrir `/vault/impact`, refrescar y verificar que aumentaron `sandboxSessionsCount`, `kvRecordsCount.total`, `guardianDispatchesCount`, `totalKeysRead` y `totalKeysBlocked`, además de aparecer la entrada en `recentAuditLogs`.
- [ ] **Registro real + Bóveda (`/vault`):** crear una cuenta en `/` con alias, PIN normal y PIN de coacción distinto; en `/vault`, delegar política y disparar una emergencia en modo `SIMULATION` comprobando el recibo (`t3InvokeId` y `merkleRoot`).
- [ ] **Space Alerts (`/vault/spaces` y `/vault`):** crear un Espacio, activar al menos un preset en `SpaceAlertsPanel`, dispararlo en `SIMULATION` (sin notificar) y confirmar que aparece en los accesos rápidos de `/vault`.
- [ ] **Evidencia E2EE y verificación Zero-Knowledge:** en `/vault/evidence`, crear una bitácora cifrada en RAM, copiar su `SHA-256` o `Merkle Root` y validarlo sin sesión en `/verify`.
- [ ] **Quick Exit:** pulsar **Salir rápido (Esc)** o presionar la tecla `Escape`; verificar redirección inmediata a MeteoChile (o `NEXT_PUBLIC_QUICK_EXIT_URL`) y que al regresar a `/vault` la sesión haya sido limpiada.
