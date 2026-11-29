# Cifrate — Seguridad Personal Camuflada y Bóveda Forense en Terminal 3 TEE

> **Hackatón:** Terminal 3 Build+Scale Agent Micro Grant (DoraHacks — cierre 24 de diciembre de 2026)  
> **Contexto:** Santiago de Chile · PWA camuflada (**Clima Santiago**) + `.apk` Android (Capacitor)  
> **Demo Web / PWA en vivo:** https://cifrate-nu.vercel.app  
> **API Healthcheck (T3N Testnet live):** https://cifrate-api.onrender.com/health  
> **Arquitectura detallada:** ver [`ARCHITECTURE_AND_PLAN.md`](./ARCHITECTURE_AND_PLAN.md)

**Cifrate** es una aplicación móvil-primero orientada a la prevención de la violencia de género, acompañamiento de trayectos seguros (**Acompáñame**) y resguardo probatorio de evidencia digital con cifrado de extremo a extremo (E2EE), ejecución verificable dentro de enclaves hardware **Terminal 3 (T3N)** y mecanismos de protección física ante situaciones de coacción.

---

## 1. Integración Verificable con Terminal 3 (`T3N Testnet`)

Todo `@terminal3/t3n-sdk` está estrictamente aislado en el backend Node ESM (`apps/api/src/t3/t3-live-gateway.ts`); el frontend Web/Capacitor nunca importa el SDK ni expone llaves privadas.

| Capacidad | Implementación real en T3N | Impacto en tracción T3 |
| :--- | :--- | :--- |
| **Identidad Soberana (`did:t3n`)** | `createIdentity` provisiona un `did:t3n` real en T3N vía `handshake()` + `authenticate()` con llave efímera en RAM (destruida con `fill(0)` + `signOut()`). | **Efecto multiplicador 4x–6x:** 1 usuaria + hasta 5 guardianas = múltiples `did:t3n` únicos. |
| **Círculo de Confianza** | `issueGuardianCredential` registra la credencial verificable JSON (`GUARDIANA_AUTORIZADA`) en el mapa privado `z:<tid>:guardians` vía `tenantClient.maps.entrySet`. | Emisión auditada de credenciales por cada enlace de invitación aceptado. |
| **Contrato TEE en Rust (WASM)** | `contracts/cifrate-safety-tee` (`v0.1.0`) desplegado en T3N Testnet con funciones `save-policy`, `trigger-emergency` y `seal-evidence`. | Ejecución verificable en enclave TDX / SEV-SNP con consumo real de créditos. |
| **Agente Delegado (`Agent Command`)** | `updateMemberDelegation` con `fanOutGrant` autoriza al agente a invocar `trigger-emergency` y `seal-evidence` en modos `SIMULATION`, `REAL` y `DURESS`. | Pruebas seguras en vivo (`SIMULATION`) sin disparar falsas alarmas. |
| **Bóveda Forense E2EE** | El cliente cifra en RAM con **AES-256-GCM** y calcula **SHA-256** antes de enviar; el backend sella el hash y timestamp en el enclave TEE. | Evidencia opaca (`ciphertext` en disco) + recibo Merkle verificable. |
| **Telemetría en Vivo** | `/api/metrics/t3` y `/vault/impact` consultan `getBalance()` y `getUsage()` directamente en T3N junto a los contadores de PostgreSQL. | Visibilidad directa de DIDs únicos, operaciones y saldo/cargos T3N. |

---

## 2. Seguridad Física, Camuflaje y Contexto Chile

* **Fachada Neutra (`/`):** La aplicación abre como **Clima Santiago** (pronóstico meteorológico local), sin referencias visibles a emergencia o violencia.
* **Salida Rápida (`Quick Exit`):** Botón flotante y tecla `Escape` limpian la sesión en memoria y redirigen con `window.location.replace('https://www.meteochile.gob.cl/')` para impedir regresar con el botón "Atrás".
* **PIN Normal vs. PIN de Coacción (`DURESS`):** Ambos se almacenan únicamente como hash `scrypt` en PostgreSQL. Ingresar el PIN de coacción al desbloquear o cerrar un trayecto simula una pantalla inofensiva mientras dispara silenciosamente `trigger-emergency` en modo `REAL` (`isDuress: true`).
* **Líneas de Ayuda Chile (1 toque):**
  * **1455** — SernamEG (Orientación y Ayuda por Violencia contra las Mujeres)
  * **133** — Carabineros de Chile
  * **134** — Policía de Investigaciones (PDI)
  * **149** — Fono Familia (Carabineros)
* **Zero-Plaintext / Zero-Secrets:** PostgreSQL guarda solo DIDs, hashes `scrypt`, estados y referencias a blobs cifrados; las llaves efímeras y DEKs nunca se persisten en base de datos.

---

## 3. Estructura del Monorepo

```text
Cifrate/
├── packages/shared/                # DTOs compartidos y constantes Chile (1455, 133, 134, 149)
├── apps/api/                       # Backend Fastify (Node ESM) + Prisma + T3Gateway + Watchdog
│   ├── Dockerfile                  # Imagen multi-stage Debian slim (Prisma + WASM T3N)
│   └── prisma/schema.prisma        # 7 modelos Zero-Plaintext
├── apps/web/                       # Next.js App Router (output: 'export') + PWA + Capacitor Android
│   ├── vercel.json                 # Configuración opcional para static hosting en Vercel
│   └── android/                    # Proyecto Android Gradle (cifrate-v1.0-debug.apk)
├── contracts/cifrate-safety-tee/   # Contrato Rust WASM (wasm32-wasip2) para enclave T3N
├── docker-compose.yml              # PostgreSQL 16 local (puerto 5433)
└── render.yaml                     # Blueprint de despliegue público (DB + API Docker + Web Static)
```

---

## 4. Ejecución Local (Desarrollo)

### Requisitos previos
* Node.js `22+` (probado en `v24.18.0`) y `npm`
* Docker Desktop (para PostgreSQL local en puerto `5433`)
* Credenciales de T3N Testnet (`T3N_API_KEY`, `T3N_AGENT_API_KEY`, `T3N_CONTRACT_ID`) si se usa `T3_MODE="live"` (o `T3_MODE="mock"` para desarrollo offline)

### Pasos

```powershell
# 1. Instalar dependencias de todos los workspaces
npm install

# 2. Levantar PostgreSQL local
npm run db:up

# 3. Configurar variables de entorno
copy apps\api\.env.example apps\api\.env
copy apps\web\.env.example apps\web\.env.local

# 4. Compilar paquete compartido y aplicar migraciones
npm run build:shared
npm run db:migrate

# 5. (Opcional) Verificar provisión real de DIDs, VC y ledger en T3N Testnet
npm run t3:verify-identity -w @cifrate/api

# 6. Levantar API (:4000) y Web (:3000) en paralelo
npm run dev
```

---

## 5. Guía Rápida para Evaluadores / Jueces (DoraHacks)

1. **Fachada Camuflada:** Abre `/` — verás **Clima Santiago**. Mantén presionado o activa el disparador discreto de temperatura para abrir el teclado de acceso.
2. **Onboarding `did:t3n`:** Crea tu identidad soberana definiendo un **PIN Normal** y un **PIN de Coacción (`DURESS`)** distinto.
3. **Círculo de Confianza (`/vault/circle`):** Genera un enlace de invitación y ábrelo en otra pestaña (`/invite?token=...`). La guardiana obtendrá su propio `did:t3n` y una credencial registrada en `z:<tid>:guardians`.
4. **Agente TEE en Modo `SIMULATION` (`/vault`):** Selecciona `SIMULATION` y activa el botón de emergencia para ejecutar `trigger-emergency` en T3N Testnet sin alertar contactos reales, obteniendo `t3InvokeId` y `merkleRoot`.
5. **Acompáñame (`/vault/journey`):** Inicia un trayecto (`15`, `30` o `60` min). Prueba cerrarlo con tu PIN normal o con el PIN de coacción (la UI simulará llegada normal mientras escala silenciosamente en backend). El *watchdog* de servidor (`journey-watchdog.ts`) escala automáticamente cada 15s si expira sin check-in.
6. **Bóveda Forense (`/vault/evidence`):** Sube o captura una imagen/audio; el navegador cifra en RAM (`AES-256-GCM`), envía solo el blob opaco + `SHA-256` y sella el hash en T3N.
7. **Dashboard de Tracción (`/vault/impact`):** Revisa DIDs únicos creados, invocaciones, evidencias selladas y saldo/cargos reales del ledger T3N.

---

## 6. Móvil: iPhone (iOS) y APK Android (Capacitor)

### Instalación en iPhone (iOS vía Safari)
Por diseño de privacidad y seguridad física, la versión de iPhone funciona como **PWA optimizada para iOS** (con ícono PNG dedicado *Clima Santiago*, pantalla completa sin barra de Safari y soporte para *Dynamic Island / safe-areas*), evitando dejar historial de descarga en la App Store o cuentas familiares de iCloud:
1. Abre **`https://cifrate-nu.vercel.app`** en **Safari** desde el iPhone.
2. Toca el botón **Compartir** (cuadrado con flecha hacia arriba).
3. Selecciona **Agregar a inicio** (*Add to Home Screen*) y confirma como **Clima Santiago**.

### Compilación de APK Android (Capacitor)

Para generar `apps/web/android/app/build/outputs/apk/debug/cifrate-v1.0-debug.apk`:

```powershell
# 1. Compilar web estática (con NEXT_PUBLIC_API_URL apuntando a tu API HTTPS) y sincronizar Capacitor
npm run build:apk-prep

# 2. Compilar APK usando OpenJDK 21 (ej. JBR de Android Studio)
$env:JAVA_HOME = "C:\Program Files\Android\Android Studio\jbr"
cd apps\web\android
.\gradlew.bat assembleDebug --no-daemon
```

> [!IMPORTANT]
> Como `capacitor.config.ts` usa `androidScheme: "https"` y `allowMixedContent: false`, para que el `.apk` en un teléfono físico se comunique con el backend debes compilar `apps/web` con `NEXT_PUBLIC_API_URL` apuntando a una URL **HTTPS** pública (o usar `adb reverse tcp:4000 tcp:4000` en pruebas locales por USB).

---

## 7. Despliegue Público

### Opción A: Blueprint con un clic en Render (`render.yaml`)
El repositorio incluye [`render.yaml`](./render.yaml) con:
* Base de datos PostgreSQL (`cifrate-db`).
* Servicio Docker `cifrate-api` usando [`apps/api/Dockerfile`](./apps/api/Dockerfile) (ejecuta `prisma migrate deploy` automáticamente al arrancar y expone `/health`).
* Sitio estático `cifrate-web` publicado desde `apps/web/out`.

Tras crear el Blueprint en Render:
1. Completa en `cifrate-api` las variables privadas: `T3N_API_KEY`, `T3N_AGENT_API_KEY`, `T3N_CONTRACT_ID` y `CORS_ORIGIN` (incluyendo la URL pública de `cifrate-web` y `https://localhost`, separados por coma).
2. Configura en `cifrate-web` la variable `NEXT_PUBLIC_API_URL` con la URL HTTPS asignada a `cifrate-api` y dispara un redeploy del sitio estático.

### Opción B: Frontend en Vercel + Backend Docker (Render / Railway / Fly.io)
* Despliega `apps/api/Dockerfile` en tu proveedor de contenedores configurando las variables de [`apps/api/.env.example`](./apps/api/.env.example).
* Importa el proyecto en Vercel seleccionando `apps/web` como *Root Directory* (usará automáticamente [`apps/web/vercel.json`](./apps/web/vercel.json)) y define `NEXT_PUBLIC_API_URL` con la URL HTTPS de la API.
