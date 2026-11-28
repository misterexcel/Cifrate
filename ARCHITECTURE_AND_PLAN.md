# Cifrate — Arquitectura Técnica y Plan de Implementación (Fase 0)

> **Proyecto:** Cifrate (Santiago de Chile)  
> **Hackatón:** Terminal 3 Build+Scale Agent Micro Grant (DoraHacks — cierre: **24 de diciembre de 2026**)  
> **Criterios de evaluación:** 80% tracción verificable (DIDs únicos creados + consumo efectivo de créditos en Terminal 3) · 20% visibilidad e impacto comunitario  
> **Entorno local verificado:** Windows + VS Code · Node.js `v24.18.0` · npm `11.16.0` · Git `2.49.0`

---

## 0. Resumen Ejecutivo y Estrategia de Producto + Hackatón

**Cifrate** es una aplicación móvil-primero (PWA instalable + `.apk` Android vía Capacitor) diseñada para prevenir la violencia de género, acompañar trayectos seguros ("Acompáñame") y resguardar evidencia digital con validez probatoria sin exponer llaves privadas, PINs ni archivos multimedia en claro en el dispositivo ni en la base de datos.

### Alineación Directa con la Evaluación (80% Tracción Verificable T3)
El diseño convierte la seguridad personal en generación orgánica y auditada de actividad en **Terminal 3**:

1. **Efecto Multiplicador de `did:t3n` Únicos (4x–6x por usuaria):**
   - La usuaria principal realiza onboarding sin contraseñas generando su identidad soberana (`did:t3n`).
   - Para activar su **Círculo de Confianza**, invita mediante enlace único de un solo uso a **3 a 5 contactos ("Guardianas")**. Cada contacto debe crear su propio `did:t3n` y recibe una **Credencial Verificable (`T3 Verify`)** de *Guardiana / Contacto Autorizado*.
   - Resultado: 1 usuaria = **4 a 6 DIDs únicos verificables** en `T3 Network`.
2. **Consumo Real y Seguro de Créditos T3 (`SIMULATION` + `REAL` + Bóveda Forense):**
   - Cada actualización de política de emergencia (`updateMemberDelegation` / `fanOutGrant`), activación de trayecto seguro, simulacro (`SIMULATION`), emergencia (`REAL` o `DURESS`) y sellado de evidencia (`tenant.maps` + recibo Merkle) ejecuta operaciones reales contra **T3 Network / TEE**.
   - El modo **`SIMULATION`** permite a usuarias, organizaciones aliadas en Chile y evaluadores de DoraHacks probar el flujo completo de `Agent Command` y sellado forense generando **tracción real verificable** sin disparar falsas alarmas ni llamadas de pánico.

---

## 1. Decisiones Técnicas Clave y Mitigación de Riesgos

### 1.1 Aislamiento de `@terminal3/t3n-sdk` en Backend Node ESM (`apps/api`)

De la inspección de la documentación oficial de Terminal 3 (`@terminal3/t3n-sdk`):
- El SDK requiere entorno **ES Modules** (`"type": "module"` en `package.json`).
- Ejecuta criptografía cliente dentro de un módulo **WebAssembly** cargado explícitamente vía `await loadWasmComponent()`.
- Verifica la integridad de los enclaves hardware (Intel TDX / AMD SEV-SNP) mediante `resolveTrustAnchor()` o `fetchTrustedManifest()`.
- Expone `T3nClient` (sesiones cifradas, autenticación SIWE y transporte), `TenantClient` (ámbito por `did:t3n` y `tenant.maps` bajo el prefijo privado `z:<tid>:...`), `updateMemberDelegation(grant | grant[], options)` (desde `testnet-v1.0.11` / SDK `v5.19.0+`, **cada grant confiere exactamente una función**, por lo que se utiliza un array o `fanOutGrant(base, functions)`), `invoke(opts)` para invocación stateless de `Agent Command` y `getActivityLog` / `getAuditEvents` para auditoría.

**Decisión Arquitectónica:** Aislar **100%** del `@terminal3/t3n-sdk` dentro de un servicio backend dedicado **`apps/api` (Fastify + TypeScript ESM + `tsx`)**, exponiendo únicamente endpoints REST/JSON hacia `apps/web`.

**¿Por qué NO usar `@terminal3/t3n-sdk` dentro de Next.js Route Handlers ni en el navegador?**
1. **Conflictos de *bundling* WASM (Turbopack / Webpack / WebViews):** Aunque Next.js 15+ ofrece `serverExternalPackages: ['@terminal3/t3n-sdk']`, los cambios frecuentes entre `next dev --turbopack` y builds de producción suelen romper la resolución relativa de binarios `.wasm` y dependencias nativas Node.
2. **Incompatibilidad con Capacitor Android (`.apk`):** Para empaquetar Next.js dentro de Capacitor con arranque instantáneo y soporte offline de la fachada, `apps/web` debe compilarse como exportación estática (`output: 'export'`). En modo `output: 'export'`, **Next.js deshabilita por completo los API Route Handlers (`/api/*`)**.
3. **Ciclo de vida del WASM y Temporizadores:** En `apps/api`, `loadWasmComponent()` y `resolveTrustAnchor()` se inicializan **una sola vez al arranque** (patrón Singleton `T3Gateway`), evitando *cold starts* repetidos y permitiendo mantener un *scheduler* confiable para expirar trayectos de **"Acompáñame"** aunque la usuaria cierre la app o pierda batería.

### 1.2 Arquitectura Móvil-Primero (PWA + Capacitor Android)

- **Frontend (`apps/web`):** Next.js (App Router) + TypeScript + Tailwind CSS, configurado con `output: 'export'` y `images: { unoptimized: true }`.
- **PWA Instalable desde el Día 1:**
  - `manifest.json` configurado con identidad neutra camuflada (**"Clima Santiago"** / ícono meteorológico).
  - Service Worker (`sw.js`) con estrategia *Cache-First* para el cascarón de fachada ("Clima Santiago") y la tarjeta de emergencia con líneas chilenas (`1455`, `133`, `134`, `149`), garantizando disponibilidad incluso sin señal móvil.
- **Puente Nativo Unificado (`apps/web/src/lib/native-bridge.ts`):**
  - Detecta `Capacitor.isNativePlatform()` en tiempo de ejecución:
    - **En Android `.apk` (Fase 2 / Bloque 4):** `@capacitor/geolocation`, `@capacitor/haptics` (vibración silenciosa de confirmación), `@capacitor/camera` (con **`saveToGallery: false`** estricto), `@capacitor-community/voice-recorder` (grabación directa a buffer en memoria) y `@capacitor/preferences` (almacenamiento cifrado local).
    - **En PWA Web:** `navigator.geolocation`, `navigator.vibrate`, `MediaRecorder` + `getUserMedia` directo a `ArrayBuffer` en memoria y `Web Crypto API`.

### 1.3 Matriz de Riesgos y Mitigaciones

| Riesgo | Impacto | Mitigación Concreta |
| :--- | :--- | :--- |
| **Fallo de carga WASM de `@terminal3/t3n-sdk` en Next.js / WebView** | Crítico (bloqueo de compilación o runtime) | Aislamiento total del SDK en `apps/api` (`"type": "module"`). `apps/web` nunca importa `@terminal3/t3n-sdk`. |
| **Evidencia guardada en galería o caché visible del teléfono** | Alto (riesgo físico para la usuaria) | `saveToGallery: false` en Capacitor Camera; captura directa a `Uint8Array` en RAM; cifrado inmediato AES-256-GCM vía Web Crypto API y limpieza de buffers (`buffer.fill(0)`) tras subir. |
| **Agresor obliga a la usuaria a desbloquear la app o cancelar trayecto** | Crítico (seguridad vital) | **Camuflaje "Clima Santiago"** como pantalla raíz, **PIN de Coacción (`DURESS`)** que simula desactivación/cancelación normal en UI mientras dispara alerta silenciosa en backend/TEE, y **Quick Exit** (`Escape` o botón flotante) que limpia estado en memoria y ejecuta `window.location.replace('https://www.meteochile.gob.cl/')`. |
| **Exposición de datos sensibles si se compromete PostgreSQL** | Crítico (privacidad / evidencia) | Principio **Zero-Plaintext / Zero-Secrets**: PostgreSQL solo guarda DIDs, hashes Argon2id de PINs, metadatos de estado y referencias a recibos Merkle / blobs cifrados. Llaves privadas, DEKs envueltas y políticas completas residen en TEE / `tenant.maps` (`z:<tid>:...`). |
| **Falta de conectividad o cuotas en pruebas locales con T3 Testnet** | Medio (fricción de desarrollo) | Patrón **Adapter (`IT3Gateway`)** con selector `T3_MODE=live \| mock` en `.env`. Los flujos de negocio y BD funcionan idéntico en ambos modos; la entrega final y demo operan en `T3_MODE=live`. |

---

## 2. Diagrama de Flujo de Datos, Seguridad y Flujos Críticos (Contexto Chile)

### 2.1 Fronteras de Confianza (Cliente vs. Backend vs. Terminal 3)

```mermaid
flowchart LR
    subgraph CLIENT["1. Cliente Móvil (PWA / Capacitor Android)"]
        FAC["Fachada Neutra: Clima Santiago"]
        QE["Quick Exit (Esc / Botón) -> meteochile.gob.cl"]
        CHILE["Llamada 1-Toque Chile: 1455 / 133 / 134 / 149"]
        PIN["Teclado PIN: Normal vs Duress PIN"]
        CAP["Captura RAM (Sin Galería) + AES-256-GCM + SHA-256"]
    end

    subgraph API["2. Backend Orquestador (apps/api - Node ESM)"]
        REST["Fastify REST API + Sesión JWT Efímera"]
        SCH["Scheduler Acompáñame (15/30/60 min)"]
        T3GW["T3Gateway Singleton (WASM Caliente)"]
        PG[("PostgreSQL + Prisma: Solo Metadatos, Hashes y Recibos")]
        BLOB[("Storage Cifrado: Blobs AES-256-GCM")]
    end

    subgraph T3["3. Terminal 3 Network (TEE TDX / SEV-SNP)"]
        T3ID["T3 Identity: did:t3n (Usuaria + Guardianas)"]
        T3VER["T3 Verify: Credencial Verificable Guardiana"]
        AC["Agent Command: updateMemberDelegation + invoke()"]
        MAPS["tenant.maps (z:tid:...): Políticas y DEK Envueltas"]
        MERKLE["Ledger Inmutable Merkle + Audit Log"]
    end

    PIN --> REST
    CAP -->|"Blob Cifrado + Hash SHA-256"| REST
    REST --> PG
    REST --> BLOB
    REST --> T3GW
    SCH -->|"Timeout sin Check-in"| T3GW
    T3GW --> T3ID
    T3GW --> T3VER
    T3GW --> AC
    T3GW --> MAPS
    AC --> MERKLE
```

### 2.2 Secuencia Crítica: Bóveda Forense y Agente de Emergencia (`REAL` / `SIMULATION` / `DURESS`)

```mermaid
sequenceDiagram
    autonumber
    actor U as Usuaria (Cifrate)
    participant C as Cliente (Web Crypto / Bridge)
    participant B as Backend (apps/api)
    participant T as Terminal 3 (TEE + Agent Command)
    actor G as Círculo de Confianza (Guardianas)

    U->>C: Activa Emergencia o ingresa PIN (Normal / Duress)
    alt PIN == DURESS (Coacción)
        C->>B: POST /api/emergency/trigger (mode: "REAL", isDuress: true)
        C-->>U: Muestra pantalla normal "Clima Santiago / Trayecto OK" (cero vibración/alerta)
    else Modo SIMULATION o REAL explícito
        C->>B: POST /api/emergency/trigger (mode: "SIMULATION" | "REAL")
    end

    B->>T: invoke() Agent Command con delegación firmada (fanOutGrant)
    T->>T: Valida política en TEE (z:tid:...) y registra evento Merkle
    T-->>B: Retorna receiptId + merkleRoot + auditEventId

    opt Captura de Evidencia en Bóveda Forense
        C->>C: Captura audio/foto a RAM (saveToGallery: false)
        C->>C: Cifra AES-256-GCM + calcula SHA-256 en origen
        C->>B: POST /api/evidence/seal (ciphertext + sha256 + iv)
        B->>T: Sella hash + timestamp en tenant.maps + Merkle Ledger
        T-->>B: Retorna merkleProof + timestamp certificado
        B-->>C: Limpia buffers RAM; guarda solo receiptRef
    end

    alt mode == "REAL" (incluye DURESS)
        B->>G: Notifica a Guardianas con VC válida (solo si T3 Verify OK)
    else mode == "SIMULATION"
        B-->>U: Muestra confirmación de simulacro + recibo verificable T3
    end
```

### 2.3 Especificación de los 5 Flujos Críticos

1. **Onboarding sin Contraseñas & Círculo de Confianza (`T3 Identity` + `T3 Verify`):**
   - La usuaria ingresa con Passkey/WebAuthn o firma de dispositivo y `apps/api` provisiona su `did:t3n` en `T3 Identity`, configurando su PIN Normal y su **PIN de Coacción (`DURESS`)** (ambos almacenados solo como hash Argon2id en PostgreSQL; nunca en texto plano).
   - La usuaria genera hasta **5 enlaces de invitación de un solo uso** (expiración 24h, almacenados como `tokenHash`).
   - Cada contacto de confianza abre el enlace, crea su propio `did:t3n` y recibe una **Credencial Verificable (`T3 Verify`)** de rol `GUARDIANA_AUTORIZADA` vinculada al `did:t3n` de la usuaria.

2. **Agente de Emergencia (`Agent Command`):**
   - La usuaria firma una política de emergencia cuyas funciones autorizadas se delegan explícitamente mediante `updateMemberDelegation` usando `fanOutGrant` (una concesión por función).
   - Soporta dos modos explícitos de ejecución en TEE:
     - **`SIMULATION`:** Ejecuta el pipeline completo contra `T3 Network`, consume créditos T3 reales, emite recibo Merkle y muestra al tester/usuaria la trazabilidad del agente **sin contactar al Círculo de Confianza**.
     - **`REAL`:** Ejecuta en TEE y despacha alertas inmediatas a las Guardianas verificadas. Si se activó vía **PIN de Coacción (`DURESS`)**, la UI permanece completamente neutra (fachada Clima / cancelación aparente) sin sonidos ni notificaciones visibles en el dispositivo.

3. **Trayecto Seguro ("Acompáñame"):**
   - La usuaria inicia un trayecto seleccionando duración (**15, 30 o 60 minutos**) y modo (`REAL` o `SIMULATION`).
   - `apps/api` registra el `SafeJourney` con `expiresAt` y crea un temporizador persistente en servidor.
   - Al llegar a destino, debe ingresar su PIN:
     - **PIN Normal:** Cierra el trayecto como `COMPLETED_SAFE` y sella cierre en T3.
     - **PIN de Coacción (`DURESS`):** Muestra visualmente en el teléfono que el trayecto finalizó bien, pero en el backend marca `ESCALATED_DURESS` y activa silenciosamente el Agente de Emergencia en TEE.
     - **Sin confirmación al llegar `expiresAt`:** El *scheduler* del backend escala automáticamente a `ESCALATED_TIMEOUT` e invoca `Agent Command` en TEE.

4. **Bóveda Forense de Evidencia:**
   - Captura directa de foto o audio desde la PWA o Capacitor (`saveToGallery: false`), evitando escribir archivos sin cifrar en el almacenamiento público del dispositivo.
   - El cliente genera una llave efímera AES-256-GCM (`Web Crypto API`), cifra el archivo en memoria y calcula su hash `SHA-256`.
   - El backend almacena el blob cifrado en storage aislado y registra en `T3 Network` (`tenant.maps` + `invoke`) el hash `SHA-256`, `did:t3n` de origen y timestamp, obteniendo un **recibo Merkle verificable** (`merkleRoot` + `receiptId`) descargable para peritaje o denuncia.

5. **Camuflaje, Quick Exit y Recursos Locales Chile:**
   - **Pantalla Fachada:** Ruta principal `/` renderiza **"Clima Santiago"** (pronóstico de Santiago, UV, viento y comunas). El acceso a Cifrate ocurre mediante un gesto/disparador discreto (ej. toque prolongado o triple toque en el ícono de temperatura + verificación de PIN).
   - **Botón Persistente de Salida Rápida (`Quick Exit`) + Tecla `Escape`:** Disponible en todas las vistas protegidas. Al activarse: (a) limpia estado React/Zustand, `sessionStorage` y referencias en RAM, (b) reemplaza el historial actual con `window.location.replace('https://www.meteochile.gob.cl/')` para impedir volver con el botón "Atrás".
   - **Acceso en 1 Toque (Líneas Oficiales Chile):** Tarjeta accesible tanto desde Cifrate como discretamente desde la sección "Emergencias Meteorológicas / Utilidad Pública" con enlaces `tel:` directos:
     - **1455** — SernamEG (Fono Orientación y Ayuda por Violencia contra las Mujeres)
     - **133** — Carabineros de Chile
     - **134** — Policía de Investigaciones (PDI)
     - **149** — Fono Familia (Carabineros)

---

## 3. Esquema Preliminar de Base de Datos, Variables de Entorno y Estructura del Proyecto

### 3.1 `apps/api/prisma/schema.prisma` (PostgreSQL — Zero-Plaintext / Zero-Secrets)

> **Garantía de diseño:** Ninguna columna almacena llaves privadas, `DEK` en claro, PINs en claro, evidencia multimedia sin cifrar ni coordenadas GPS en claro.

```prisma
generator client {
  provider = "prisma-client-js"
}

datasource db {
  provider = "postgresql"
  url      = env("DATABASE_URL")
}

enum ExecutionMode {
  REAL
  SIMULATION
}

enum ContactStatus {
  INVITED
  VERIFIED
  REVOKED
}

enum JourneyStatus {
  ACTIVE
  COMPLETED_SAFE
  ESCALATED_TIMEOUT
  ESCALATED_DURESS
  CANCELLED
}

enum EmergencyStatus {
  TRIGGERED
  DISPATCHED
  RESOLVED
}

enum EvidenceType {
  AUDIO
  IMAGE
  DOCUMENT
}

model User {
  id                  String           @id @default(cuid())
  didT3n              String           @unique // Identificador soberano did:t3n
  tenantIdHex         String           // Sufijo hex de 40 caracteres del did:t3n
  aliasPublic         String           @default("Usuaria") // Sin PII obligatoria
  normalPinHash       String           // Hash Argon2id (nunca PIN en claro)
  duressPinHash       String           // Hash Argon2id para PIN de coacción
  camouflagePreset    String           @default("CLIMA_SANTIAGO")
  createdAt           DateTime         @default(now())
  updatedAt           DateTime         @updatedAt

  contacts            TrustedContact[]
  policies            AgentPolicy[]
  journeys            SafeJourney[]
  emergencies         EmergencyEvent[]
  evidences           EvidenceRecord[]
  telemetryLogs       T3TelemetryLog[]
}

model TrustedContact {
  id                  String        @id @default(cuid())
  ownerId             String
  owner               User          @relation(fields: [ownerId], references: [id], onDelete: Cascade)
  inviteTokenHash     String        @unique // SHA-256 del token único de invitación
  inviteExpiresAt     DateTime
  contactDidT3n       String?       // did:t3n creado por la Guardiana al aceptar
  aliasLabel          String        // Etiqueta elegida por la usuaria (ej. "Hermana")
  vcReceiptId         String?       // Referencia a Credencial Verificable en T3 Verify
  status              ContactStatus @default(INVITED)
  createdAt           DateTime      @default(now())
  verifiedAt          DateTime?

  @@index([ownerId, status])
}

model AgentPolicy {
  id                  String        @id @default(cuid())
  userId              String
  user                User          @relation(fields: [userId], references: [id], onDelete: Cascade)
  t3MapKey            String        // Ej. "z:<tid>:policy:v1" (política real en TEE)
  delegationTxHash    String?       // Referencia a updateMemberDelegation / fanOutGrant
  allowedActions      String[]      // Ej. ["notify_circle", "seal_evidence"]
  defaultMode         ExecutionMode @default(SIMULATION)
  isActive            Boolean       @default(true)
  createdAt           DateTime      @default(now())

  @@index([userId, isActive])
}

model SafeJourney {
  id                  String        @id @default(cuid())
  userId              String
  user                User          @relation(fields: [userId], references: [id], onDelete: Cascade)
  durationMinutes     Int           // 15, 30 o 60
  mode                ExecutionMode @default(REAL)
  status              JourneyStatus @default(ACTIVE)
  startedAt           DateTime      @default(now())
  expiresAt           DateTime
  closedAt            DateTime?
  t3ReceiptId         String?       // Recibo de apertura/cierre en T3 Network

  @@index([status, expiresAt])
  @@index([userId, startedAt])
}

model EmergencyEvent {
  id                  String          @id @default(cuid())
  userId              String
  user                User            @relation(fields: [userId], references: [id], onDelete: Cascade)
  mode                ExecutionMode
  isDuress            Boolean         @default(false)
  triggerSource       String          // "PANIC_BUTTON" | "JOURNEY_TIMEOUT" | "DURESS_PIN"
  status              EmergencyStatus @default(TRIGGERED)
  t3InvokeId          String?         // ID de ejecución stateless en Agent Command
  merkleRoot          String?         // Raíz Merkle devuelta por T3 Network
  createdAt           DateTime        @default(now())

  @@index([userId, createdAt])
}

model EvidenceRecord {
  id                  String        @id @default(cuid())
  userId              String
  user                User          @relation(fields: [userId], references: [id], onDelete: Cascade)
  evidenceType        EvidenceType
  mode                ExecutionMode @default(REAL)
  ciphertextHashSha256 String       // Hash SHA-256 calculado en cliente
  cipherAlgorithm     String        @default("AES-256-GCM")
  storageObjectKey    String        // Ruta opaca del blob cifrado (sin PII)
  t3MapKey            String        // Referencia en tenant.maps (z:<tid>:evidence:...)
  merkleRoot          String?       // Sello de integridad en T3 Network
  t3Timestamp         DateTime?
  createdAt           DateTime      @default(now())

  @@index([userId, createdAt])
}

model T3TelemetryLog {
  id                  String        @id @default(cuid())
  userId              String?
  user                User?         @relation(fields: [userId], references: [id], onDelete: SetNull)
  operation           String        // "CREATE_DID" | "ISSUE_VC" | "DELEGATION" | "INVOKE" | "SEAL"
  mode                ExecutionMode
  creditsConsumed     Float         @default(0)
  t3ReferenceId       String?
  createdAt           DateTime      @default(now())

  @@index([operation, createdAt])
}
```

### 3.2 Estructura de Carpetas del Monorepo (`cifrate/`)

```text
c:\Users\fraal\Desktop\Cifrate\
├── package.json                      # Workspaces npm + scripts unificados para VS Code
├── .gitignore                        # Ignora .env, node_modules, .next, dist, android/build
├── docker-compose.yml                # PostgreSQL 16 local para desarrollo en VS Code
├── ARCHITECTURE_AND_PLAN.md          # Este documento maestro
├── packages/
│   └── shared/
│       ├── package.json
│       ├── tsconfig.json
│       └── src/
│           ├── types.ts              # Contratos DTO compartidos (API <-> Web)
│           └── chile-resources.ts    # Constantes oficiales: 1455, 133, 134, 149, meteochile
├── apps/
│   ├── api/                          # Backend aislado Node ESM ("type": "module")
│   │   ├── package.json
│   │   ├── tsconfig.json
│   │   ├── .env.example
│   │   ├── prisma/
│   │   │   └── schema.prisma
│   │   └── src/
│   │       ├── server.ts             # Fastify + CORS + Scheduler "Acompáñame"
│   │       ├── config/env.ts         # Validación de variables con Zod
│   │       ├── lib/prisma.ts         # Cliente Prisma singleton
│   │       ├── lib/crypto.ts         # Hash Argon2id de PINs + JWT efímero + SHA-256
│   │       ├── t3/
│   │       │   ├── t3-gateway.interface.ts
│   │       │   ├── t3-live-gateway.ts # Único archivo que importa @terminal3/t3n-sdk
│   │       │   ├── t3-mock-gateway.ts # Emulador determinista para pruebas offline
│   │       │   └── index.ts          # Factory singleton según T3_MODE
│   │       ├── jobs/
│   │       │   └── journey-watchdog.ts # Revisa SafeJourney expirados cada 15s
│   │       └── routes/
│   │           ├── health.ts
│   │           ├── auth.ts           # Onboarding did:t3n + login PIN/Duress
│   │           ├── circle.ts         # Invitaciones + emisión VC T3 Verify
│   │           ├── emergency.ts      # Políticas + invoke() REAL/SIMULATION/DURESS
│   │           ├── journeys.ts       # Acompáñame (15/30/60 min) + check-in
│   │           ├── evidence.ts       # Recepción blob cifrado + sello Merkle T3N
│   │           └── metrics.ts        # Métricas públicas de DIDs y créditos T3
│   └── web/                          # Frontend Next.js App Router + PWA + Capacitor
│       ├── package.json
│       ├── next.config.ts            # output: 'export', images: { unoptimized: true }
│       ├── capacitor.config.ts       # Configuración Android .apk (Fase 2 / Bloque 4)
│       ├── .env.example
│       ├── public/
│       │   ├── manifest.json         # PWA camuflada ("Clima Santiago")
│       │   ├── sw.js                 # Service Worker offline-first
│       │   └── icons/                # Íconos neutros meteorológicos
│       └── src/
│           ├── app/
│           │   ├── layout.tsx        # Listener global tecla Escape (Quick Exit)
│           │   ├── page.tsx          # Fachada "Clima Santiago" + disparador oculto
│           │   ├── invite/[token]/page.tsx # Aceptación Guardiana -> did:t3n + VC
│           │   └── vault/            # Rutas protegidas de Cifrate
│           │       ├── page.tsx      # Centro de control + Botón Emergencia + 1455/133
│           │       ├── circle/page.tsx
│           │       ├── journey/page.tsx
│           │       ├── evidence/page.tsx
│           │       └── impact/page.tsx # Dashboard de tracción T3 para DoraHacks
│           ├── lib/
│           │   ├── api-client.ts     # Fetch tipado hacia NEXT_PUBLIC_API_URL
│           │   ├── web-crypto.ts     # Cifrado AES-256-GCM + SHA-256 en memoria
│           │   ├── native-bridge.ts  # Abstracción PWA <-> Capacitor Android
│           │   └── quick-exit.ts     # Limpieza RAM/Session + location.replace
│           └── components/
│               ├── QuickExitBar.tsx
│               ├── ChileHelplinesCard.tsx
│               ├── PinPadModal.tsx
│               └── WeatherFacade.tsx
```

### 3.3 Variables de Entorno y Scripts Reproducibles desde VS Code

**`apps/api/.env.example`**
```env
PORT=4000
NODE_ENV=development
DATABASE_URL="postgresql://cifrate:cifrate_dev@localhost:5432/cifrate_db?schema=public"
JWT_SECRET="reemplazar_por_secreto_64_hex_en_desarrollo"
CORS_ORIGIN="http://localhost:3000"

# Terminal 3 SDK
T3_MODE="live" # "live" (T3 Testnet real) | "mock" (offline/unit tests)
T3_ENV="testnet"
T3N_API_KEY=""
T3N_TENANT_PRIVATE_KEY="" # Solo en servidor, nunca commitear

# Almacenamiento cifrado de blobs
EVIDENCE_STORAGE_DIR="./.evidence_blobs"
```

**`apps/web/.env.example`**
```env
NEXT_PUBLIC_API_URL="http://localhost:4000"
NEXT_PUBLIC_QUICK_EXIT_URL="https://www.meteochile.gob.cl/"
NEXT_PUBLIC_APP_FACADE_NAME="Clima Santiago"
```

**Scripts del `package.json` raíz (para terminal integrada de VS Code):**
- `npm run db:up` → `docker compose up -d` (levanta PostgreSQL local)
- `npm run db:migrate` → ejecuta `prisma migrate dev` en `apps/api`
- `npm run dev` → levanta en paralelo `apps/api` (`tsx watch`) y `apps/web` (`next dev --port 3000`)
- `npm run typecheck` → valida TypeScript en `packages/shared`, `apps/api` y `apps/web`
- `npm run build:apk-prep` → compila `apps/web` estático (`output: 'export'`) y sincroniza `npx cap sync android`

---

## 4. Plan de Ejecución Modular (4 Bloques Auto-Contenidos)

> Ejecuta cada bloque en una sesión independiente (o turno dedicado) verificando los criterios de aceptación antes de pasar al siguiente.

---

### Bloque 1: Fundaciones del Monorepo, PostgreSQL/Prisma y `T3Gateway` Aislado

* **Objetivo:** Dejar funcionando el esqueleto del monorepo, base de datos PostgreSQL con Prisma, paquete compartido `packages/shared` y el servicio `apps/api` con el singleton `T3Gateway` (`@terminal3/t3n-sdk` aislado en Node ESM con carga WASM y modo fallback `mock`).
* **Dependencias:** Docker Desktop (o PostgreSQL local), Node.js 24+, credenciales T3 Testnet (o `T3_MODE=mock` inicial).
* **Archivos a crear:**
  - `package.json`, `.gitignore`, `docker-compose.yml`
  - `packages/shared/package.json`, `packages/shared/tsconfig.json`, `packages/shared/src/types.ts`, `packages/shared/src/chile-resources.ts`
  - `apps/api/package.json`, `apps/api/tsconfig.json`, `apps/api/.env.example`, `apps/api/prisma/schema.prisma`
  - `apps/api/src/config/env.ts`, `apps/api/src/lib/prisma.ts`, `apps/api/src/lib/crypto.ts`
  - `apps/api/src/t3/t3-gateway.interface.ts`, `apps/api/src/t3/t3-live-gateway.ts`, `apps/api/src/t3/t3-mock-gateway.ts`, `apps/api/src/t3/index.ts`
  - `apps/api/src/routes/health.ts`, `apps/api/src/server.ts`
* **Prompt listo para ejecutar (Bloque 1):**
  > Ejecuta únicamente el **Bloque 1** descrito en `ARCHITECTURE_AND_PLAN.md`. Crea la estructura del monorepo (`package.json` con npm workspaces, `docker-compose.yml`, `packages/shared` y `apps/api` con `"type": "module"`). Implementa el esquema completo `apps/api/prisma/schema.prisma`, la configuración de entorno con Zod, utilidades criptográficas (`argon2` para hashes de PINs y JWT efímeros) y la capa `apps/api/src/t3/` aislando `@terminal3/t3n-sdk` exclusivamente en `t3-live-gateway.ts` (cargando `loadWasmComponent()` y `resolveTrustAnchor()` al arranque) detrás de `IT3Gateway` con soporte `T3_MODE=live|mock`. Expón `/health` verificando conexión a Prisma y estado del runtime WASM de T3. No crees todavía `apps/web`. Al finalizar, ejecuta `typecheck` y prueba `/health`.
* **Criterios de Aceptación:**
  1. `npm install` resuelve workspaces sin errores de ESM/CommonJS.
  2. `npm run db:migrate` crea las 7 tablas en PostgreSQL sin errores.
  3. `npm run typecheck` pasa en `packages/shared` y `apps/api`.
  4. `GET http://localhost:4000/health` responde `200 OK` indicando `db: "connected"` y `t3Runtime: "ready"`.

---

### Bloque 2: Identidad Soberana (`did:t3n`), Círculo de Confianza (`T3 Verify`), Camuflaje y Recursos Chile

* **Objetivo:** Implementar el flujo sin contraseñas (`did:t3n`), la invitación de 3–5 contactos de confianza con emisión de Credencial Verificable (`T3 Verify`), el frontend base `apps/web` con la fachada **"Clima Santiago"**, el botón/tecla **Quick Exit**, el selector **PIN Normal vs. PIN de Coacción (`DURESS`)** y la tarjeta 1-toque de recursos chilenos (`1455`, `133`, `134`, `149`).
* **Dependencias:** Bloque 1 completado y operativo.
* **Archivos a crear/modificar:**
  - `apps/api/src/routes/auth.ts`, `apps/api/src/routes/circle.ts`, registro en `apps/api/src/server.ts`
  - `apps/web/package.json`, `apps/web/next.config.ts` (`output: 'export'`), `apps/web/tsconfig.json`, `apps/web/.env.example`
  - `apps/web/src/lib/api-client.ts`, `apps/web/src/lib/quick-exit.ts`
  - `apps/web/src/components/WeatherFacade.tsx`, `apps/web/src/components/PinPadModal.tsx`, `apps/web/src/components/QuickExitBar.tsx`, `apps/web/src/components/ChileHelplinesCard.tsx`
  - `apps/web/src/app/layout.tsx`, `apps/web/src/app/page.tsx`, `apps/web/src/app/invite/[token]/page.tsx`, `apps/web/src/app/vault/page.tsx`, `apps/web/src/app/vault/circle/page.tsx`
* **Prompt listo para ejecutar (Bloque 2):**
  > Ejecuta únicamente el **Bloque 2** descrito en `ARCHITECTURE_AND_PLAN.md`. En `apps/api`, implementa los endpoints `/api/auth/register-did`, `/api/auth/unlock` (verificando PIN normal vs PIN de coacción con Argon2id) y `/api/circle/invite` + `/api/circle/accept` (creación de `did:t3n` para cada Guardiana y emisión de VC en `T3 Verify` registrando telemetría en `T3TelemetryLog`). En `apps/web` (Next.js App Router con `output: 'export'` y Tailwind CSS), implementa la fachada inicial "Clima Santiago" en `/`, el acceso oculto con PIN, la página pública `/invite/[token]` para que Guardianas creen su `did:t3n`, el componente global `QuickExitBar` (botón persistente + tecla `Escape` que limpia memoria/sessionStorage y redirige con `window.location.replace('https://www.meteochile.gob.cl/')`), y `ChileHelplinesCard` con llamadas 1-toque (`1455`, `133`, `134`, `149`). Verifica `npm run typecheck` y `npm run build` en `apps/web`.
* **Criterios de Aceptación:**
  1. Al entrar a `/` se muestra únicamente "Clima Santiago" sin rastros visuales de app de emergencia.
  2. El gesto de desbloqueo abre el teclado PIN; PIN normal entra a `/vault` y `Escape` o `Quick Exit` redirige inmediatamente a `meteochile.gob.cl` reemplazando el historial.
  3. Un enlace `/invite/[token]` permite registrar un contacto creando un nuevo `did:t3n` y quedando en estado `VERIFIED` con `vcReceiptId`.
  4. `next build` genera la carpeta estática `apps/web/out` sin errores.

---

### Bloque 3: Agente de Emergencia (`Agent Command`: `REAL` / `SIMULATION` / `DURESS`) y Trayecto Seguro ("Acompáñame")

* **Objetivo:** Conectar la delegación de políticas (`updateMemberDelegation` / `fanOutGrant`) e invocación (`invoke()`) de `Agent Command` en TEE, habilitando los modos `REAL`, `SIMULATION` y detección silenciosa `DURESS`, junto al módulo "Acompáñame" (15/30/60 min) con *watchdog* en servidor.
* **Dependencias:** Bloque 2 completado.
* **Archivos a crear/modificar:**
  - `apps/api/src/routes/emergency.ts`, `apps/api/src/routes/journeys.ts`, `apps/api/src/jobs/journey-watchdog.ts`
  - `apps/api/src/t3/t3-live-gateway.ts` (completar `delegatePolicy` con `fanOutGrant` y `invokeAgentCommand`)
  - `apps/web/src/app/vault/page.tsx` (selector explícito `SIMULATION` vs `REAL` + botón de emergencia)
  - `apps/web/src/app/vault/journey/page.tsx` (temporizador 15/30/60 min + check-in con PIN Normal o Duress)
* **Prompt listo para ejecutar (Bloque 3):**
  > Ejecuta únicamente el **Bloque 3** descrito en `ARCHITECTURE_AND_PLAN.md`. Completa en `apps/api` la delegación granular de funciones con `updateMemberDelegation` / `fanOutGrant` y la invocación stateless `invoke()` de `Agent Command`, implementando `/api/emergency/policy`, `/api/emergency/trigger` (soportando `REAL`, `SIMULATION` y flag silencioso `isDuress`) y `/api/journeys` (`start`, `checkin`, `active`) más el job `journey-watchdog.ts` que escala automáticamente trayectos expirados cada 15 segundos. En `apps/web`, implementa el botón de emergencia con toggle explícito `SIMULATION` / `REAL` (mostrando el `merkleRoot` e `invokeId` en simulacros) y la vista `/vault/journey` ("Acompáñame") con validación de PIN al finalizar: si se ingresa el PIN de coacción, la UI debe simular cierre exitoso sin alertar al agresor mientras el backend ejecuta la alerta silenciosa. Verifica con pruebas de integración contra la API.
* **Criterios de Aceptación:**
  1. En modo `SIMULATION`, activar el botón de emergencia ejecuta el flujo T3, devuelve `t3InvokeId` y `merkleRoot`, suma consumo en `T3TelemetryLog` y **no** dispara alertas reales al círculo.
  2. Ingresar el PIN de Coacción en `/vault` o al cerrar un trayecto en `/vault/journey` muestra una pantalla inofensiva ("Clima Santiago" / "Llegada confirmada") mientras crea un `EmergencyEvent` con `isDuress: true` en el backend.
  3. Un trayecto cuyo `expiresAt` vence sin check-in pasa automáticamente a `ESCALATED_TIMEOUT` vía `journey-watchdog.ts`.

---

### Bloque 4: Bóveda Forense E2EE, Dashboard de Tracción T3, PWA y Capacitor Android (`.apk`)

* **Objetivo:** Implementar la Bóveda Forense cifrada en origen (Web Crypto AES-256-GCM + hash SHA-256 + sellado Merkle en `T3 Network`), el Dashboard de impacto/tracción T3 para la evaluación DoraHacks, la configuración completa de PWA (`manifest.json` + `sw.js`) y la integración Capacitor Android lista para compilar `.apk`.
* **Dependencias:** Bloque 3 completado.
* **Archivos a crear/modificar:**
  - `apps/api/src/routes/evidence.ts`, `apps/api/src/routes/metrics.ts`
  - `apps/web/src/lib/web-crypto.ts`, `apps/web/src/lib/native-bridge.ts`
  - `apps/web/src/app/vault/evidence/page.tsx`, `apps/web/src/app/vault/impact/page.tsx`
  - `apps/web/public/manifest.json`, `apps/web/public/sw.js`, `apps/web/public/icons/*`
  - `apps/web/capacitor.config.ts` y configuración de scripts `cap:sync` / `cap:open:android`
* **Prompt listo para ejecutar (Bloque 4):**
  > Ejecuta únicamente el **Bloque 4** descrito en `ARCHITECTURE_AND_PLAN.md`. En `apps/api`, implementa `/api/evidence/seal` (recibe únicamente payload cifrado AES-256-GCM + `sha256` del cliente, guarda el blob opaco en disco/storage y sella `sha256` + timestamp en `tenant.maps` y Ledger Merkle de T3) y `/api/metrics/t3` (agregando `did:t3n` únicos, credenciales emitidas, invocaciones de agente y créditos consumidos). En `apps/web`, implementa `web-crypto.ts` (cifrado en RAM + limpieza de buffers), `native-bridge.ts` (detección PWA vs Capacitor usando `saveToGallery: false`, haptics y geolocalización), las páginas `/vault/evidence` (con descarga de certificado Merkle JSON) y `/vault/impact` (panel de métricas verificables para DoraHacks), además de `manifest.json`, `sw.js` y `capacitor.config.ts` para Android. Verifica `npm run typecheck`, `npm run build` y `npx cap sync android`.
* **Criterios de Aceptación:**
  1. Subir un audio o foto en `/vault/evidence` cifra el archivo en el navegador antes de enviarlo por red; el archivo guardado en `EVIDENCE_STORAGE_DIR` es ilegible sin la llave y cuenta con `merkleRoot` y `t3Timestamp`.
  2. La app pasa auditoría básica de PWA instalable (`manifest.json` + Service Worker registrado) mostrando "Clima Santiago" en el ícono de inicio.
  3. `npm run build` en `apps/web` + `npx cap sync android` concluyen sin errores, dejando el proyecto Android listo para generar `.apk` en Android Studio o Gradle.
