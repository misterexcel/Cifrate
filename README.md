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
* **Multi-Space Ecosystem (`/vault/spaces` & `/join`):**
  * **Protection (`max 5`):** 1-use invites + `GUARDIANA_AUTORIZADA` VCs.
  * **Family & Friends (`max 15`):** `MIEMBRO_FAMILIA` VCs + one-tap `"Arrived safely"` check-ins.
  * **Neighbors & Communities (`max 100`):** Reusable group **QR codes** (generated 100% locally) + `VECINO_VERIFICADO` VCs + TEE-sealed community alerts.
  * **Sports Clubs & DAOs (`max 250`):** Reusable group QR + `SOCIO_CLUB_DAO` VCs + official notices, TEE-sealed meeting minutes, and verifiable polls.
* **Forensic E2EE Vault & `/verify`:** Audio, photo (`saveToGallery: false` on Android Capacitor), and incident logs encrypted in **browser RAM (`AES-256-GCM`)**, persisted as opaque `BYTEA` `.enc` blobs in PostgreSQL, exportable as **printable PDF + verifiable JSON** certificates, decryptable locally in RAM, and publicly verifiable without login at **`/verify`**.
* **2-Minute Guided Drill (`/vault/drill`):** Safe `SIMULATION`-mode walkthrough executing real T3N `createIdentity`, `fanOutGrant`, `invoke()`, `sealEvidenceHash`, and `/api/evidence/verify` without alerting real contacts.

---

## 1. Integración Verificable con Terminal 3 (`T3N Testnet`)

Todo `@terminal3/t3n-sdk` está estrictamente aislado en el backend Node ESM (`apps/api/src/t3/t3-live-gateway.ts`); el frontend Web/Capacitor nunca importa el SDK ni expone llaves privadas.

| Capacidad | Implementación real en T3N | Impacto en tracción T3 |
| :--- | :--- | :--- |
| **Identidad Soberana (`did:t3n`)** | `createIdentity` provisiona un `did:t3n` real en T3N vía `handshake()` + `authenticate()` con llave efímera en RAM (destruida con `fill(0)` + `signOut()`). Soporta creación con PINs o acceso/vinculación opcional vía **Google OIDC** (almacenando solo hashes SHA-256). | **Efecto multiplicador 4x–250x:** 1 usuario + guardianas + miembros de Espacios (Familia, Vecinos, Clubes/DAOs). |
| **Ecosistema Multi-Espacio + QR** | `Space`, `SpaceMember`, `SpaceInvite` y `SpacePost` permiten crear y unirse vía **QR grupal offline (`/join`)** vinculando un `did:t3n` existente o creando uno nuevo + emitiendo VCs por rol (`T3 Verify`). | Incorporación masiva de socios/vecinos con DIDs y VCs reales en T3N. |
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
│   ├── prisma/schema.prisma        # Modelos Zero-Plaintext (User, TrustedContact, Space*, EvidenceRecord, etc.)
│   └── src/lib/crypto.test.ts      # Suite de tests unitarios/integración (node:test)
├── apps/web/                       # Next.js App Router (output: 'export') + PWA + Capacitor 7 Android
│   ├── src/app/vault/spaces/       # Ecosistema Multi-Espacio + QR offline + votaciones/actas TEE
│   ├── src/app/join/               # Onboarding grupal por enlace/QR (/join?code=...)
│   ├── src/app/verify/             # Verificador público Zero-Knowledge (/verify)
│   ├── src/app/vault/drill/        # Simulacro Guiado de 2 minutos (/vault/drill)
│   ├── src/app/privacy & terms/    # Páginas legales bilingües (/privacy y /terms)
│   └── android/                    # Proyecto Android Gradle (cifrate-v2.0-debug.apk)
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
2. **Ecosistema Multi-Espacio + QR (`/vault/spaces` → `/join`):** Crea un espacio **Familia**, **Vecinos** o **Club/DAO**, genera un **código QR grupal** y ábrelo en otra pestaña para emitir nuevas identidades `did:t3n` + credenciales `T3 Verify` en segundos.
3. **Círculo de Protección + WhatsApp (`/vault/circle` → `/invite`):** Invita guardianas con enlace 1-toque `wa.me` y teléfono cifrado AES-256-GCM.
4. **Acompáñame & PIN de Coacción (`/vault/journey`):** Prueba cerrar un trayecto con PIN normal vs. PIN de coacción (`DURESS`) y revisa el escalamiento automático del *watchdog* (`journey-watchdog.ts`).
5. **Bóveda Forense + Descifrado RAM + `/verify`:** Registra una bitácora o audio en RAM (`/vault/evidence`), exporta **PDF / JSON**, descárgalo en `.enc`, descífralo en RAM y compruébalo en **`/verify`**.
6. **Dashboard de Tracción (`/vault/impact`):** Audita en vivo `did:t3n` únicos, Espacios, invocaciones, evidencias selladas y saldo/cargos reales del ledger T3N.

---

## 7. Móvil: iPhone (iOS PWA) y APK Android (`Capacitor 7`)

* **iPhone (Safari PWA):** Abre `https://cifrate-nu.vercel.app` → *Compartir* → *Agregar a inicio* (sin historial en App Store).
* **Android APK (`cifrate-v2.0-debug.apk`):** Integra `@capacitor/camera` (`saveToGallery: false`), `@capacitor/geolocation` y `@capacitor/haptics`.

```powershell
$env:NEXT_PUBLIC_API_URL = "https://cifrate-api.onrender.com"
npm run build:apk-prep

$env:JAVA_HOME = "C:\Program Files\Android\Android Studio\jbr"
cd apps\web\android
.\gradlew.bat assembleDebug --no-daemon
```

---

## 8. Roadmap Próxima Etapa (Fase 4)

* **DID Soberano por Espacio (`spaceDidT3n`):** cada Espacio provisiona su propio `did:t3n` emisor de credenciales.
* **Vertical Empresas (`ENTERPRISE`):** Canal de Denuncias Confidencial E2EE (ref. Ley Karin / Whistleblowing con **Modo Anónimo Verificable**), seguridad en terreno y roles avanzados `ADMIN`.
* **Billetera de Credenciales VC (`/vault/credentials`):** carnet verificable con QR y verificación pública de membresías en `/verify`.
* **Notificaciones Web Push nativas (PWA + VAPID)** + paso comercial de **WhatsApp Cloud API Live** con eSIM `+56 9` y compilación de **`cifrate-v3.0-debug.apk`**.
