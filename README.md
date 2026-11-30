# Cifrate — Seguridad Personal Soberana, Camuflaje Opcional y Bóveda Forense en Terminal 3 TEE

> **Hackatón:** Terminal 3 Build+Scale Agent Micro Grant (DoraHacks — cierre 24 de diciembre de 2026)  
> **Contexto:** Santiago de Chile · Web / PWA instalable (iOS & Android) + `.apk` Android nativo (`Capacitor 7`)  
> **Demo Web / PWA en vivo:** https://cifrate-nu.vercel.app  
> **Verificador Público Forense:** https://cifrate-nu.vercel.app/verify  
> **API Healthcheck (T3N Testnet live):** https://cifrate-api.onrender.com/health  
> **Arquitectura base:** ver [`ARCHITECTURE_AND_PLAN.md`](./ARCHITECTURE_AND_PLAN.md)

**Cifrate** es una aplicación móvil-primero orientada a la prevención de la violencia de género, acompañamiento de trayectos seguros (**Acompáñame**), coordinación de redes de apoyo vía **WhatsApp Híbrido** y resguardo probatorio de evidencia digital con cifrado de extremo a extremo (E2EE), ejecución verificable dentro de enclaves hardware **Terminal 3 (T3N)** y mecanismos de protección física ante situaciones de coacción.

---

## 1. Integración Verificable con Terminal 3 (`T3N Testnet`)

Todo `@terminal3/t3n-sdk` está estrictamente aislado en el backend Node ESM (`apps/api/src/t3/t3-live-gateway.ts`); el frontend Web/Capacitor nunca importa el SDK ni expone llaves privadas.

| Capacidad | Implementación real en T3N | Impacto en tracción T3 |
| :--- | :--- | :--- |
| **Identidad Soberana (`did:t3n`)** | `createIdentity` provisiona un `did:t3n` real en T3N vía `handshake()` + `authenticate()` con llave efímera en RAM (destruida con `fill(0)` + `signOut()`). Soporta creación directa con PINs o acceso/vinculación opcional vía **Google OIDC** (almacenando solo hashes SHA-256). | **Efecto multiplicador 4x–6x:** 1 usuaria + hasta 5 guardianas = múltiples `did:t3n` únicos. |
| **Círculo de Confianza + WhatsApp** | `issueGuardianCredential` registra la credencial verificable JSON (`GUARDIANA_AUTORIZADA`) en `z:<tid>:guardians` vía `tenantClient.maps.entrySet`, complementado con invitación 1-toque `wa.me` y teléfono opcional cifrado AES-256-GCM. | Emisión auditada de credenciales por cada invitación aceptada. |
| **Contrato TEE en Rust (WASM)** | `contracts/cifrate-safety-tee` (`v0.1.0`) desplegado en T3N Testnet con funciones `save-policy`, `trigger-emergency` y `seal-evidence`. | Ejecución verificable en enclave TDX / SEV-SNP con consumo real de créditos. |
| **Agente Delegado (`Agent Command`)** | `updateMemberDelegation` con `fanOutGrant` autoriza al agente a invocar `trigger-emergency` y `seal-evidence` en modos `SIMULATION`, `REAL` y `DURESS`. | Pruebas seguras en vivo (`SIMULATION`) y **Simulacro Guiado (2 min)** sin falsas alarmas. |
| **Bóveda Forense E2EE + `/verify`** | El cliente cifra en RAM con **AES-256-GCM** y calcula **SHA-256** antes de enviar (audio, foto, documento o bitácora de incidentes); el backend sella el hash y timestamp en TEE y habilita verificación pública Zero-Knowledge en `/verify`. | Evidencia opaca (`.enc` en disco) + recibo Merkle + certificado pericial PDF/JSON. |
| **Telemetría en Vivo** | `/api/metrics/t3` y `/vault/impact` consultan `getBalance()` y `getUsage()` directamente en T3N junto a los contadores de PostgreSQL. | Visibilidad directa de DIDs únicos, operaciones y saldo/cargos T3N. |

---

## 2. Seguridad Física, Camuflaje Opcional y WhatsApp Híbrido

* **Landing Editorial (`/`) + Camuflaje Opcional (`/vault/settings`):** `/` presenta la experiencia editorial con simulador interactivo y líneas de ayuda de Chile. Desde `/vault/settings`, cada usuaria puede elegir su modo de pantalla discreta al iniciar:
  * `NONE` — Portada directa de Cifrate.
  * `CLIMA_SANTIAGO` — Fachada **Clima Santiago** con datos reales de Open-Meteo (acceso por gesto discreto).
  * `CALCULADORA` — Fachada **Calculadora** funcional (acceso mediante secuencia secreta).
* **Login con Google OIDC (Opcional):** Permite iniciar o vincular una cuenta Google en `/vault/settings` guardando únicamente `googleSubHash`, `emailHash` (SHA-256) y `linkedEmailMasked` (sin texto plano de correo ni tokens OAuth persistidos).
* **Salida Rápida (`Quick Exit`):** Botón flotante y tecla `Escape` limpian la sesión en memoria y redirigen con `window.location.replace('https://www.meteochile.gob.cl/')` para impedir regresar con el botón "Atrás".
* **PIN Normal vs. PIN de Coacción (`DURESS`):** Ambos se almacenan únicamente como hash `scrypt` en PostgreSQL. Ingresar el PIN de coacción al desbloquear o cerrar un trayecto simula una pantalla inofensiva mientras dispara silenciosamente `trigger-emergency` en modo `REAL` (`isDuress: true`) y notifica al círculo.
* **WhatsApp Híbrido (`/vault/circle` & `/invite`):**
  * **Invitaciones 1-toque `wa.me`:** Genera un enlace único (`/invite?token=...`) con botón directo a WhatsApp y mensaje neutro/seguro.
  * **Teléfonos Zero-Plaintext:** El número opcional de cada guardiana se cifra en el servidor con **AES-256-GCM** (`phoneCiphertext`), conservando solo `phoneHash` y `phoneMasked` (`+56 9 •••• 1234`).
  * **Alertas automáticas silenciosas:** Ante eventos `REAL`, `DURESS` o expiración de **Acompáñame** (`journey-watchdog.ts`), despacha alertas mediante **Meta WhatsApp Cloud API** (o modo `fallback` verificable cuando no hay credenciales configuradas).
* **Líneas de Ayuda Chile (1 toque):**
  * **1455** — SernamEG (Orientación y Ayuda por Violencia contra las Mujeres)
  * **133** — Carabineros de Chile
  * **134** — Policía de Investigaciones (PDI)
  * **149** — Fono Familia (Carabineros)

---

## 3. Bóveda Forense Avanzada, Certificados Periciales y `/verify`

* **Grabación de Audio 1 Toque en RAM:** En `/vault/evidence`, captura audio directo en memoria con contador `MM:SS` en vivo, cifra con AES-256-GCM y sella su SHA-256 en TEE sin escribir archivos en claro en el almacenamiento público.
* **Bitácora de Incidentes Cifrada E2EE:** Registro estructurado (categoría, comuna/lugar con botón opcional de **GPS aproximado**, y relato cronológico) cifrado en origen antes de sellarse como `DOCUMENT`.
* **Certificados Periciales (PDF imprimible + JSON verificable):** Cada registro sellado permite descargar su certificado JSON (`cifrate-certificado-*.json`) o abrir una vista imprimible a PDF formateada con cadena de custodia para Chile (referencia Ley 21.675, hora `America/Santiago` + UTC, hashes completos y canales oficiales de denuncia).
* **Verificador Público `/verify` (Zero-Knowledge):** Cualquier fiscal, abogada, perito o evaluador puede validar un sello sin iniciar sesión ingresando el `SHA-256` o `Merkle Root`, cargando un certificado `.json` o seleccionando un archivo `.enc` local (calculando el `SHA-256` 100% en RAM del navegador sin subir el archivo).

---

## 4. Estructura del Monorepo

```text
Cifrate/
├── packages/shared/                # DTOs compartidos y constantes Chile (1455, 133, 134, 149)
├── apps/api/                       # Backend Fastify (Node ESM) + Prisma + T3Gateway + Watchdog + WhatsApp
│   ├── Dockerfile                  # Imagen multi-stage Debian slim (Prisma + WASM T3N)
│   └── prisma/schema.prisma        # Modelos Zero-Plaintext + migraciones
├── apps/web/                       # Next.js App Router (output: 'export') + PWA + Capacitor 7 Android
│   ├── src/app/verify/             # Verificador público Zero-Knowledge (/verify)
│   ├── src/app/vault/drill/        # Simulacro Guiado de 2 minutos (/vault/drill)
│   ├── vercel.json                 # Configuración para static hosting en Vercel
│   └── android/                    # Proyecto Android Gradle (cifrate-v2.0-debug.apk)
├── contracts/cifrate-safety-tee/   # Contrato Rust WASM (wasm32-wasip2) para enclave T3N
├── docker-compose.yml              # PostgreSQL 16 local (puerto 5433)
└── render.yaml                     # Blueprint de despliegue público (DB + API Docker + Web Static)
```

---

## 5. Ejecución Local (Desarrollo)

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

## 6. Guía Rápida para Evaluadores / Jueces (DoraHacks)

1. **Onboarding `did:t3n` o Simulacro Guiado:** Ingresa desde `/` ("Entrar a Cifrate") creando tu `did:t3n` con **PIN Normal** y **PIN de Coacción (`DURESS`)** distinto (o con Google OIDC). Una vez dentro, abre **`/vault/drill`** para completar el **Simulacro Guiado de 2 minutos** (4 pasos en modo `SIMULATION` sin disparar alertas reales).
2. **Círculo de Confianza + WhatsApp (`/vault/circle`):** Genera una invitación con alias y teléfono WhatsApp opcional, usa el botón **1-toque "Enviar por WhatsApp"** o abre `/invite?token=...` en otra pestaña. La guardiana obtendrá su propio `did:t3n` y una credencial verificable en `z:<tid>:guardians`.
3. **Agente TEE en Modo `SIMULATION` (`/vault`):** Selecciona `SIMULATION` y activa el botón de emergencia para ejecutar `trigger-emergency` en T3N Testnet obteniendo `t3InvokeId` y `merkleRoot`.
4. **Acompáñame (`/vault/journey`):** Inicia un trayecto (`15`, `30` o `60` min). Prueba cerrarlo con tu PIN normal o con el PIN de coacción (la UI simulará llegada normal mientras escala silenciosamente en backend). El *watchdog* de servidor (`journey-watchdog.ts`) escala automáticamente cada 15s si expira sin check-in.
5. **Bóveda Forense y Verificador (`/vault/evidence` → `/verify`):** Graba un audio en RAM o registra una **Bitácora de Incidente**, exporta el **Certificado PDF / JSON** y compruébalo sin iniciar sesión en **`/verify`**.
6. **Camuflaje Opcional (`/vault/settings`):** Activa **Clima Santiago** o **Calculadora** para probar el comportamiento de pantalla discreta en el dispositivo.
7. **Dashboard de Tracción (`/vault/impact`):** Revisa DIDs únicos creados, invocaciones, evidencias selladas y saldo/cargos reales del ledger T3N.

---

## 7. Móvil: iPhone (iOS PWA) y APK Android (`Capacitor 7`)

### Instalación en iPhone (iOS vía Safari)
Por diseño de privacidad y seguridad física, la versión de iPhone funciona como **PWA optimizada para iOS** (pantalla completa sin barra de Safari y soporte para *Dynamic Island / safe-areas*), evitando dejar historial de descarga en la App Store o cuentas familiares de iCloud:
1. Abre **`https://cifrate-nu.vercel.app`** en **Safari** desde el iPhone.
2. Toca el botón **Compartir** (cuadrado con flecha hacia arriba).
3. Selecciona **Agregar a inicio** (*Add to Home Screen*).

### APK Android Nativo (`v2.0` con Camera, Geolocation y Haptics)
Integra `@capacitor/camera` (con **`saveToGallery: false`** estricto para capturar directo a RAM sin dejar rastro en la galería), `@capacitor/geolocation` (ubicación aproximada opcional en bitácoras) y `@capacitor/haptics` (vibración silenciosa de confirmación), junto al ícono oficial de **Cifrate**.

Para recompilar `apps/web/android/app/build/outputs/apk/debug/cifrate-v2.0-debug.apk`:

```powershell
# 1. Compilar web estática apuntando a la API HTTPS de producción y sincronizar Capacitor
$env:NEXT_PUBLIC_API_URL = "https://cifrate-api.onrender.com"
npm run build:apk-prep

# 2. Compilar APK usando OpenJDK 21 (JBR de Android Studio)
$env:JAVA_HOME = "C:\Program Files\Android\Android Studio\jbr"
cd apps\web\android
.\gradlew.bat assembleDebug --no-daemon
```

> [!IMPORTANT]
> Como `capacitor.config.ts` usa `androidScheme: "https"` y `allowMixedContent: false`, para que el `.apk` en un teléfono físico se comunique con el backend debes compilar `apps/web` con `NEXT_PUBLIC_API_URL` apuntando a una URL **HTTPS** pública (o usar `adb reverse tcp:4000 tcp:4000` en pruebas locales por USB).

---

## 8. Despliegue Público

### Opción A: Blueprint con un clic en Render (`render.yaml`)
El repositorio incluye [`render.yaml`](./render.yaml) con:
* Base de datos PostgreSQL (`cifrate-db`).
* Servicio Docker `cifrate-api` usando [`apps/api/Dockerfile`](./apps/api/Dockerfile) (ejecuta `prisma migrate deploy` automáticamente al arrancar y expone `/health`).
* Sitio estático `cifrate-web` publicado desde `apps/web/out`.

Variables recomendadas tras crear el Blueprint en Render:
* **En `cifrate-api`:**
  * Obligatorias T3N + CORS: `T3N_API_KEY`, `T3N_AGENT_API_KEY`, `T3N_CONTRACT_ID`, `CORS_ORIGIN` (incluyendo dominio web y `https://localhost`, separados por coma).
  * Opcionales Google OIDC: `GOOGLE_CLIENT_ID`.
  * Opcionales WhatsApp Cloud API: `WHATSAPP_MODE` (`auto`), `WHATSAPP_PHONE_NUMBER_ID`, `WHATSAPP_ACCESS_TOKEN`, `WHATSAPP_TEMPLATE_NAME` (si quedan vacías, opera en modo `fallback` verificable) y `CONTACT_ENCRYPTION_KEY` (autogenerada en `render.yaml`).
* **En `cifrate-web`:**
  * `NEXT_PUBLIC_API_URL` con la URL HTTPS de `cifrate-api` y opcionalmente `NEXT_PUBLIC_GOOGLE_CLIENT_ID`.

### Opción B: Frontend en Vercel + Backend Docker (Render / Railway / Fly.io)
* Despliega `apps/api/Dockerfile` en tu proveedor de contenedores configurando las variables de [`apps/api/.env.example`](./apps/api/.env.example).
* Importa el proyecto en Vercel seleccionando `apps/web` como *Root Directory* (usará automáticamente [`apps/web/vercel.json`](./apps/web/vercel.json)) y define `NEXT_PUBLIC_API_URL` (y opcionalmente `NEXT_PUBLIC_GOOGLE_CLIENT_ID`).
