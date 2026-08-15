# Portal SFA

**Proveedor de Servicios de Iniciación de Pagos (PSIP)** conforme a la
**NCG N°514** de la CMF y la **Ley Fintec (Ley 21.521)**. Permite a un usuario
final iniciar una **Transferencia Electrónica de Fondos (TEF)** desde una cuenta
en un banco (IPC) hacia una cuenta en otro banco, actuando como intermediario
regulado que solicita la ejecución del pago a través de las APIs del banco de
origen **sin custodiar ni mover fondos directamente**.

> Estado actual: **Fase 1 — Sandbox interno (mock)**. No se activan rutas de
> producción con dinero real.

## Roles en el SFA

- **IPC**: Institución Proveedora de Cuentas (banco que permite iniciar pagos).
- **PSIP**: Proveedor de Servicios de Iniciación de Pagos (este sistema).
- Apoyado en el **Directorio de Participantes (DP)** centralizado de la CMF.

## Estándares técnicos (Tabla N°1 de la NCG 514)

| Elemento | Estándar |
|---|---|
| API | OpenAPI 3.1 (`packages/shared/api/ipc-simulator.yaml`) |
| Mensajería | JSON |
| Arquitectura | REST / RESTful |
| Diccionario de datos | ISO 20022 (pacs.008) |
| AuthN/AuthZ | OAuth 2.0 + OpenID Connect, FAPI 2.0 |
| Consentimiento | Rich Authorization Requests (RFC 9396) + Grant Management |
| Transporte | **mTLS sobre TLS 1.3** |
| Tokens | JWT no opaco (leíbles `authorization_details`) |
| Registro | Dynamic Client Registration (RFC 7591/7592) |
| Certificados | X.509v3 EV (mTLS + Message Signing) |
| Idempotencia | Obligatoria en iniciación de pago |
| Rendimiento | Iniciación de pago ≤ 800 ms; disponibilidad ≥95% diaria / ≥99,5% mensual |
| Revocación | Webhook ≤ 5 min; el PSIP corta acceso y borra datos de inmediato |
| Panel de consentimientos | Pendiente / Rechazado / Autorizado / Revocado / Expirado |

## Estructura del monorepo

```text
packages/
├── shared/            # Contrato OpenAPI 3.1, tipos ISO 20022, auth RAR/firma
├── directory-server/  # Mock del Directorio de Participantes (CMF)
├── bank-simulator/    # IPC simulado (OAuth2/OIDC, FAPI2.0, RAR, DCR, mTLS)
├── backend-gateway/   # PSIP orquestador (NestJS)
├── web/               # App web (Next.js)
├── mobile/            # App móvil (React Native / Expo)
└── e2e/               # Pruebas de flujo, rendimiento ≤800ms e idempotencia
```

## Requisitos previos

- Node.js ≥ 20
- pnpm ≥ 9 (`npm i -g pnpm@9`)

## Puesta en marcha (sandbox interno)

```bash
pnpm install

# Genera los certificados mTLS de desarrollo (carpeta certs/, ignorada por git)
pnpm generate:certs

# Compila todos los paquetes
pnpm build

# Ejecuta la suite e2e (flujo completo, rendimiento ≤800ms, idempotencia)
pnpm e2e
```

Levantar los servicios para probar la app web:

```bash
# Terminal 1 - Directorio de Participantes
pnpm --filter @paysil/directory-server start:dev
# Terminal 2 - IPC simulado (HTTPS + mTLS)
pnpm --filter @paysil/bank-simulator start:dev
# Terminal 3 - Gateway PSIP
pnpm --filter @paysil/backend-gateway start:dev
# Terminal 4 - App web
pnpm --filter @paysil/web dev
```

## Seguridad y cumplimiento

- **Ninguna credencial, certificado privado o secreto se sube al repo.**
  Usar un gestor de secretos (Vault, AWS Secrets Manager, etc.) en producción;
  la plantilla de entorno está en `.env.example`.
- Todo el tráfico entre servicios (incluido el mock) usa **TLS 1.3 + mTLS**
  (ver `packages/bank-simulator/src/main.ts` y
  `packages/backend-gateway/src/security/security.service.ts`).
- El flujo de autenticación es **redirect flow**: Portal SFA nunca ve ni
  almacena las credenciales bancarias del usuario.
- Cada solicitud de iniciación de pago lleva una **clave de idempotencia**
  única y el backend rechaza duplicados (409).
- El campo **`purpose`** se muestra en español antes de autorizar (≤300 chars,
  informativo).

## Fases futuras

1. ✅ **Sandbox interno** (mock de IPC + DP + flujo end-to-end).
2. ⏳ **Sandbox CMF**: adaptar conectores al ambiente de pruebas público
   (Anexo N°3, Sección IV) cuando existan bancos con sandbox disponible.
3. ⛔ **Producción**: solo tras el registro como PSIP ante la CMF, garantías
   exigidas, certificado EV y informe de conformidad FAPI 2.0/OIDF de un
   tercero independiente.

## Capacidades implementadas (Fase 1)

- **Autenticación web**: sesión JWT por cookie httpOnly en el gateway
  (`/api/auth/login|logout|me`), página `/login` y rutas protegidas. Usuarios
  demo: `demo` / `demo123` (configurables vía `MOCK_USERS`).
- **Pagos recurrentes**: TEF recurrente (monto fijo/variable) con frecuencia y
  monto máximo, end-to-end en la app web.
- **Historial persistido**: `StorageService` persiste pagos y consentimientos
  en `DATA_FILE` (JSON); se sirve en `/api/payments/history` y en la página
  `/historial`.
