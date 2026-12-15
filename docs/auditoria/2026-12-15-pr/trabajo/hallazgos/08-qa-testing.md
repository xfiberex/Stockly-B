# Área 08 · QA y testing · hallazgos provisionales
Revisado: leídos enteros `src/tests/coste-solo-admin.test.ts`, `coste-solo-admin-operativo.test.ts`, `Stockly-F/src/tests/auth/vaciarCache.test.tsx`, `purchase-orders/CosteSoloAdmin.test.tsx` y el diff de `Almacenes.test.tsx`, `conteo-fisico.test.ts`, `costes.test.ts`, `varios-almacenes.test.ts` y `e2e/flows.spec.ts`. Por tramo: `reports.test.ts` 125-185 (AUD-009), `informe-periodo.test.ts` 390-500, `margen.test.ts` 215-250, `lib/axios.test.ts` 105-145. Por búsqueda (grep de `format=pdf|csv`, `reports/period`): el resto de `src/tests` de B. No abiertos: `Lotes.test.tsx`, `Conteo.test.tsx`, `StockMovementsPage.test.tsx`, `CosteSoloAdmin.test.tsx` de productos (solo cabeceras del diff), `moneda.test.ts` (solo su helper de texto de PDF). No se ejecutó ningún test (los de B por encargo; los de F ya constan en la línea base).
Herramientas ejecutadas: ninguna. Datos de la línea base: F `vitest` 101 archivos, 1205 pasan y 1 omitido, cobertura 86,07 % líneas; B `jest --coverage` **falla**: 58 de 76 suites y 1615 de 1963 tests, con `PrismaClientKnownRequestError … column (not available) does not exist` en `helpers.ts:121`, y cobertura 41,49 % líneas frente a un umbral del 87 %.
Modelo: Sonnet 5.5 · esfuerzo medium. Profundidad rápida: solo Crítico y Alto.

## Hallazgos

### P-08-1 · Ningún test cubre el coste en las ventas: el defecto P-02-1 pasaría sin que nada falle
**Área:** QA y testing · **Severidad:** Alto · **Confianza:** Alta · **Verificación:** estática · **Esfuerzo:** Bajo
**Ubicación:** `Stockly-B/src/tests/coste-solo-admin-operativo.test.ts:43-47` (`CLAVES_DE_COSTE`, `claves`) y el `describe.each(ROLES_SIN_COSTE)` de `:112-189`; rutas sin barrido: `GET /sale-orders`, `GET /sale-orders/:id`, `POST /sale-orders/:id/ship`, `POST /sale-orders/counter`.
**Estado:** nuevo
**Problema:** el barrido de claves de coste (`unitCost` está en la lista) se aplica a compras, almacenes, conteos y caducidades, pero ningún test de ventas lo usa. `grep unitCost src/tests` solo da lecturas directas de Prisma en `venta-de-mostrador.test.ts`. La respuesta de ventas es dinero, y es justo donde el área 2 halló que `unitCost` sale a todos los roles (P-02-1). La batería declara cerrado «el coste, en todas sus formas» y deja sin red la ruta que lo incumple.
**Impacto:** el hueco ya es un defecto real, y cualquier retoque de `ORDEN_INCLUDE` o `conTotales` seguiría sin hacer fallar `pnpm verify`.
**Evidencia:** lectura de los dos tests nuevos y de `grep` sobre `src/tests`. El resto del perímetro (productos, compras, almacenes, conteos, caducidades, reportes y periodo) sí tiene aserción por rol sobre la respuesta cruda (`res.body`, `JSON.stringify`), no sobre lo ya pasado por zod; ahí las aserciones son reales.
**Solución propuesta:** añadir a `coste-solo-admin-operativo.test.ts` un bloque de ventas para `WAREHOUSE`, `USER` y `SELLER` (lista, detalle, `ship` y `counter`) con `claves(res.body)` igual a `[]`, y la contraparte de ADMIN. Ese test falla hoy y fija la corrección de P-02-1.
**Criterio de aceptación:** el test nuevo falla sin el filtro y pasa con él; `CLAVES_DE_COSTE` se aplica a todas las rutas que leen `SaleOrderItem`.

### P-08-2 · El PDF de quien no es ADMIN no se comprueba: solo que «se genera»
**Área:** QA y testing · **Severidad:** Alto · **Confianza:** Alta · **Verificación:** estática · **Esfuerzo:** Medio
**Ubicación:** `Stockly-B/src/tests/reports.test.ts:151-168` (el test se titula «sale, y sin importes» pero solo hace `length > 1000`; el propio comentario admite que pdfkit comprime el texto); `informe-periodo.test.ts:441-455` (solo `%PDF-`); `GET /reports?format=pdf` y `GET /reports/period?format=pdf`. El CSV del periodo sí comprueba cabecera y fila (`:425-436`).
**Estado:** nuevo
**Problema:** el contrato de AUD-009/015/023/024 dice «en los tres formatos». JSON y CSV tienen aserción real; el PDF no, para ningún rol sin ADMIN. El diff tocó `reports.pdf.ts` (`totals.productsWithoutCost ?? 0`), así que es código recién cambiado en la ruta sin red. Existe un precedente aprovechable: `moneda.test.ts:144` extrae el texto escrito del PDF (`escrito()`).
**Impacto:** un importe colado en el PDF de `USER`, `WAREHOUSE` o `SELLER` (valor a coste, margen, ventas) no hace fallar nada.
**Evidencia:** lectura de los dos tests; ninguno inspecciona el contenido.
**Solución propuesta:** reutilizar el extractor de `moneda.test.ts` y comprobar, para los tres roles, que el texto del PDF de `/reports` y de `/reports/period` no contiene los rótulos ni las cifras de importe del escenario (números distintos entre sí, como ya hace el test operativo), y que sí contiene las unidades.
**Criterio de aceptación:** con un importe forzado en el PDF para un no ADMIN, el test falla.

## Matriz de autorización
No aplica (solo área 2).

## Hipótesis por verificar
- **Test de AUD-022 (`vaciarCache.test.tsx`)**: comprueba que tras `useLogout` y `useLogin` la caché queda vacía (`getAll()` de longitud 0), sin pintar una pantalla con otra cuenta; es una prueba indirecta pero adecuada para un `qc.clear()`. Lo que **no** cubre es la rama de 401 de `shared/api/axios.ts` (`queryClient.clear()` en dos sitios): `lib/axios.test.ts:129-141` solo comprueba la redirección. Tampoco una consulta en vuelo que termine tras el `clear()` y repueble la caché. Medio: no se reporta en profundidad rápida.
- **Línea base de B**: 58 de 76 suites fallan por `column (not available) does not exist` en `helpers.ts:121`; el log dice que se aplicó una migración a la base `stockly`, no a `Stockly_test`. Parece entorno, no código, pero entonces **los tests nuevos de B (`coste-solo-admin*.test.ts`) no se han visto pasar** en este tramo y `pnpm verify` de B no está en verde. Confirmar migrando `Stockly_test` y repitiendo.
- Otras rutas con coste sin aserción de no ADMIN en los tests nuevos: `GET /products/labels`, `/products/:id/movements/export` (CSV) y `GET /purchase-orders/export` (403 para no ADMIN, solo se prueba el 200 de ADMIN). Habría que buscar un 403 en `permisos.test.ts`.
- `e2e/flows.spec.ts` comprueba la ausencia de «a coste» para WAREHOUSE y su presencia para ADMIN en `/expiry`: correcto; no se ejecuta aquí.

## Pendiente de verificar en ejecución
- Ejecutar `coste-solo-admin*.test.ts` contra `Stockly_test` ya migrada (ver hipótesis de la línea base).
- Cobertura de B por módulo (los 41 % globales vienen de una ejecución rota y no sirven).

## Para escalar
Nada.

## Puntos fuertes
- Los tests de coste de B comprueban la **respuesta cruda**: `not.toHaveProperty` sobre `res.body` y `JSON.stringify` sobre el cuerpo entero, para los tres roles sin ADMIN, y además validan el contrato (la clave no existe, ni `null` ni 0). Con ADMIN comprueban el valor exacto, así que no pasan por vacío.
- Los importes del escenario son todos distintos (`37.77`, `11.11`, `52.5`, `4.25`), lo que permite buscarlos en el cuerpo sin falsos positivos.
- Los tests de F deciden por el dato y no por el rol (`ORDEN_SIN_COSTE` sin la clave) y comprueban cabeceras de columna, `queryByText(/\$\d/)` y que lo operativo (recibir) sigue ahí.
- Los tests antiguos que dependían de leer el coste como `USER` se pasaron a ADMIN con comentario `AUD-024` en lugar de relajarse.

## Para otras áreas
- Área 2: P-02-1 (ventas devuelven `unitCost`), ya recogido allí; este archivo aporta solo la red de pruebas.
- Área de CI/línea base: `pnpm verify` de B falla en `test:coverage` (ver hipótesis).
