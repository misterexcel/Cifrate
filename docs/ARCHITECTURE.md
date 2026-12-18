# Arquitectura Técnica — Cifrate

Este documento describe la arquitectura real del monorepo **Cifrate** (`apps/web`, `apps/api`, `packages/shared` y `apps/api/prisma/schema.prisma`), detallando cómo se articulan **Terminal 3 TEE**, **T3N KV Map (`did:t3n`)**, **Guardian AI**, **Space Alerts**, **WhatsApp Cloud API / Web Push** y la telemetría verificable que alimenta `/vault/impact`.

---

## 1. Arquitectura general y flujo completo

El frontend nunca importa `@terminal3/t3n-sdk` ni manipula secretos de infraestructura. Toda interacción criptográfica con enclaves **Terminal 3** ocurre exclusivamente en `@cifrate/api` a través de `IT3Gateway` (`T3LiveGateway` en modo `live` o `T3MockGateway` en modo `mock`).

```mermaid
flowchart LR
    subgraph Web["Frontend — apps/web (Next.js App Router + PWA / Capacitor)"]
        UI_Vault["/vault & /vault/evidence\n(Bóveda, Pánico, E2EE en RAM)"]
        UI_Guardian["/vault/guardian\n(T3N KV, Permisos, Simulador, Sandbox 1-clic)"]
        UI_Spaces["/vault/spaces\n(Multi-Espacio + Space Alerts)"]
        UI_Impact["/vault/impact\n(Panel de Tracción y Telemetría TEE)"]
        UI_QuickExit["QuickExitBar / Esc\n(sessionStorage.clear + replace)"]
    end

    subgraph API["Backend — apps/api (Fastify 5 + Zod + JWT)"]
        R_Guardian["/api/guardian/*\n(sandbox, vault, kv, simulate)"]
        R_Spaces["/api/spaces/*\n(Espacios, VCs, Space Alerts)"]
        R_Emerg["/api/emergency/* & /api/journeys/*\n(Pánico, Políticas, Watchdog 15s)"]
        R_Metrics["GET /api/metrics/t3"]
        GuardianSvc["guardian-ai.service.ts\n(dispatchGuardianAlert\nMínimo privilegio + Fail-closed)"]
        KvSvc["t3n-kv.service.ts\n(T3nKvService + T3GatewayKvStore)"]
        T3Gw["IT3Gateway\n(T3LiveGateway / T3MockGateway)"]
        Notify["Despacho saliente\n(whatsapp.ts + push.ts VAPID)"]
    end

    subgraph T3N["Terminal 3 Network (TEE Enclave)"]
        T3_KV["T3N KV Map ('vault-kv')\nScoped por did:t3n::key"]
        T3_Contract["Contrato WASM\n(save-policy, trigger-emergency, seal-evidence)"]
        T3_Ledger["Ledger T3N\n(getBalance / getUsage)"]
    end

    subgraph DB["PostgreSQL + Prisma"]
        PG_Core["User, TrustedContact, AgentPolicy,\nSafeJourney, EmergencyEvent, EvidenceRecord"]
        PG_Spaces["Space, SpaceMember, SpaceInvite,\nSpacePost, SpaceAlertRule, PushSubscription"]
        PG_Tel["T3TelemetryLog\n(operation, mode, creditsConsumed)"]
    end

    subgraph Recipients["Destinatarios diferenciados"]
        Dest_Hosp["Hospital\n(profile:health + ubicaciones\nsi está autorizado)"]
        Dest_Pol["Policía\n(ubicación + resumen;\nsin salud salvo permiso explícito)"]
        Dest_Circle["Círculo cercano / Espacios\n(inner_circle, Push VAPID,\nWhatsApp Cloud API / fallback)"]
    end

    UI_Guardian --> R_Guardian
    UI_Spaces --> R_Spaces
    UI_Vault --> R_Emerg
    UI_Impact --> R_Metrics

    R_Guardian --> KvSvc
    R_Guardian --> GuardianSvc
    GuardianSvc --> KvSvc
    KvSvc --> T3Gw
    T3Gw --> T3_KV

    R_Spaces --> T3Gw
    R_Emerg --> T3Gw
    T3Gw --> T3_Contract

    R_Spaces --> PG_Spaces
    R_Spaces --> PG_Tel
    R_Emerg --> PG_Core
    R_Emerg --> PG_Tel

    GuardianSvc --> Dest_Hosp
    GuardianSvc --> Dest_Pol
    GuardianSvc --> Dest_Circle

    R_Spaces --> Notify
    R_Emerg --> Notify
    Notify --> Dest_Circle

    R_Metrics --> PG_Core
    R_Metrics --> PG_Spaces
    R_Metrics --> PG_Tel
    R_Metrics --> T3_Ledger
    R_Metrics --> GuardianSvc
    R_Metrics --> KvSvc
```

---

## 2. Módulos clave verificados en el código

### 2.1 Esquemas y persistencia en T3N KV Map (`did:t3n`)

- **Definición de contratos y validación:** `packages/shared/src/t3n-kv.ts`
- **Servicio de acceso tipado:** `apps/api/src/t3/t3n-kv.service.ts`

Cada usuaria identificada por un `did:t3n` válido (`/^did:t3n:[a-zA-Z0-9._:-]{6,128}$/`) dispone de **4 llaves JSON estructuradas** (`T3N_KV_KEYS`):

| Llave (`T3nKvKey`) | Tipo TypeScript | Contenido almacenado |
| :--- | :--- | :--- |
| `profile:health` | `ProfileHealthValue` | Grupo sanguíneo (`bloodType`), `allergies[]`, `criticalMedications[]`, `relevantConditions[]`, `medicalContact` opcional (`name`, `phone`, `relation`, `institution`), `notes` y `updatedAt`. |
| `context:location_pins` | `ContextLocationPinsValue` | Arreglo `pins[]` con `id`, `label`, `kind` (`SAFE_ZONE`, `HOME`, `WORK`, `FREQUENT`, `OTHER`), `coordinates` (`lat`, `lng`, `accuracyMeters`), `address` y `notes`. |
| `context:schedule` | `ContextScheduleValue` | Zona horaria (`timezone`) y `events[]` con `id`, `title`, `startsAt`, `endsAt`, `privacyLevel` (`PRIVATE`, `TRUSTED_ONLY`, `EMERGENCY_VISIBLE`), `locationLabel`, `source` (`MANUAL`, `ICS_IMPORT`, `CALENDAR_SYNC`) y `notes`. |
| `permissions:guardian` | `PermissionsGuardianValue` | Matriz booleana granular por grupo de destinatario (`police`, `hospital`, `innerCircle`) sobre las 3 llaves legibles (`GUARDIAN_DATA_KEYS`: `profile:health`, `context:location_pins`, `context:schedule`). |

**Cómo persiste `T3nKvService`:**
- Antes de escribir (`set`) y al leer (`get`), valida el `did:t3n` y el esquema JSON mediante `validateT3nKvValue` / `serializeT3nKvValue` / `deserializeT3nKvValue`.
- A través de `T3GatewayKvStore`:
  - Cuando `IT3Gateway.getStatus()` reporta `mode === "live"` y `ready === true`, opera en modo `t3n_tee`: invoca `gateway.kvGet` / `gateway.kvSet`, que leen y escriben en el mapa privado **`vault-kv`** de Terminal 3 usando la llave compuesta `${didT3n}::${key}` (`tenantClient.maps.entryGet` / `entrySet`).
  - Cuando opera en `T3_MODE="mock"` o el enclave no está listo, degrada de forma aislada a `InMemoryT3nKvStore` reportando `storageMode: "memory_fallback"`.
- Mantiene un índice interno (`savedRecordIndex`) que expone `getRecordsCounts()` por tipo de llave para telemetría en `/vault/impact`.

---

### 2.2 Motor Guardian AI y enrutamiento de mínimo privilegio

- **Lógica de enrutamiento:** `apps/api/src/guardian/guardian-ai.service.ts`
- **Sesiones demo aisladas:** `apps/api/src/guardian/guardian-sandbox.ts`
- **Tests automatizados:** `apps/api/src/guardian/guardian-ai.test.ts`
- **Rutas HTTP:** `apps/api/src/routes/guardian.ts`

La función principal `dispatchGuardianAlert(input, deps)` implementa cuatro garantías verificables de privacidad:

1. **Política *fail-closed* por defecto:** consulta primero `permissions:guardian`. Si la usuaria no configuró política, aplica `createDefaultGuardianPermissions()` (todos los flags en `false`), por lo que **ninguna llave privada se lee ni se comparte**.
2. **Lectura mínima en T3N KV:** calcula la unión de llaves autorizadas para los `recipients` solicitados (`police`, `hospital`, `inner_circle`). Si una llave no está autorizada para ningún destinatario de esa solicitud, **ni siquiera se lee** de `T3nKvService` (`kvService.getMany(didT3n, keysReadFromKv)`).
3. **Aislamiento de payloads por destinatario:**
   - **`hospital` (`HospitalAlertPayload`):** recibe `medicalProfile` (solo si `hospital["profile:health"] === true`), `relevantLocation` (`current` + `savedPins` si `context:location_pins` está autorizado) y `scheduleContext` filtrado.
   - **`police` (`PoliceAlertPayload`):** recibe `incidentSummary`, `location` y, únicamente si `police["profile:health"] === true`, incluye `authorizedMedicalProfile`. Con el preset recomendado (`createRecommendedGuardianPermissions`), policía **no recibe** datos médicos.
   - **`inner_circle` (`InnerCircleAlertPayload`):** recibe `alertStatus` (`ACTIVE_EMERGENCY` o `SIMULATION_DRILL`), `summary`, `location` y `authorizedMedicalProfile` solo bajo permiso explícito.
   - **Filtrado de agenda (`filterScheduleForRecipient`):** los eventos con `privacyLevel === "PRIVATE"` nunca se exponen; `hospital` y `police` solo ven `EMERGENCY_VISIBLE`, mientras que `inner_circle` puede ver `EMERGENCY_VISIBLE` y `TRUSTED_ONLY`.
4. **Auditoría estructurada (`GuardianDispatchAuditLog`):** cada despacho genera un `dispatchId` (`grd_...`) con `keysEvaluated`, `keysReadFromKv`, `keysDeniedByPolicy` y `recipientAudits[]` (`keysAuthorized`, `keysShared`, `keysBlocked`). Los últimos 200 registros se conservan en memoria para alimentar `getGuardianImpactSummary()` en `/api/metrics/t3`.

**Modo Sandbox (`startGuardianSandboxSession`):**
- `POST /api/guardian/sandbox` crea un DID temporal `did:t3n:sandbox_<hex>`, firma un JWT de sesión válido y precarga datos ficticios realistas en las 4 llaves del T3N KV Map usando `createRecommendedGuardianPermissions()` (hospital: salud + ubicaciones; policía e `inner_circle`: solo ubicaciones). Incrementa el contador `sandboxSessionsCount`.

---

### 2.3 Integración de Space Alerts y coexistencia con Guardian AI

- **Presets tipados por tipo de Espacio:** `packages/shared/src/space-alerts.ts` (`SPACE_ALERT_PRESETS`)
- **Modelo de datos:** `SpaceAlertRule` en `apps/api/prisma/schema.prisma`
- **Endpoints y despacho:** `apps/api/src/routes/spaces.ts` (`/api/spaces/quick-alerts`, `/api/spaces/:spaceId/alerts`, `/api/spaces/:spaceId/alerts/:alertId/trigger`)
- **Interfaz:** `apps/web/src/components/SpaceAlertsPanel.tsx` y accesos rápidos en `apps/web/src/app/vault/page.tsx`

Cada Espacio (`PROTECTION`, `FAMILY`, `NEIGHBORS`, `CLUB_DAO`, `ENTERPRISE`) puede configurar hasta **12 reglas `SpaceAlertRule`** con severidad (`INFO`, `URGENT`, `CRITICAL`), canal (`PUSH` o `WHATSAPP_AND_PUSH`), audiencia (`ALL_MEMBERS` o `ADMINS_ONLY`) y protección contra disparo accidental (`requiresHold`).

Al invocar `POST /api/spaces/:spaceId/alerts/:alertId/trigger`:
1. Se ejecuta `t3.invokeAgentCommand` en el enclave TEE (`action: "space_alert_<key>"`, `triggerSource: "SPACE_ALERT_<SPACE_TYPE>"`) y se registra el consumo de créditos en `T3TelemetryLog`.
2. Si `mode === "SIMULATION"`, retorna recibo TEE (`t3InvokeId`, `merkleRoot`) sin publicar ni notificar a terceros.
3. Si `mode === "REAL"`:
   - Publica un `SpacePost` sellado en TEE (`CHECKIN` si es `arrived_safe`, `WHISTLEBLOW` confidencial si es `ENTERPRISE` con `ADMINS_ONLY`, o `COMMUNITY_ALERT` en los demás casos), pudiendo vincular una `EvidenceRecord` cifrada.
   - Si el Espacio es `PROTECTION`, crea además un `EmergencyEvent` (`triggerSource: "SPACE_ALERT:<key>"`).
   - Notifica por **Web Push (VAPID)** a los miembros verificados según `audience`.
   - Si el Espacio es `PROTECTION` y `channel === "WHATSAPP_AND_PUSH"`, despacha alertas silenciosas vía `dispatchEmergencyWhatsAppAlerts` (**Meta WhatsApp Cloud API** o `fallback` verificable).

**Coexistencia entre Space Alerts y Guardian AI:**
- **Space Alerts** resuelve la **coordinación operativa de grupos y comunidades** (Espacios verificados con VCs, persistencia en PostgreSQL, mural sellado en TEE, Push VAPID y WhatsApp a guardianas).
- **Guardian AI** resuelve la **divulgación selectiva de contexto personal sensible** almacenado bajo `did:t3n` en el **T3N KV Map**, generando payloads diferenciados por destinatario externo/interno (`hospital`, `police`, `inner_circle`) con mínimo privilegio y auditoría de llaves leídas/bloqueadas.
- Ambos convergen sobre la misma identidad `did:t3n`, el mismo `IT3Gateway` y el mismo panel de métricas `/vault/impact`.

---

### 2.4 Telemetría verificable TEE y consumo de créditos (`/vault/impact`)

- **Endpoint:** `GET /api/metrics/t3` (`apps/api/src/routes/metrics.ts`)
- **Persistencia de créditos y operaciones:** tabla `T3TelemetryLog` (`operation`, `mode`, `creditsConsumed`, `t3ReferenceId`, `createdAt`) en PostgreSQL.

Cada operación ejecutada a través de `IT3Gateway` registra consumo de créditos en `T3TelemetryLog` (por ejemplo, en `T3LiveGateway`: `createIdentity` = `1.0`, `delegateEmergencyPolicy` = `1.2`, `issueGuardianCredential` = `1.5`, `invokeAgentCommand` = `2.0`, `sealEvidenceHash` = `2.5`).

`GET /api/metrics/t3` consolida en una sola respuesta (`T3MetricsResponse`):
1. **Contadores PostgreSQL:** `usersCount`, `verifiedGuardiansCount`, `spacesCount`, `spaceDidsCount`, `verifiedSpaceMembersCount`, `uniqueDidsTotal`, `sealedEvidencesCount`, `policiesDelegatedCount`, `invocationsCount`, `totalTelemetryOps` y `totalCreditsConsumed`.
2. **Estado del runtime TEE (`t3Runtime`):** `mode` (`live`/`mock`), `env`, `wasmLoaded`, `trustAnchorVerified`, `ready`, `tenantDid`.
3. **Ledger en vivo de Terminal 3 (`t3LiveLedger`):** consultado directamente en T3N mediante `t3.getLiveLedgerSummary()` (`availableTokens`, `reservedTokens`, `chargeTxCount`, `totalChargedTokens`, `creditExhausted`).
4. **Métricas de T3N KV & Guardian AI (`guardianMetrics`):** `storageMode`, `sandboxSessionsCount`, `kvRecordsCount` desglosado por las 4 llaves, `guardianDispatchesCount`, `totalKeysRead`, `totalKeysBlocked`, `byRecipient` y los últimos 20 `recentAuditLogs`.

---

## 3. Catálogo de endpoints de la API

Todos los endpoints están registrados en `apps/api/src/server.ts`. Los protegidos requieren cabecera `Authorization: Bearer <JWT>` validada por `requireAuth`.

### Salud y telemetría

| Método | Ruta | Auth | Propósito |
| :--- | :--- | :--- | :--- |
| `GET` | `/health` | Pública | Estado de la API, conectividad PostgreSQL y runtime `T3Gateway`. |
| `GET` | `/api/metrics/t3` | Pública | Métricas consolidadas TEE, DIDs únicos, créditos, ledger T3N y auditoría Guardian AI. |

### Autenticación, identidad `did:t3n` y camuflaje (`auth.ts`)

| Método | Ruta | Auth | Propósito |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/auth/register-did` | Pública | Provisiona un `did:t3n`, guarda hashes `scrypt` de PIN normal y de coacción y retorna JWT. |
| `POST` | `/api/auth/unlock` | Pública | Desbloqueo con PIN normal (`mode: "normal"`) o PIN de coacción (`mode: "decoy"`, disparando alerta silenciosa `REAL`). |
| `GET` | `/api/auth/me` | JWT | Perfil de la usuaria autenticada, camuflaje, conteo de guardianas y estado de Google OIDC. |
| `POST` | `/api/auth/google` | Pública | Inicio de sesión o registro mediante ID Token de Google OIDC. |
| `POST` | `/api/auth/link-google` | JWT | Vincula cuenta de Google (almacenando solo hashes SHA-256 y correo enmascarado). |
| `DELETE` | `/api/auth/link-google` | JWT | Desvincula cuenta de Google del `did:t3n`. |
| `PATCH` | `/api/auth/camouflage` | JWT | Actualiza el preset de camuflaje (`NONE`, `CLIMA_SANTIAGO`, `CALCULADORA`). |

### Guardian AI y T3N KV Map (`guardian.ts`)

| Método | Ruta | Auth | Propósito |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/guardian/sandbox` | Pública | Inicia una sesión aislada en **Modo Demo / Sandbox** en 1 clic y precarga las 4 llaves en T3N KV. |
| `GET` | `/api/guardian/vault` | JWT | Recupera `profile:health`, `context:location_pins`, `context:schedule`, `permissions:guardian` y `storageMode`. |
| `PUT` | `/api/guardian/kv` | JWT | Valida y guarda una llave estructurada del T3N KV Map para el `did:t3n` autenticado. |
| `POST` | `/api/guardian/simulate` | JWT | Ejecuta `dispatchGuardianAlert` y devuelve payloads diferenciados por destinatario + `auditLog`. |

### Emergencias, políticas delegadas y trayectos (`emergency.ts`, `journeys.ts`)

| Método | Ruta | Auth | Propósito |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/emergency/overview` | JWT | Política delegada activa, últimos eventos de emergencia (excluyendo `isDuress`) y modo WhatsApp. |
| `POST` | `/api/emergency/policy` | JWT | Delega política de acciones permitidas en T3N (`save-policy` + `fanOutGrant`). |
| `POST` | `/api/emergency/trigger` | JWT | Invoca `trigger-emergency` en TEE (`SIMULATION` o `REAL`) y despacha WhatsApp a guardianas en modo `REAL`. |
| `GET` | `/api/journeys/active` | JWT | Trayecto *Acompáñame* activo e historial reciente. |
| `POST` | `/api/journeys/start` | JWT | Inicia un trayecto vigilado (15, 30 o 60 min), opcionalmente vinculado a un Espacio. |
| `POST` | `/api/journeys/:id/checkin` | JWT | Cierra el trayecto con PIN normal (`COMPLETED_SAFE`) o escala silenciosamente ante PIN de coacción (`ESCALATED_DURESS`). |
| `POST` | `/api/journeys/:id/extend` | JWT | Extiende la ventana de vencimiento del trayecto activo (+15 o +30 min). |
| `POST` | `/api/journeys/:id/cancel` | JWT | Cancela el trayecto activo. |

### Círculo de protección personal (`circle.ts`)

| Método | Ruta | Auth | Propósito |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/circle` | JWT | Lista contactos de confianza (`INVITED`, `VERIFIED`, `REVOKED`) con teléfono enmascarado. |
| `POST` | `/api/circle/invite` | JWT | Genera enlace de invitación de un solo uso y cifra el teléfono opcional en AES-256-GCM. |
| `GET` | `/api/circle/invite-preview` | Pública | Previsualiza alias del titular y expiración del token de invitación. |
| `POST` | `/api/circle/accept` | Pública | Acepta la invitación, crea `did:t3n` de guardiana y emite VC `GUARDIANA_AUTORIZADA`. |
| `PATCH` | `/api/circle/:contactId/phone` | JWT | Actualiza o elimina el teléfono cifrado de una guardiana. |
| `DELETE` | `/api/circle/:contactId` | JWT | Revoca un contacto de confianza. |

### Bóveda forense E2EE (`evidence.ts`)

| Método | Ruta | Auth | Propósito |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/evidence/verify` | Pública | Verificación Zero-Knowledge de un sello TEE por `sha256` o `merkleRoot`. |
| `GET` | `/api/evidence` | JWT | Lista registros de evidencia sellados del usuario. |
| `GET` | `/api/evidence/:id/blob` | JWT | Descarga el blob cifrado `.enc` opaco (`ciphertextBase64`, `ivBase64`) para descifrado local en RAM. |
| `POST` | `/api/evidence/seal` | JWT | Persiste blob cifrado AES-256-GCM y sella su hash SHA-256 en el enclave TEE (`seal-evidence`). |

### Ecosistema Multi-Espacio, VCs y Space Alerts (`spaces.ts`)

| Método | Ruta | Auth | Propósito |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/spaces` | JWT | Lista Espacios propios o donde el usuario es miembro verificado. |
| `POST` | `/api/spaces` | JWT | Crea un nuevo Espacio y provisiona su `spaceDidT3n` emisor de VCs. |
| `GET` | `/api/spaces/quick-alerts` | JWT | Devuelve alertas rápidas activas de todos los Espacios accesibles del usuario. |
| `GET` | `/api/spaces/join-preview` | Pública | Previsualiza metadatos de un Espacio antes de unirse por código/QR. |
| `POST` | `/api/spaces/join` | Pública / JWT | Une a un miembro a un Espacio, emite su VC de rol y opcionalmente crea cuenta en 1 paso. |
| `GET` | `/api/spaces/my-credentials` | JWT | Wallet de Verifiable Credentials emitidas al usuario. |
| `GET` | `/api/spaces/verify-credential` | Pública | Verifica una VC por `vcReceiptId` o resuelve un `spaceDidT3n` en modo Zero-Knowledge. |
| `GET` | `/api/spaces/:spaceId` | JWT | Detalle del Espacio: miembros, invitaciones, publicaciones y `alertRules`. |
| `PATCH` | `/api/spaces/:spaceId` | JWT (`OWNER`) | Edita nombre, descripción o límite `maxMembers` del Espacio. |
| `DELETE` | `/api/spaces/:spaceId` | JWT (`OWNER`) | Elimina un Espacio no primario. |
| `POST` | `/api/spaces/:spaceId/transfer-owner` | JWT (`OWNER`) | Transfiere la propiedad `OWNER` a un `ADMIN` verificado. |
| `POST` | `/api/spaces/:spaceId/invites` | JWT (`OWNER`/`ADMIN`) | Genera código/QR de invitación de un uso o reutilizable. |
| `DELETE` | `/api/spaces/:spaceId/invites/:inviteId` | JWT (`OWNER`/`ADMIN`) | Revoca una invitación o QR comprometido. |
| `PATCH` | `/api/spaces/:spaceId/members/:memberId/role` | JWT (`OWNER`) | Promueve o degrada un miembro entre `ADMIN` y `MEMBER`. |
| `DELETE` | `/api/spaces/:spaceId/members/:memberId` | JWT (`OWNER`/`ADMIN`) | Revoca la membresía de un participante. |
| `POST` | `/api/spaces/:spaceId/posts` | JWT | Crea publicación (`ANNOUNCEMENT`, `CHECKIN`, `COMMUNITY_ALERT`, `MINUTES`, `POLL`, `WHISTLEBLOW`) con sellado TEE opcional. |
| `POST` | `/api/spaces/:spaceId/posts/:postId/vote` | JWT | Registra voto en una encuesta (`POLL`) del Espacio. |
| `PATCH` | `/api/spaces/:spaceId/posts/:postId/case` | JWT (`OWNER`/`ADMIN`) | Actualiza estado (`RECEIVED` → `IN_REVIEW` → `RESOLVED`) de un reporte `WHISTLEBLOW` con sellado TEE. |
| `POST` | `/api/spaces/:spaceId/alerts` | JWT (`OWNER`/`ADMIN`) | Crea una o varias `SpaceAlertRule` (presets o personalizadas, máx. 12). |
| `PATCH` | `/api/spaces/:spaceId/alerts/:alertId` | JWT (`OWNER`/`ADMIN`) | Edita o activa/desactiva una regla de Space Alert. |
| `DELETE` | `/api/spaces/:spaceId/alerts/:alertId` | JWT (`OWNER`/`ADMIN`) | Elimina una regla de Space Alert. |
| `POST` | `/api/spaces/:spaceId/alerts/:alertId/trigger` | JWT | Dispara una Space Alert (`SIMULATION` o `REAL`), sella en TEE y notifica por Push y/o WhatsApp. |

### Notificaciones Web Push (`push.ts`)

| Método | Ruta | Auth | Propósito |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/push/public-key` | Pública | Retorna la clave pública VAPID y si Push está habilitado. |
| `GET` | `/api/push/status` | JWT | Indica si el usuario tiene dispositivos suscritos. |
| `POST` | `/api/push/subscribe` | JWT | Registra una suscripción Push (`endpoint`, `p256dh`, `auth`). |
| `DELETE` | `/api/push/subscribe` | JWT | Elimina suscripción(es) Push del usuario. |
| `POST` | `/api/push/test` | JWT | Envía una notificación Push discreta de prueba a los dispositivos suscritos. |
