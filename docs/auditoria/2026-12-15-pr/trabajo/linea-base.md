# Línea base · datos recogidos
Encargo: línea base de Stockly-B y Stockly-F (pnpm verify, desglose por paso, pnpm audit vía script `auditoria`), sin valorar severidad.
Modelo: claude-haiku-5-5 (Haiku 5.5)

Fecha: 2026-12-15
Gestor: pnpm 12.4.1 (`packageManager` de ambos repos; el propio pnpm avisó de actualización 12.4.1 → 12.29.0, no se actualizó)

| Repo | Commit (comprobado con `git rev-parse HEAD`) | Rama | Árbol antes | Árbol después |
|---|---|---|---|---|
| Stockly-B | `884e2e6d62eebbcd51ff8971a7624730e3003b60` (coincide con 884e2e6) | main | `?? docs/auditoria/2026-12-15-pr/` (sin cambios en archivos versionados; el directorio ya existía sin versionar) | igual: `?? docs/auditoria/2026-12-15-pr/` |
| Stockly-F | `82a87aa643ea2ab40f484e266df103397a956866` (coincide con 82a87aa) | main | limpio (sin salida de `git status --porcelain`) | limpio |

Ningún archivo versionado cambió durante la recogida. Los artefactos generados (`src/generated/prisma`, `dist/`, cobertura) no aparecen en `git status`.

## Resultados

### Stockly-B

| repo | paso | comando | resultado | cifras | duración |
|---|---|---|---|---|---|
| B | 1 prisma generate | `pnpm exec prisma generate` (dentro de `verify`) | pasa | Generated Prisma Client (7.9.1) | 644 ms |
| B | 2 prisma migrate deploy | `pnpm exec prisma migrate deploy` (dentro de `verify`) | pasa | 36 migraciones encontradas; aplicada `20261119120000_aud_020_quien_invita`. Datasource reportado: PostgreSQL database "stockly", localhost:5432 | n/d |
| B | 3 check | `pnpm run check` (`tsc --noEmit && tsc --noEmit -p tsconfig.seed.json`, dentro de `verify`) | pasa | sin errores TS | n/d |
| B | 4 test:coverage | `pnpm run test:coverage` (`jest --coverage --runInBand --forceExit`, dentro de `verify`) | **falla** | Test Suites: 58 failed, 18 passed, 76 total. Tests: 1615 failed, 348 passed, 1963 total. Snapshots: 0. | Jest Time 366.271 s |
| B | 5 build | `pnpm run build` (`tsc && tsc-alias`, tras `prebuild`) — ejecutado por separado tras fallar `verify` | pasa | sin errores | 16 s (medido) |
| B | 6 smoke | `pnpm run smoke` (`node scripts/smoke.js`) — separado | pasa | `✓ GET /api/v1/health responde 200` | 5 s (medido) |
| B | 7 auditoria | `pnpm run auditoria` (`node scripts/auditoria.js`) — separado | pasa | ver sección pnpm audit | 2 s (medido) |
| B | verify completo | `pnpm verify` | **falla** en el paso test:coverage (`[ELIFECYCLE] Command failed with exit code 1`); build, smoke y auditoria no se ejecutaron dentro de `verify` | real 7m9.460s | 7m 9s |

Cobertura global (B, `jest --coverage`): no se llegó a imprimir la línea de umbral cumplido; Jest reporta incumplimiento de umbrales globales:
- `All files | 39.77 | 18.25 | 22.36 | 41.49` (Stmts | Branch | Funcs | Lines)
- `Jest: Coverage for statements (39.77%) does not meet "global" threshold (85%)`
- `Jest: Coverage for branches (18.25%) does not meet "global" threshold (72%)`
- `Jest: Coverage for lines (41.49%) does not meet "global" threshold (87%)`
- `Jest: Coverage for functions (22.36%) does not meet "global" threshold (87%)`

Causa de fallo visible en la salida: la mayoría de errores son `PrismaClientKnownRequestError` en `src/tests/helpers.ts:121:24` (`prisma.user.create()`) con el mensaje `The column \`(not available)\` does not exist in the current database.` Esto aparece en 58 de 76 suites. Se copia literal; no se interpreta.

Suites que fallan (lista literal de FAIL en la salida de Jest): lotes, varios-almacenes, auth, venta-de-mostrador, comprobante, informe-periodo, products, avisos, reposicion, sale-orders, contratos, resumen-semanal, settings, invitacion, impuesto-venta, clientes, registro-con-aprobacion, conteo-fisico, vendedor-y-documento, numero-de-venta, recepcion-parcial, coste-solo-admin-operativo, moneda, costes, purchase-orders, codigo-de-barras-api, margen, clasificacion-abc, correos-idioma, numero-de-compra, reports, permisos, disponible, estados-de-venta, export-streaming, audit-logs, coste-solo-admin, ventas-por-dia, primer-admin, dashboard-consultas, movimientos-paginados, products-extra, suppliers, panel-de-hoy, categories, refresh-reuse, low-stock-alert, fuga-de-rutas, alerta-5xx, swagger-contract, brands, metricas, enums, users, optional-services, trust-proxy, tags, pagination (18 suites pasan, no listadas aquí).

Primer test fallido (muestra de la regla de 15 líneas):
- Archivo: `src/tests/lotes.test.ts`
- Test: `Lotes y fechas de caducidad (T5-15) › el criterio: enviar una venta consume primero el lote que caduca antes › aunque ese lote se recibiera después, y anota de cuáles salió`
- Primeras 15 líneas del error (sin ANSI):
```
  ● Lotes y fechas de caducidad (T5-15) › el criterio: enviar una venta consume primero el lote que caduca antes › aunque ese lote se recibiera después, y anota de cuáles salió

    PrismaClientKnownRequestError:
    Invalid `prisma.user.create()` invocation in
    C:\Users\User\Desktop\Cursos y Proyectos\08 - Proyectos con el Stack PERN\Stockly - Gestor de Inventario Profesional\Stockly-B\src\tests\helpers.ts:121:24

      118 } = options;
      119 
      120 const hashed = await hashPassword(password);
    → 121 return prisma.user.create(
    The column `(not available)` does not exist in the current database.
```
(Se vieron también en la misma suite `TypeError: Cannot read properties of undefined (reading '2')` en auth.test.ts, líneas 5022–5082 del log.)

Log completo: `C:\Users\User\AppData\Local\Temp\claude\s\694117602013\scratchpad\B-verify.log`

### Stockly-F

| repo | paso | comando | resultado | cifras | duración |
|---|---|---|---|---|---|
| F | 1 check | `pnpm run check` (`tsc -b`, dentro de `verify`) | pasa | sin errores TS | n/d |
| F | 2 lint | `pnpm run lint` (`eslint .`) — ejecutado por separado tras `verify` | pasa | exit 0, sin salida de avisos | n/d (medido) |
| F | 3 test:coverage | `pnpm run test:coverage` (`vitest run --coverage`, dentro de `verify`) | pasa | Test Files 101 passed (101). Tests 1205 passed, 1 skipped (1206). Sin fallos. | Duration 260.29 s |
| F | 4 build | `pnpm run build` (`tsc -b && vite build`, dentro de `verify`) | pasa | `✓ built in 15.53s`, 1321 módulos transformados | 15.53 s |
| F | 5 auditoria | `pnpm run auditoria` (`node scripts/auditoria.js`, dentro de `verify`) | pasa | ver sección pnpm audit | n/d |
| F | verify completo | `pnpm verify` | pasa (exit 0 según el gestor de tareas) | — | n/d (el comando completo tardó ~5 min) |

Cobertura global (F, Vitest v8): `All files | 83.98 (Stmts) | 87.15 (Branch) | 76.54 (Funcs) | 86.07 (Lines)`. Líneas del reporte: `Branches : 87.15% ( 3387/3886 )`, `Functions : 76.54% ( 1178/1539 )`, `Lines : 86.07% ( 3264/3792 )`. No se imprime línea de umbral en la salida.

Log completo: `C:\Users\User\AppData\Local\Temp\claude\s\694117602013\scratchpad\F-verify.log`; lint: `C:\Users\User\AppData\Local\Temp\claude\s\694117602013\scratchpad\F-lint.log`

## Sección pnpm audit (paso `auditoria` de cada repo)

El paso `auditoria` ejecuta `pnpm audit` internamente a través de `scripts/auditoria.js` (spawnSync `pnpm ...`). Este script no imprime el comando de audit exacto; la salida literal es:

- **Stockly-B**: `✓ sin vulnerabilidades altas ni críticas — crítica 0, alta 0, moderada 0, baja 0, info 0`; `✓ 159 paquetes de producción, 8 licencias, todas permitidas`
- **Stockly-F**: `✓ sin vulnerabilidades altas ni críticas — crítica 0, alta 0, moderada 0, baja 0, info 0`; `✓ 114 paquetes de producción, 8 licencias, todas permitidas`

Paquetes señalados: ninguno (el script no imprimió listado de paquetes con aviso en ninguno de los dos repos).
Red: el script no informa de si hubo red; la salida no contiene error de conexión. No verificado de forma independiente.
Licencias: el script solo imprime el recuento (8 licencias en ambos) y `todas permitidas`; no imprime la lista.

## Avisos o errores de lint/typecheck

- B: `pnpm run check` sin errores TS (ninguna línea `error TS` en el log).
- F: `eslint .` sin salida de avisos ni errores (exit 0). `tsc -b` sin errores.
- Avisos de build F: el build de Vite emite `[PLUGIN_TIMINGS]` informativo (no es error); no hay warnings de lint ni de tipos listados.
- Avisos de build B: no se encontraron.

## No se pudo completar

- B `pnpm verify`: se paró en el paso `test:coverage` (58 suites y 1615 pruebas fallidas). Como indica el encargo, se ejecutaron por separado `build`, `smoke` y `auditoria` (todos pasan); `check` ya había pasado dentro de `verify`.
- B `pnpm verify`: el log de Prisma indica que `migrate deploy` aplicó la migración sobre la base "stockly" (localhost:5432), no sobre `Stockly_test`. No se investigó la causa (fuera del encargo). Los tests fallan con `The column (not available) does not exist in the current database`. Se copian los datos tal cual.
- B cobertura: los umbrales globales no se cumplen (B jest). Se anota el hecho; no se valora.
- B `lint`: el repo B no tiene script `lint` y no se ejecutó.
- Smoke B: solo levanta el servidor y consulta `/api/v1/health` (200); no se investigó más.
- E2E (playwright): no se ejecutó, por encargo.
- Auditoría: el script no lista paquetes ni licencias; si se necesita el detalle de `pnpm audit` habría que ejecutar `pnpm audit` directamente, lo que no estaba en el encargo.
