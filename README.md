# Cifrate — Sovereign Circles Ecosystem, Coercion-Resistant Safety & E2EE Forensic Vault on Terminal 3 TEE

> **Hackathon:** Terminal 3 Build+Scale Agent Micro Grant (DoraHacks — deadline Dec 24, 2026)  
> **Live Web / PWA Demo:** https://cifrate-nu.vercel.app  
> **Public Zero-Knowledge Verifier:** https://cifrate-nu.vercel.app/verify  
> **Live T3N Metrics Dashboard:** https://cifrate-nu.vercel.app/vault/impact  
> **API Healthcheck (`T3N Testnet` live):** https://cifrate-api.onrender.com/health  
> **Architecture Spec:** [`ARCHITECTURE_AND_PLAN.md`](./ARCHITECTURE_AND_PLAN.md)

---

## English Overview (For Global Users & Hackathon Judges)

**Cifrate** is a mobile-first **Sovereign Circles & Confidential Forensics Ecosystem** built in Santiago, Chile for the world (`ES / EN` auto-detection based on browser locale, with `CL` `1455/133/134/149` and `Global` `911/112/988/116006` emergency helplines).

Using a single **`did:t3n`** sovereign identity (created passwordlessly or linked optionally with Google OIDC), users can manage multiple verified spaces and protect evidence inside **Terminal 3 (`T3N`) hardware TEE enclaves**:

* **Personal Protection (Flagship):** Optional disguise (`Clima Santiago` via Open-Meteo or functional `Calculator`), `Quick Exit` (`Esc`), **Normal vs. Duress PIN** (`scrypt`-hashed; Duress shows a harmless decoy screen while silently triggering `REAL` TEE escalation + WhatsApp alerts), monitored **Accompany Me** journeys (15/30/60 min with 15s server watchdog), and in-RAM E2EE evidence capture.
* **Multi-Space Ecosystem (`/vault/spaces`, `/join`, & `/vault/credentials`):**
  * **Protection (`max 5`):** 1-use invites + `GUARDIANA_AUTORIZADA` VCs.
  * **Family & Friends (`max 15`):** `MIEMBRO_FAMILIA` VCs + one-tap `"Arrived safely"` check-ins.
  * **Neighbors & Communities (`max 100`):** Reusable group **QR codes** (generated 100% locally) + `VECINO_VERIFICADO` VCs + TEE-sealed community alerts.
  * **Sports Clubs & DAOs (`max 250`):** Reusable group QR + `SOCIO_CLUB_DAO` VCs + official notices, TEE-sealed meeting minutes, and verifiable polls.
  * **Enterprise & Compliance (`max 500`):** Every Space provisions its own **Sovereign Space DID (`spaceDidT3n`)** as VC issuer (`COLABORADOR_VERIFICADO`), combining **Zero-Knowledge Anonymous Whistleblowing** (`WHISTLEBLOW`, ref. Ley Karin — visible only to `OWNER`/`ADMIN`, stripping `authorUserId` from DB while proving membership via TEE) with a TEE-sealed **Case Management Tray** (`RECEIVED` → `IN_REVIEW` → `RESOLVED`), field check-ins, and `ADMIN` role management.
* **Full `OWNER` Space Governance (`/vault/spaces` & `/join`):** `OWNER`s can edit Space metadata & capacity limits (`PATCH /api/spaces/:spaceId`), revoke compromised QRs/invites with one click, search/filter verified members, transfer `OWNER` ownership to an `ADMIN`, or safely delete non-primary Spaces. In `/join`, QR invitees can optionally create a PIN-protected Cifrate account in **1 step** to jump straight into their Space and VC Wallet.
* **Verifiable Credential Wallet (`/vault/credentials`) & Public VC/Space DID Verifier (`/verify`):** Users can view their `did:t3n` and Space VCs with scannable verification QR codes, and any third party can validate VCs (`VERIFIED` / `REVOKED`) or resolve a `spaceDidT3n` publicly in Zero-Knowledge mode.
* **Discreet Web Push Notifications (`VAPID` + PWA Service Worker):** Instant lock-screen-safe alerts for `REAL`/`DURESS` emergencies, `JOURNEY_TIMEOUT` escalations, confidential whistleblows (`OWNER`/`ADMIN` only), neighbor alerts, and family check-ins, configurable in `/vault/settings`.
* **100% Bilingual Vault (`ES / EN`):** Auto-detected browser localization with persistent `ES / EN` & `CL / Global` selectors across the landing page, legal pages, `/verify`, `/join`, and every Vault screen.
* **Forensic E2EE Vault & `/verify`:** Audio, photo (`saveToGallery: false` on Android Capacitor), and incident logs encrypted in **browser RAM (`AES-256-GCM`)**, persisted as opaque `BYTEA` `.enc` blobs in PostgreSQL, exportable as **printable PDF + verifiable JSON** certificates, decryptable locally in RAM, and publicly verifiable without login at **`/verify`**.
* **2-Minute Guided Drill (`/vault/drill`):** Safe `SIMULATION`-mode walkthrough executing real T3N `createIdentity`, `fanOutGrant`, `invoke()`, `sealEvidenceHash`, and `/api/evidence/verify` without alerting real contacts.

---

## 1. Integración Verificable con Terminal 3 (`T3N Testnet`)

Todo `@terminal3/t3n-sdk` está estrictamente aislado en el backend Node ESM (`apps/api/src/t3/t3-live-gateway.ts`); el frontend Web/Capacitor nunca importa el SDK ni expone llaves privadas.

| Capacidad | Implementación real en T3N | Impacto en tracción T3 |
| :--- | :--- | :--- |
| **Identidad Soberana (`did:t3n`)** | `createIdentity` provisiona un `did:t3n` real en T3N vía `handshake()` + `authenticate()` con llave efímera en RAM (destruida con `fill(0)` + `signOut()`). Cada Espacio provisiona además su propio **`spaceDidT3n`** emisor de VCs. | **Efecto multiplicador 4x–500x:** 1 usuario + guardianas + Espacios soberanos (Familia, Vecinos, Clubes/DAOs, Empresas). |
| **Ecosistema Multi-Espacio + Wallet VC** | `Space`, `SpaceMember`, `SpaceInvite` y `SpacePost` permiten crear y unirse vía **QR grupal offline (`/join`)** emitiendo VCs por rol (`T3 Verify`), gestionadas en **`/vault/credentials`** con QR verificable en **`/verify?tab=credential`**. | Incorporación masiva de socios, vecinos y colaboradores con DIDs y VCs reales en T3N. |
| **Contrato TEE en Rust (WASM)** | `contracts/cifrate-safety-tee` (`v0.1.0`) desplegado en T3N Testnet con funciones `save-policy`, `trigger-emergency` y `seal-evidence`. | Ejecución verificable en enclave TDX / SEV-SNP con consumo real de créditos. |
| **Agente Delegado (`Agent Command`)** | `updateMemberDelegation` con `fanOutGrant` autoriza al agente a invocar acciones en modos `SIMULATION`, `REAL` y `DURESS`, además de actas, alertas barriales y votaciones en Espacios. | Pruebas seguras en vivo (`SIMULATION`) y **Simulacro Guiado (2 min)** sin falsas alarmas. |
| **Bóveda Forense E2EE + `/verify`** | Cifrado **AES-256-GCM** y **SHA-256** en RAM antes de enviar; persistencia opaca `BYTEA` en PostgreSQL + descarga `.enc` + descifrado pericial local en RAM + verificador público Zero-Knowledge en `/verify`. | Custodia persistente entre redeploys + certificado pericial PDF/JSON. |
| **Telemetría en Vivo** | `/api/metrics/t3` y `/vault/impact` consultan `getBalance()` y `getUsage()` directamente en T3N junto a los contadores de PostgreSQL (incluyendo Espacios y miembros VC). | Visibilidad directa de DIDs únicos, operaciones y saldo/cargos T3N. |

---

## 2. Seguridad Física, Camuflaje Opcional, WhatsApp Híbrido e i18n (`ES / EN`)

* **Landing Editorial Bilingüe (`/`) + Camuflaje Opcional (`/vault/settings`):** `/` detecta automáticamente el idioma del navegador (`es*` → Español por defecto; otros idiomas → Inglés por defecto) con selector manual `ES | EN` en toda la app. Desde `/vault/settings`, cada usuario puede activar `NONE`, `CLIMA_SANTIAGO` (Open-Meteo en vivo) o `CALCULADORA`.
* **Líneas de Emergencia Regionales (`CL / Global`):** Acceso en 1 toque a `1455` (SernamEG), `133` (Carabineros), `134` (PDI) y `149` (Fono Familia) en Chile, o preset Global (`911`, `112`, `988`, `116006`) con selector `CL | Global`.
* **Salida Rápida (`Quick Exit`):** Botón flotante y tecla `Escape` limpian la sesión en memoria y redirigen con `window.location.replace('https://www.meteochile.gob.cl/')`.
* **PIN Normal vs. PIN de Coacción (`DURESS`):** Almacenados únicamente como hash `scrypt`. El PIN de coacción simula una pantalla inofensiva mientras dispara silenciosamente `trigger-emergency` en modo `REAL` (`isDuress: true`).
* **WhatsApp Híbrido (`/vault/circle` & `/invite`):**
  * **Invitaciones 1-toque `wa.me`** con mensaje neutro/seguro.
  * **Teléfonos Zero-Plaintext** cifrados en servidor con **AES-256-GCM** (`phoneCiphertext`, `phoneHash`, `phoneMasked`).
  * **Despacho silencioso** vía **Meta WhatsApp Cloud API** (o modo `fallback` verificable) ante eventos `REAL`, `DURESS` o expiración de **Acompáñame**.
* **Páginas Legales Públicas:** [`/privacy`](https://cifrate-nu.vercel.app/privacy) y [`/terms`](https://cifrate-nu.vercel.app/terms) bilingües (`ES / EN`) detallando la arquitectura Zero-Plaintext (Ley 19.628 / 21.719 Chile y GDPR).

---

## 3. Bóveda Forense Avanzada, Descifrado Pericial y `/verify`

* **Captura en RAM (`/vault/evidence`):** Grabación de audio 1 toque con temporizador `MM:SS`, cámara nativa (`saveToGallery: false` en Android) y **Bitácora de Incidentes E2EE** con GPS aproximado opcional.
* **Persistencia E2EE Híbrida (`BYTEA` en PostgreSQL):** Los blobs `.enc` (hasta `8 MB`) se guardan cifrados en PostgreSQL (`encryptedBlob`) para sobrevivir reinicios en Render, con descarga verificada vía `GET /api/evidence/:id/blob`.
* **Descifrado Pericial Local (100% en RAM):** Herramienta integrada en `/vault/evidence` que carga el `.json` de certificado y el `.enc` (de la bóveda o disco local) y descifra audio, foto o bitácora directamente en el navegador, con botón **Limpiar de RAM**.
* **Certificados Periciales (PDF + JSON) y Verificador `/verify`:** Exportación lista para peritaje (ref. Ley 21.675 Chile) y validación pública Zero-Knowledge por `SHA-256`, `Merkle Root`, `.json` o `.enc` local sin subir el archivo.

---

## 4. Estructura del Monorepo

```text
Cifrate/
├── .github/workflows/ci.yml        # CI automático (shared, prisma, typecheck, tests, build:web)
├── packages/shared/                # DTOs compartidos y líneas de emergencia (CL + Global)
├── apps/api/                       # Backend Fastify (Node ESM) + Prisma + T3Gateway + Watchdog + WhatsApp
│   ├── Dockerfile                  # Imagen multi-stage Debian slim (Prisma + WASM T3N)
│   ├── prisma/schema.prisma        # Modelos Zero-Plaintext (User, Space*, PushSubscription, EvidenceRecord)
│   ├── src/routes/push.ts          # Notificaciones Web Push discretas vía VAPID
│   └── src/lib/crypto.test.ts      # Suite de tests unitarios/integración (node:test)
├── apps/web/                       # Next.js App Router (output: 'export') + PWA + Capacitor 7 Android
│   ├── src/app/vault/spaces/       # Ecosistema Multi-Espacio (5 plantillas incl. ENTERPRISE) + QR offline
│   ├── src/app/vault/credentials/  # Wallet de Verifiable Credentials con QR verificable en T3N
│   ├── src/app/join/               # Onboarding grupal por enlace/QR (/join?code=...)
│   ├── src/app/verify/             # Verificador público Zero-Knowledge (Sellos TEE + VCs / Space DIDs)
│   ├── src/app/vault/drill/        # Simulacro Guiado de 2 minutos (/vault/drill)
│   ├── src/app/privacy & terms/    # Páginas legales bilingües (/privacy y /terms)
│   └── android/                    # Proyecto Android Gradle (cifrate-v3.1-debug.apk)
├── contracts/cifrate-safety-tee/   # Contrato Rust WASM (wasm32-wasip2) para enclave T3N
├── docker-compose.yml              # PostgreSQL 16 local (puerto 5433)
└── render.yaml                     # Blueprint de despliegue público (DB + API Docker + Web Static)
```

---

## 5. Ejecución Local y Tests (Desarrollo)

```powershell
# 1. Instalar dependencias de todos los workspaces
npm install

# 2. Levantar PostgreSQL local
npm run db:up

# 3. Configurar variables de entorno
copy apps\api\.env.example apps\api\.env
copy apps\web\.env.example apps\web\.env.local

# 4. Compilar paquete compartido, generar cliente Prisma y aplicar migraciones
npm run build:shared
npm run db:generate
npm run db:migrate

# 5. Ejecutar validaciones, tests y build web
npm run typecheck
npm test
npm run build:web

# 6. Levantar API (:4000) y Web (:3000) en paralelo
npm run dev
```

---

## 6. Guía Rápida para Evaluadores / Jueces (DoraHacks)

1. **Onboarding & Simulacro Guiado (`/vault/drill`):** Entra desde `/` creando un `did:t3n` (o con Google OIDC) y ejecuta el **Simulacro Guiado de 2 min** (4 pasos en modo `SIMULATION` sin disparar alertas reales).
2. **Ecosistema Multi-Espacio + Admin `OWNER` + Wallet VC (`/vault/spaces` → `/join` → `/vault/credentials`):** Crea un espacio **Familia**, **Vecinos**, **Club/DAO** o **Empresas / Cumplimiento** (con denuncias confidenciales `WHISTLEBLOW`, bandeja de estados `RECEIVED`/`IN_REVIEW`/`RESOLVED` sellada en TEE, buscador de miembros y panel **Administrar Espacio** para `OWNER`), genera un **QR grupal**, únete creando cuenta opcional en 1 paso desde `/join` y valida cualquier VC o `spaceDidT3n` en **`/verify?tab=credential`**.
3. **Círculo de Protección + WhatsApp (`/vault/circle` → `/invite`):** Invita guardianas con enlace 1-toque `wa.me` y teléfono cifrado AES-256-GCM.
4. **Acompáñame & PIN de Coacción (`/vault/journey`):** Prueba cerrar un trayecto con PIN normal vs. PIN de coacción (`DURESS`) y revisa el escalamiento automático del *watchdog* (`journey-watchdog.ts`).
5. **Bóveda Forense + Descifrado RAM + `/verify`:** Registra una bitácora o audio en RAM (`/vault/evidence`), exporta **PDF / JSON**, descárgalo en `.enc`, descífralo en RAM y compruébalo en **`/verify`**.
6. **Dashboard de Tracción (`/vault/impact`) y Web Push (`/vault/settings`):** Audita en vivo `did:t3n` únicos (incluyendo `spaceDidsCount`), Espacios, invocaciones, saldo T3N y activa notificaciones Push discretas vía VAPID.

---

## 7. Móvil: iPhone (iOS PWA) y APK Android (`Capacitor 7`)

* **iPhone (Safari PWA):** Abre `https://cifrate-nu.vercel.app` → *Compartir* → *Agregar a inicio* (sin historial en App Store; incluye soporte Web Push PWA en iOS 16.4+).
* **Android APK (`cifrate-v3.1-debug.apk`):** `10,261,317` bytes · `SHA-256`: `6C7F1E6528AAAF2E9E3E70AB6972F98DB190F095B05B26FC46D2924E6AAC621F`. Integra `@capacitor/camera` (`saveToGallery: false`), `@capacitor/geolocation` y `@capacitor/haptics`.

```powershell
$env:NEXT_PUBLIC_API_URL = "https://cifrate-api.onrender.com"
npm run build:apk-prep

$env:JAVA_HOME = "C:\Program Files\Android\Android Studio\jbr"
cd apps\web\android
.\gradlew.bat assembleDebug --no-daemon
```

---

## 8. Roadmap Próxima Etapa (Bloque 5.4 — Activación Comercial WhatsApp Live)

* **Meta WhatsApp Cloud API Live (Producción abierta):** activación con eSIM prepago chilena (`+56 9`) dedicada, aprobación de plantilla oficial `cifrate_alerta_emergencia`, token permanente de System User en Meta Business y cambio de estado de la App de Meta a **Live / En producción**.
* **Publicación Release `v3.1.0` en GitHub:** adjuntar `cifrate-v3.1-debug.apk` al Release `v3.1.0` en GitHub y activar las variables `VAPID_PUBLIC_KEY` / `VAPID_PRIVATE_KEY` en Render.
