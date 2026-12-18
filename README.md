# Cifrate

Plataforma de **protección personal y comunitaria ante emergencias con privacidad verificable**, construida sobre enclaves de ejecución confiable (**Terminal 3 TEE**) e identidad soberana **`did:t3n`**.

> Diseñada para operar bajo escenarios de riesgo real o coacción, aplicando principio de **mínimo privilegio** (Zero-Plaintext), enrutamiento diferenciado con **Guardian AI** y telemetría auditable para el **Terminal 3 Build & Scale Grant**.

- **Arquitectura técnica y diagrama de flujo:** [`docs/ARCHITECTURE.md`](./docs/ARCHITECTURE.md)
- **Recorrido funcional y casos de prueba:** [`docs/FEATURES.md`](./docs/FEATURES.md)

---

## 1. Resumen ejecutivo

En situaciones de emergencia —violencia doméstica, riesgo en trayectos nocturnos, urgencias médicas o incidentes comunitarios— las soluciones tradicionales suelen obligar a elegir entre **pedir ayuda rápido** o **proteger la privacidad**: exponen historiales médicos, ubicaciones frecuentes o redes de apoyo en texto plano a servidores centrales o a destinatarios que no necesitan esos datos.

**Cifrate** resuelve este problema combinando tres capas:

1. **Identidad soberana (`did:t3n`) y privacidad verificable en Terminal 3 TEE:** cada usuaria y cada Espacio provisiona un identificador `did:t3n` en la red Terminal 3 (`@terminal3/t3n-sdk`, estrictamente aislado en el backend). Las políticas de emergencia, el sellado forense de evidencia y los datos privados estructurados (salud, pines de ubicación, agenda y matriz de permisos) se operan sobre el enclave TEE y el **T3N KV Map**.
2. **Enrutamiento diferenciado con Guardian AI (mínimo privilegio):** ante una alerta o simulación, el motor `dispatchGuardianAlert` evalúa la política granular `permissions:guardian` en modo *fail-closed* y genera payloads aislados por destinatario (por ejemplo, entregando `profile:health` al hospital y bloqueándolo para policía o círculo cercano salvo autorización explícita).
3. **Resiliencia operativa y protección bajo coacción:** incluye **PIN Normal vs. PIN de Coacción (`DURESS`)** almacenados como hashes `scrypt`, **Quick Exit** instantáneo (`Esc` o botón flotante), modo **Sandbox / Demo en 1 clic**, **Space Alerts** configurables por comunidad, notificaciones **Web Push (VAPID)** y despacho híbrido por **Meta WhatsApp Cloud API** (con modo `fallback` verificable cuando no hay credenciales).

---

## 2. Mapa de funcionalidades y rutas del frontend

El frontend (`apps/web`, Next.js App Router con `output: 'export'` + PWA + Capacitor 7 Android) organiza la experiencia en rutas públicas y vistas protegidas dentro de `/vault`:

### Rutas principales del producto

| Ruta | Funcionalidad | Detalle |
| :--- | :--- | :--- |
| `/` | Landing y acceso | Presentación bilingüe (`ES / EN`), creación de `did:t3n`, acceso con PIN o Google OIDC y camuflaje opcional (`NONE`, `CLIMA_SANTIAGO`, `CALCULADORA`). |
| `/vault` | Centro de control de la bóveda | Resumen del `did:t3n`, delegación de política automática, botón de pánico con modos `SIMULATION` / `REAL`, accesos directos a **Space Alerts** activas, trayecto en curso y líneas de emergencia (`CL` / `Global`). |
| `/vault/guardian` | **Guardian AI**, **T3N KV Map** y **Modo Sandbox / Demo en 1 clic** | Gestión de las 4 llaves privadas (`profile:health`, `context:location_pins`, `context:schedule`, `permissions:guardian`), simulador de despacho diferenciado (`hospital`, `police`, `inner_circle`) y activación del **Modo Demo / Sandbox** en 1 clic con recorrido guiado de 3 pasos. |
| `/vault/impact` | **Métricas y telemetría TEE** | Panel en vivo conectado a `GET /api/metrics/t3`: `did:t3n` únicos, operaciones y créditos consumidos en enclave, ledger en vivo T3N (`getBalance` / `getUsage`), sesiones Sandbox, registros en T3N KV y auditoría de llaves leídas vs. bloqueadas por Guardian AI. |
| `/vault/spaces` | Ecosistema Multi-Espacio y **Space Alerts** | Creación y gobierno (`OWNER` / `ADMIN` / `MEMBER`) de Espacios (`PROTECTION`, `FAMILY`, `NEIGHBORS`, `CLUB_DAO`, `ENTERPRISE`), panel de **Space Alerts** (presets + reglas personalizadas, disparables en `SIMULATION` o `REAL`), QR grupales y denuncias confidenciales (`WHISTLEBLOW`). |
| `/vault/circle` | Círculo de guardianas y WhatsApp | Invitaciones 1-toque `wa.me`, teléfonos cifrados en servidor con AES-256-GCM y emisión de credenciales `GUARDIANA_AUTORIZADA`. |
| `/vault/journey` | Trayectos *Acompáñame* | Temporizadores de 15 / 30 / 60 min monitoreados cada 15 s por `journey-watchdog.ts`, con cierre por PIN normal o escalamiento silencioso ante PIN de coacción (`DURESS`) o timeout. |
| `/vault/evidence` | Bóveda forense E2EE | Captura de audio, foto y bitácoras cifradas en RAM del navegador (`AES-256-GCM`), persistencia de blobs `.enc` opacos en PostgreSQL, sellado de hash SHA-256 en TEE y descifrado pericial local. |
| `/vault/credentials` | Wallet de Verifiable Credentials | Visualización de VCs emitidas por `did:t3n` / `spaceDidT3n` con código QR verificable. |
| `/vault/drill` | Simulacro guiado (2 min) | Flujo seguro en modo `SIMULATION` para probar identidad, delegación, invocación TEE y verificación sin alertar contactos reales. |
| `/vault/settings` | Ajustes de seguridad | Selección de camuflaje (`NONE`, `CLIMA_SANTIAGO`, `CALCULADORA`), vinculación opcional con Google OIDC y suscripción a notificaciones Web Push (VAPID). |

### Rutas públicas complementarias

| Ruta | Propósito |
| :--- | :--- |
| `/invite` | Aceptación de invitación al círculo de protección personal (`/api/circle/invite-preview` y `/api/circle/accept`). |
| `/join` | Incorporación grupal a un Espacio mediante enlace o código QR (`/api/spaces/join-preview` y `/api/spaces/join`). |
| `/verify` | Verificador público Zero-Knowledge de sellos TEE de evidencia (`/api/evidence/verify`) y de credenciales/Espacios (`/api/spaces/verify-credential`). |
| `/privacy` y `/terms` | Documentación legal bilingüe (`ES / EN`) sobre arquitectura Zero-Plaintext. |

### Capacidades transversales

- **Quick Exit (`QuickExitBar` y `QuickExitListener`):** disponible de forma persistente en todas las pantallas mediante la tecla `Escape` y el botón superior **Salir rápido (Esc)** dentro de `/vault/*`. Limpia `window.sessionStorage` y ejecuta `window.location.replace(...)` hacia `NEXT_PUBLIC_QUICK_EXIT_URL` (por defecto `https://www.meteochile.gob.cl/`), sin dejar entrada de retorno fácil en el historial.
- **Space Alerts:** reglas configurables por Espacio (hasta 12 por Espacio) con severidad (`INFO`, `URGENT`, `CRITICAL`), audiencia (`ALL_MEMBERS`, `ADMINS_ONLY`), canal (`PUSH` o `WHATSAPP_AND_PUSH`), opción de pulsación sostenida (`requiresHold`) y disparo directo desde `/vault/spaces` o desde el resumen de `/vault`.
- **WhatsApp Cloud API:** integrado en `apps/api/src/lib/whatsapp.ts` para alertas `REAL` de emergencia, coacción (`DURESS`), vencimiento de trayectos y Space Alerts de tipo `PROTECTION` con canal `WHATSAPP_AND_PUSH`. Soporta envío vía Graph API (texto o plantilla con resolución automática de idioma `WHATSAPP_TEMPLATE_LANG`) y degradación transparente a modo `fallback` verificable cuando no hay credenciales configuradas.

---

## 3. Estructura del monorepo

```text
Cifrate/
├── apps/
│   ├── api/                      # Backend Fastify 5 (Node ESM, TypeScript) + Prisma + T3N SDK
│   │   ├── prisma/schema.prisma  # Esquema PostgreSQL (User, TrustedContact, Space*, EvidenceRecord, T3TelemetryLog, etc.)
│   │   └── src/
│   │       ├── config/env.ts     # Validación estricta de variables de entorno con Zod
│   │       ├── guardian/         # Motor Guardian AI, Sandbox 1-clic y tests unitarios
│   │       ├── jobs/             # Watchdog de trayectos (journey-watchdog.ts)
│   │       ├── lib/              # Criptografía, Prisma, auth JWT, Google OIDC, Push VAPID y WhatsApp Cloud API
│   │       ├── routes/           # Endpoints REST (auth, circle, emergency, evidence, guardian, health, journeys, metrics, push, spaces)
│   │       └── t3/               # Gateway Terminal 3 (live / mock) y servicio tipado T3nKvService
│   └── web/                      # Frontend Next.js 15 (App Router, static export) + Tailwind + PWA + Capacitor 7 Android
│       └── src/
│           ├── app/              # Páginas (/, /vault/*, /invite, /join, /verify, /privacy, /terms)
│           ├── components/       # QuickExitBar, SpaceAlertsPanel, VaultNav, HoldToTriggerButton, fachadas de camuflaje, etc.
│           └── lib/              # api-client, web-crypto, quick-exit, session, i18n, web-push, native-bridge
├── packages/
│   └── shared/                   # Paquete @cifrate/shared: tipos DTO, esquemas y validadores T3N KV, presets Space Alerts y líneas de emergencia
├── contracts/
│   └── cifrate-safety-tee/       # Contrato Rust WASM para el enclave Terminal 3
├── docs/
│   ├── ARCHITECTURE.md           # Arquitectura, diagrama Mermaid, módulos clave y tabla de endpoints
│   └── FEATURES.md               # Recorrido funcional paso a paso y checklist de pruebas manuales
├── docker-compose.yml            # PostgreSQL 16 local (puerto 5433)
└── package.json                  # Workspaces y scripts raíz del monorepo
```

---

## 4. Requisitos y variables de entorno

### Requisitos previos

- **Node.js** 20+ y **npm** (workspaces).
- **PostgreSQL 16** (incluido vía Docker en `docker-compose.yml` en el puerto `5433`, o instancia externa).
- *(Opcional)* Credenciales de **Terminal 3 (`T3N`)** para operar con `T3_MODE="live"`; en local puede ejecutarse con `T3_MODE="mock"` sin claves externas.

### Variables de entorno — Backend (`apps/api/.env`)

Basado en `apps/api/src/config/env.ts` y `apps/api/.env.example` (nunca subir valores secretos al repositorio):

| Variable | Obligatoria | Descripción |
| :--- | :--- | :--- |
| `PORT` | No (default `4000`) | Puerto HTTP del servidor Fastify. |
| `NODE_ENV` | No (default `development`) | Entorno (`development`, `test`, `production`). |
| `DATABASE_URL` | **Sí** | Cadena de conexión PostgreSQL para Prisma. |
| `JWT_SECRET` | **Sí** (mín. 32 chars) | Secreto para firma y verificación de tokens JWT de sesión. |
| `CORS_ORIGIN` | No (default `http://localhost:3000`) | Lista separada por comas de orígenes CORS permitidos. |
| `T3_MODE` | No (default `mock`) | Modo del gateway Terminal 3 (`mock` o `live`). |
| `T3_ENV` | No (default `testnet`) | Red T3N (`sandbox`, `testnet`, `production`). |
| `T3N_API_KEY` | **Sí si `T3_MODE=live`** | API Key de Terminal 3. |
| `T3N_TENANT_PRIVATE_KEY` | Opcional (`live`) | Llave privada del tenant en T3N. |
| `T3N_AGENT_API_KEY` | Opcional (`live`) | API Key stateless del agente delegado en T3N. |
| `T3N_CONTRACT_ID` | Opcional (`live`) | Identificador del contrato WASM desplegado en T3N. |
| `GOOGLE_CLIENT_ID` | Opcional | Client ID OIDC para inicio de sesión y vinculación con Google. |
| `CONTACT_ENCRYPTION_KEY` | Opcional | Llave para cifrado AES-256-GCM de teléfonos de guardianas. |
| `WHATSAPP_MODE` | No (default `auto`) | Modo de envío WhatsApp (`auto`, `cloud`, `fallback`). |
| `WHATSAPP_PHONE_NUMBER_ID` | Opcional (`cloud`) | Phone Number ID de Meta WhatsApp Cloud API. |
| `WHATSAPP_ACCESS_TOKEN` | Opcional (`cloud`) | Token de acceso de Meta WhatsApp Cloud API. |
| `WHATSAPP_API_VERSION` | No (default `v21.0`) | Versión de Meta Graph API. |
| `WHATSAPP_TEMPLATE_NAME` | Opcional (`cloud`) | Nombre de la plantilla aprobada en Meta (si se omite, envía texto plano). |
| `WHATSAPP_TEMPLATE_LANG` | No (default `es`) | Código de idioma principal para la plantilla de WhatsApp *(ver nota en configuración)*. |
| `EVIDENCE_STORAGE_DIR` | No (default `./.evidence_blobs`) | Directorio local para respaldo cifrado de blobs de evidencia. |
| `VAPID_PUBLIC_KEY` | Opcional | Llave pública VAPID para notificaciones Web Push. |
| `VAPID_PRIVATE_KEY` | Opcional | Llave privada VAPID para notificaciones Web Push. |
| `VAPID_SUBJECT` | No (default `mailto:seguridad@cifrate.app`) | Identificador `mailto:` o URL del emisor VAPID. |

### Variables de entorno — Frontend (`apps/web/.env.local`)

Basado en `apps/web/.env.example` y referencias en `apps/web/src`:

| Variable | Obligatoria | Descripción |
| :--- | :--- | :--- |
| `NEXT_PUBLIC_API_URL` | No (default local) | URL base del backend `@cifrate/api` (ej. `http://localhost:4000`). |
| `NEXT_PUBLIC_QUICK_EXIT_URL` | No | URL de redirección para Quick Exit (default en `@cifrate/shared`: `https://www.meteochile.gob.cl/`). |
| `NEXT_PUBLIC_GOOGLE_CLIENT_ID` | Opcional | Client ID público de Google Identity Services. |
| `NEXT_PUBLIC_APP_FACADE_NAME` | Opcional | Definida en `apps/web/.env.example` como referencia de fachada. |

---

## 5. Guía rápida para correr en local

```bash
# 1. Instalar dependencias de todos los workspaces
npm install

# 2. Levantar PostgreSQL local (Docker, puerto 5433)
npm run db:up

# 3. Copiar plantillas de variables de entorno y completar DATABASE_URL / JWT_SECRET
cp apps/api/.env.example apps/api/.env
cp apps/web/.env.example apps/web/.env.local

# 4. Compilar el paquete compartido (@cifrate/shared)
npm run build:shared

# 5. Generar cliente Prisma y sincronizar la base de datos
npm run db:generate
# Opción A (aplicar migraciones existentes):
npm run db:migrate
# Opción B (push directo del schema en desarrollo):
npx prisma db push --schema=apps/api/prisma/schema.prisma

# 6. Iniciar API (http://localhost:4000) y Web (http://localhost:3000) en paralelo
npm run dev
```

### Comandos útiles de verificación

```bash
npm run typecheck   # Validación TypeScript en @cifrate/shared, @cifrate/api y @cifrate/web
npm test            # Tests unitarios de criptografía y Guardian AI (apps/api)
npm run build:web   # Build de exportación estática Next.js
```

---

## 6. Documentación detallada

- **[`docs/ARCHITECTURE.md`](./docs/ARCHITECTURE.md):** diagrama Mermaid completo, diseño de T3N KV (`did:t3n`), motor Guardian AI, coexistencia con Space Alerts, telemetría TEE y catálogo completo de endpoints REST.
- **[`docs/FEATURES.md`](./docs/FEATURES.md):** recorrido funcional paso a paso (usuaria, backend/TEE y destinatarios) y checklist de pruebas manuales para validar el sistema en local o producción.
