# Inventario de la superficie · datos recogidos
Encargo: inventario de puntos de entrada del área 2 (Seguridad), limitado al diff (`diff-B.txt`, `diff-F.txt`). Sin valorar severidad.
Modelo: claude-haiku-5-5 (Haiku 5.5)

Criterio de «(diff)»: la ruta de la declaración puede no estar en el diff; se marca «(diff)» cuando el handler (controller) está en `diff-B.txt`.

## 1. Backend · rutas de `auth`, `users` y `reports` (M = 24)

Protecciones globales previas a los routers (`Stockly-B/src/app.ts`): `helmet()` :25 · `cors(` :27 · `express.json` / `urlencoded` :70-72 · `cookieParser()` :73 · limitador global `crearLimitadorGlobal` :82 (condicionado) · `csrfProtection` :86 · montaje `app.use("/api/v1", router)` :88.

### 1.1 Auth (13 rutas) · `src/modules/auth/auth.routes.ts`

| ID | Método y ruta (prefijo `/api/v1/auth`) | archivo:línea (declaración) | Protección visible en la declaración | Handler (controller) | Marca |
|---|---|---|---|---|---|
| B-01 | POST `/register` | auth.routes.ts:20 | `authRegisterLimiter`, `validate(registerSchema)`; sin `requireAuth` | `authController.register` · auth.controller.ts:68 | (diff) |
| B-02 | POST `/verify-email` | auth.routes.ts:21 | `validate(verifyEmailSchema)`; sin limitador ni `requireAuth` | `verifyEmail` · auth.controller.ts:76 | (diff) |
| B-03 | POST `/resend-verification` | auth.routes.ts:22 | `authRegisterLimiter`, `validate(emailSchema)`; sin `requireAuth` | `resendVerification` · auth.controller.ts:82 | (diff) |
| B-04 | POST `/login` | auth.routes.ts:23 | `authStrictLimiter`, `validate(loginSchema)` | `login` · auth.controller.ts:88 | (diff) |
| B-05 | POST `/logout` | auth.routes.ts:24 | ninguna (sin `requireAuth`; usa la cookie `refreshToken`) | `logout` · auth.controller.ts:95 | (diff) |
| B-06 | GET `/me` | auth.routes.ts:25 | `requireAuth` | `me` · auth.controller.ts:116 | (diff) |
| B-07 | POST `/refresh` | auth.routes.ts:26 | ninguna (sin `requireAuth`; usa la cookie `refreshToken`) | `refresh` · auth.controller.ts:107 | (diff) |
| B-08 | POST `/forgot-password` | auth.routes.ts:27 | `authStrictLimiter`, `validate(emailSchema)` | `forgotPassword` · auth.controller.ts:122 | (diff) |
| B-09 | POST `/reset-password/check` | auth.routes.ts:29 | `authStrictLimiter`, `validate(checkResetTokenSchema)` | `checkResetToken` · auth.controller.ts:128 | (diff) |
| B-10 | POST `/reset-password` | auth.routes.ts:30 | `authStrictLimiter`, `validate(resetPasswordSchema)` | `resetPassword` · auth.controller.ts:134 | (diff) |
| B-11 | PUT `/me` | auth.routes.ts:31 | `requireAuth`, `validate(updateProfileSchema)` | `updateProfile` · auth.controller.ts:140 | (diff) |
| B-12 | PATCH `/me/password` | auth.routes.ts:32 | `requireAuth`, `validate(updatePasswordSchema)` | `updatePassword` · auth.controller.ts:152 | (diff) |
| B-13 | PATCH `/me/idioma` | auth.routes.ts:35 | `requireAuth`, `validate(idiomaSchema)` | `updateIdioma` · auth.controller.ts:146 | (diff) |

Rutas de auth en `PERMISOS` (`src/contratos/api.ts:74`): ninguna. No hay filas `"… /auth/…"` ni `"… /me…"` en la tabla.

### 1.2 Users (6 rutas) · `src/modules/users/users.routes.ts`

`usersRouter.use(requireAuth)` en users.routes.ts:11 se aplica a todas las rutas del router.

| ID | Método y ruta (prefijo `/api/v1/users`) | archivo:línea (declaración) | Protección visible en la declaración | Handler (controller) | Marca |
|---|---|---|---|---|---|
| B-14 | GET `/` | users.routes.ts:13 | `requireAuth` (global :11), `permitir("GET /users")`, `PERMISOS` = SOLO_ADMIN | `usersController.getAll` · users.controller.ts:8 | (diff) |
| B-15 | POST `/` | users.routes.ts:15 | `requireAuth` (:11), `permitir("POST /users")`, `validate(invitarUsuarioSchema)` | `usersController.invite` · users.controller.ts:15 | (diff) |
| B-16 | GET `/:id` | users.routes.ts:16 | `requireAuth` (:11), `permitir("GET /users/:id")` | `usersController.getById` · users.controller.ts:26 | (diff) |
| B-17 | PATCH `/:id/role` | users.routes.ts:17-25 | `requireAuth` (:11), `permitir("PATCH /users/:id/role")`, `validate(z.object({ role: rolAsignableSchema }))` | `usersController.updateRole` · users.controller.ts:33 | (diff) |
| B-18 | PATCH `/:id/activate` | users.routes.ts:26 | `requireAuth` (:11), `permitir("PATCH /users/:id/activate")` | `usersController.activate` · users.controller.ts:52 | (diff) |
| B-19 | PATCH `/:id/deactivate` | users.routes.ts:27 | `requireAuth` (:11), `permitir("PATCH /users/:id/deactivate")` | `usersController.deactivate` · users.controller.ts:59 | (diff) |

`requireAuth` y `permitir` vienen de `src/shared/middlewares/auth.middleware.ts`; `permitir` es `requireRole(...PERMISOS[ruta])` (auth.middleware.ts:68-70).

### 1.3 Reports (5 rutas) · `src/modules/reports/index.ts`

`reportsRouter.use(requireAuth)` en reports/index.ts:7 se aplica a todas las rutas del router. El router (`index.ts`) no está en `diff-B.txt`; sus handlers sí están en `reports.controller.ts`.

| ID | Método y ruta (prefijo `/api/v1/reports`) | archivo:línea (declaración) | Protección visible en la declaración | Handler (controller) | Marca |
|---|---|---|---|---|---|
| B-20 | GET `/` | reports/index.ts:8 | `requireAuth` (:7), `permitir("GET /reports")`, `PERMISOS` = TODOS | `reportsController.getSummary` · reports.controller.ts:11 | (diff) |
| B-21 | GET `/period` | reports/index.ts:9 | `requireAuth` (:7), `permitir("GET /reports/period")`, TODOS | `reportsController.getPeriod` · reports.controller.ts:44 | (diff) |
| B-22 | GET `/abc` | reports/index.ts:10 | `requireAuth` (:7), `permitir("GET /reports/abc")`, TODOS | `reportsController.getAbc` · reports.controller.ts:101 | (diff) |
| B-23 | GET `/expiring` | reports/index.ts:11 | `requireAuth` (:7), `permitir("GET /reports/expiring")`, TODOS | `reportsController.getExpiring` · reports.controller.ts:121 | (diff) |
| B-24 | GET `/attention` | reports/index.ts:12 | `requireAuth` (:7), `permitir("GET /reports/attention")`, TODOS | `reportsController.getAttention` · reports.controller.ts:112 | (diff) |

### 1.4 Tabla `PERMISOS` (`Stockly-B/src/contratos/api.ts:74`), filas de estas rutas

| Clave en `PERMISOS` | Valor | archivo:línea |
|---|---|---|
| `"GET /reports"` | TODOS (`["ADMIN","USER","WAREHOUSE","SELLER"]`) | api.ts:167 |
| `"GET /reports/attention"` | TODOS | api.ts:169 |
| `"GET /reports/period"` | TODOS | api.ts:170 |
| `"GET /reports/abc"` | TODOS | api.ts:171 |
| `"GET /reports/expiring"` | TODOS | api.ts:173 |
| `"GET /users"` | SOLO_ADMIN (`["ADMIN"]`) | api.ts:175 |
| `"POST /users"` | SOLO_ADMIN | api.ts:176 |
| `"GET /users/:id"` | SOLO_ADMIN | api.ts:177 |
| `"PATCH /users/:id/role"` | SOLO_ADMIN | api.ts:178 |
| `"PATCH /users/:id/activate"` | SOLO_ADMIN | api.ts:179 |
| `"PATCH /users/:id/deactivate"` | SOLO_ADMIN | api.ts:180 |

Definiciones de grupos: `TODOS` api.ts:46, `SOLO_ADMIN` api.ts:47, `ALMACEN` api.ts:48.

Nota: en `reports.controller.ts`, `getSummary` (:11) y `getPeriod` (:44) reciben `format=pdf` y `format=csv` por query (`req.query.format`, :15 y :46). `getPeriod` aplica `conImportes` según `req.userRole === "ADMIN"` (:48). `getExpiring` pasa `req.query` completo a `caducidadesService.informe` (:123). `getPeriod` pasa `req.query` a `reportsService.getPeriod` (:73).

### 1.5 Totales backend

| Módulo | Rutas | Marcadas (diff) |
|---|---|---|
| auth | 13 | 13 |
| users | 6 | 6 |
| reports | 5 | 5 |
| **Total M** | **24** | **24** |

Búsqueda de declaraciones: `\.(get|post|put|patch|delete|all|use)\(` sobre `src/modules/auth`, `src/modules/users`, `src/modules/reports` (sin tests). Coinciden solo las de los `*.routes.ts` y `reports/index.ts` listadas arriba.

## 2. Backend · otras entradas del exterior en archivos del diff

### 2.1 Scripts de carga (`Stockly-B/load/`, en diff-B)

| Entrada | archivo:línea | Qué lee |
|---|---|---|
| `load/ejecutar.js` | :27 | `process.argv` (`--base=`, y otros `--nombre=`) vía `argumento()` |
| `load/ejecutar.js` | :31 | `BASE` desde argumento, por defecto `Stockly_carga` |
| `load/ejecutar.js` | :48 | Construye `DATABASE_URL` con `entorno.PGUSER` / `PGPASSWORD` (credenciales, no se muestran) |
| `load/ejecutar.js` | :52-53 | Pasa `...process.env` y `DATABASE_URL` a un proceso hijo |
| `load/ejecutar.js` | :86 | `fetch` a `http://localhost:${PUERTO}/api/v1/health` |
| `load/ejecutar.js` | :106-108 | Variables al contenedor: `BASE_URL`, `SIN_CALIENTE` desde `process.argv.includes("--sin-caliente")` |
| `load/movimientos.js` | :23 | `__ENV.BASE_URL` (k6) |
| `load/movimientos.js` | :96 | `POST ${BASE}/auth/login` con `USUARIO` y `CLAVE` (de entorno, no se muestran) |
| `load/movimientos.js` | :114, :125, :151, :158, :164, :191 | Peticiones GET/POST a `${BASE}/products...` con `${id}` e `${idCaliente}` de respuestas previas |
| `load/movimientos.js` | :179-180 | `${BASE}/reports` y `${BASE}${ruta}` seleccionado por `__ENV.PANEL` |
| `load/sembrar.js` | :26 | `process.argv` (`--nombre=`) vía `argumento()` |
| `load/sembrar.js` | :32 | `BASE` desde argumento, por defecto `Stockly_carga` |

### 2.2 CLIs (`src/cli`)

Ningún archivo de `src/cli/` está en `diff-B.txt`. No se incluyen en la tabla. Como referencia, fuera de alcance: `src/cli/admin-crear.ts:84` lee `process.env.ADMIN_EMAIL`, `ADMIN_PASSWORD`, `ADMIN_NAME`.

### 2.3 Plantillas de correo: interpolaciones de datos del usuario o del negocio

`Stockly-B/src/shared/lib/nodemailer.ts` (en diff-B):

| Dato | archivo:línea | Interpolación | Escape visible |
|---|---|---|---|
| Nombre (saludo, verificación) | nodemailer.ts:87 | `t("comun.saludo", { nombre: escapeHtml(name) })` | `escapeHtml` |
| Token en URL (verificación) | nodemailer.ts:83 | `` `${env.frontendUrl}/auth/confirm-account?token=${token}` `` | ninguno |
| Nombre (saludo, reset) | nodemailer.ts:111 | `escapeHtml(name)` | `escapeHtml` |
| Token en URL (reset) | nodemailer.ts:107 | `` `${env.frontendUrl}/auth/reset-password?token=${token}` `` | ninguno |
| Nombre (cuenta existente) | nodemailer.ts:141 | `escapeHtml(name)` | `escapeHtml` |
| Token en URL (invitación) | nodemailer.ts:177 | `` `…/auth/reset-password?token=${token}&invitacion=1` `` | ninguno |
| Quien invita y negocio (cuerpo HTML) | nodemailer.ts:186-187 | `escapeHtml(invitador)`, `escapeHtml(negocio)` | `escapeHtml` |
| Negocio (cálculo) | nodemailer.ts:179 | `origen.negocio ?? BRAND.name` | n/a |
| Quien invita y negocio (**asunto**) | nodemailer.ts:196 | `t("invitacion.asuntoDe", { invitador, negocio })` | **sin escapar** (comentario en :194: «El asunto es texto, no HTML: sin escapar») |
| Rol (aprobación) | nodemailer.ts:215 | `t(`rol.${rol}`)` | n/a (enum) |
| Nombre (aprobación) | nodemailer.ts:218 | `escapeHtml(name)` | `escapeHtml` |
| Nombre del producto (alerta stock) | nodemailer.ts:244, :254 | `escapeHtml(productName)` → `${safeProduct}` | `escapeHtml` |
| Cifras de stock (alerta stock) | nodemailer.ts:258, :262 | `${currentStock}`, `${minStock}` | n/a (numéricos, sin escape) |
| Nombre del administrador (alerta stock) | nodemailer.ts:267 | `escapeHtml(adminName)` | `escapeHtml` |
| Ruta (resumen) | nodemailer.ts:315 | `${escapeHtml(ruta)}` | `escapeHtml` |
| Total (resumen) | nodemailer.ts:316 | `${total}` | n/a |
| Rango de fechas | nodemailer.ts:354 | `` `${from}T00:00:00Z` `` | n/a |

Plantillas `Stockly-B/src/shared/i18n/correos.es.ts` y `correos.en.ts` (ambos en diff-B). Los huecos son `{clave}` y `traducirCorreo` los sustituye (nodemailer.ts:42, `{ marca: BRAND.name, ...valores }`):

| Plantilla con hueco de usuario o negocio | es (archivo:línea) | en (archivo:línea) |
|---|---|---|
| `{nombre}` (saludo) | correos.es.ts:17 | correos.en.ts:13 |
| `{negocio}`, `{invitador}` (asunto de invitación) | correos.es.ts:49-50 | correos.en.ts:32-33 |
| `{negocio}`, `{invitador}` (cuerpo de invitación) | correos.es.ts:53-54 | correos.en.ts:36-37 |
| `{marca}`, `{rol}` (aprobación) | correos.es.ts (sección «Cuenta aprobada», :58 y siguientes) | correos.en.ts:48, :50 |
| `{producto}`, `{marca}` (asunto stock) | correos.es.ts (sección «stock.asunto») | correos.en.ts:57 |
| `{producto}`, `{actual}`, `{minimo}` (preencabezado stock) | correos.es.ts:73 | correos.en.ts:58 |
| `{producto}` (cuerpo stock) | correos.es.ts (sección «stock.cuerpo») | correos.en.ts:60 |
| `{ordenes}`, `{importe}`, `{pendientes}`, `{stockBajo}` (resumen) | correos.es.ts:93 | correos.en.ts:76 |

Origen de `invitador` y `negocio` (de base de datos, no de la petición): `auth.service.ts:257-259` (`prisma.user.findUnique` del invitador, `settingsService.negocio()`) y `users.service.ts:95-97` (mismo patrón al invitar).

Enlaces de correo que usan `env.frontendUrl` (con token o sin él): nodemailer.ts:83, :107, :137 (`/auth/login`), :177, :213, :245 (`/products`), :444 (`/reports`).

## 3. Frontend (`Stockly-F`, archivos de `diff-F.txt`)

Búsqueda sobre las rutas de `diff-F.txt` (sin tests).

### 3.1 Lecturas de parámetros de URL

| Patrón | archivo:línea |
|---|---|
| `useSearchParams` (lectura de `params`) | `src/modules/auth/components/ResetPasswordPage.tsx:18` |
| `useSearchParams` (lectura de `params`) | `src/modules/auth/components/VerifyEmailPage.tsx:30` |
| `useSearchParams` (lectura de `params`) | `src/modules/inventory-counts/components/InventoryCountsPage.tsx:109` |
| `useSearchParams` (lectura y `setParams`) | `src/modules/purchase-orders/components/PurchaseOrdersPage.tsx:539` |
| `useSearchParams` (lectura y `setParams`) | `src/modules/reports/components/CaducidadesPage.tsx:73` |
| `useSearchParams` (lectura y `setParams`) | `src/modules/reports/components/InformePorPeriodoPage.tsx:122` |
| `useSearchParams` (lectura y `setParams`) | `src/modules/sale-orders/components/SaleOrdersPage.tsx:446` |
| `useParams<{ id: string }>()` | `src/modules/customers/components/CustomerDetailPage.tsx:41` |
| `location` (solo menciones en comentarios; no se encontró lectura de `location.state` en código en los archivos del diff) | `src/modules/auth/lib/estadoDeAcceso.ts:4`, `:27` |

### 3.2 Sumideros de DOM, enlaces, ventanas y almacenamiento

| Patrón | Resultado en archivos de diff-F |
|---|---|
| `dangerouslySetInnerHTML` | ninguno |
| `innerHTML` | ninguno |
| `href={` con datos dinámicos | ninguno |
| `window.open` | ninguno |
| `localStorage` / `sessionStorage` | ninguno |

Fuera de diff-F (solo informativo, no en el inventario): `src/modules/auth/components/ProfilePage.tsx:160` (`href={url}`); `src/modules/sale-orders/components/MostradorPage.tsx:39,47` (`localStorage`); `src/shared/lib/tema.ts:46,97` (`window.localStorage`).

## 4. Verificación del entorno

- `git status --porcelain` antes y después de la recogida en `Stockly-B`: solo `?? docs/auditoria/2026-12-08-pr/` (ya existía). Sin cambios en archivos versionados.
- No se leyó ningún `.env` ni archivo de credenciales.
- Solo se escribió este archivo.

## No se pudo completar

- Montaje de `authRouter` (`src/modules/auth/index.ts:1` lo exporta): no se localizó el archivo que lo monta con `app.use("/api/v1/auth", …)`; el prefijo `/auth` se infiere de `req.cookies` y de las rutas del load script (`${BASE}/auth/login`). Revisar `src/routes*` o el archivo que importa `@/modules/auth`.
- Patrón «Entradas sin usuario» (webhooks, colas, jobs): no se buscó; el encargo no lo pedía. Los pasos del encargo cubren solo `auth`, `users` y `reports`.
- Las rutas de `reports/index.ts` (fuera de diff-B) se incluyen porque sus handlers están en `reports.controller.ts` (diff-B).
- Lectura de `location.state` en `estadoDeAcceso.ts`: el archivo solo aparece citado en comentarios con esa búsqueda; no se leyó el contenido completo.
