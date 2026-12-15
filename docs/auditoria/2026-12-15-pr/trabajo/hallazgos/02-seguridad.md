# Área 02 · Seguridad · hallazgos provisionales

Revisado: leídos enteros `src/contratos/api.ts` (1-260, tabla `PERMISOS` y roles), `auth.middleware.ts`, los cuatro `*.routes.ts` y `reports/index.ts` del perímetro, `product.service.ts` y `product.controller.ts`, `purchase-orders.service.ts`, `.controller.ts` y `reposicion.service.ts`, `inventory-counts.service.ts` y `.controller.ts`, `warehouses.service.ts` y `.controller.ts`, `reports.controller.ts`, `reports.abc.ts` (`resumen()`), `reports.caducidades.ts` (diff) y el diff de `reports.service.ts`/`reports.pdf.ts`. Por tramo, `reports.service.ts` 330-858 (`getSummary`, `getAttention`, `getPeriod`, `getPeriodProducts`). Fuera del perímetro, para seguir el rastro del coste: `sale-orders.service.ts` (1-80, 236-372), `sale-orders.controller.ts` (1-80), `totalesDeVenta.ts`, `stock-transfers.service.ts` (cabeceras e includes), `customers.service.ts` (55-110), `csv.ts`/`exportacion.ts` y el esquema Prisma (modelos con coste). Frontend: `axios.ts`, `useLogin.ts`, `useLogout.ts`, `useMe.ts`, `useUpdatePassword.ts`, `useUpdateProfile.ts`, `queryClient.ts` y el diff de F (src sin tests ni `api.generated.ts`) leído entero. Por muestra: los validadores de producto. No abiertos: `shared/lib/stock.ts` a fondo, `reports.pdf.ts` completo, tests (solo cabeceras), `auth.service.ts` (H-03 y fuerza bruta excluidas por encargo).
Herramientas ejecutadas: ninguna. `pnpm audit` va en la línea base, que no existía (`trabajo/linea-base.md` ausente) al terminar; el cambio de dependencias (AUD-021) solo se vio como diff del lockfile: B `cross-spawn` 7.0.6 a 7.1.2 dentro de su rango, sin overrides nuevos; F `react-router(-dom)` 7.18.2 a 7.18.7. No se ejecutaron tests, para no pisar `Stockly_test` mientras corría `pnpm verify`. Skill de apoyo usada: `exploiting-excessive-data-exposure-in-api`, como lista de comprobación (comparar lo que el servidor envía con lo que la interfaz enseña, objetos anidados, errores). No se usó `testing-api-for-mass-assignment-vulnerability` por separado: la escritura de coste está cerrada por rol y se contrastó con los validadores.
Modelo: Sonnet 5.5 · esfuerzo high. Profundidad rápida: solo Crítico y Alto.

## Hallazgos

### P-02-1 · Las líneas de las ventas devuelven `unitCost` (coste congelado al enviar) a cualquier rol
**Área:** Seguridad · **Severidad:** Alto · **Confianza:** Alta · **Verificación:** estática · **Esfuerzo:** Bajo
**Ubicación:** `Stockly-B/src/modules/sale-orders/sale-orders.service.ts:21-34` (`ORDER_INCLUDE`), `:43-57` (`aRespuesta`), `src/shared/lib/totalesDeVenta.ts:46-56` (`conTotales`); rutas `GET /sale-orders`, `GET /sale-orders/:id`, `POST /sale-orders/:id/ship`, `POST /sale-orders/counter` (`src/contratos/api.ts:134-142`).
**Estado:** nuevo (mismo defecto que AUD-009/023/024, en un módulo que el tramo no tocó)
**Problema:** `ORDER_INCLUDE` pide `items: { include: { product, lots } }`, y en Prisma un `include` sobre una relación devuelve **todas** las columnas escalares de `SaleOrderItem`, entre ellas `unitCost` (`Decimal(12,4)`, el coste medio congelado en `despachar`, `sale-orders.service.ts:261`). `conTotales` reconstruye cada línea con `{ ...item, taxRate, subtotal, tax, total }` y `aRespuesta` vuelve a esparcir `...item`; el controlador responde con `res.json` sin filtrar por rol. El contrato `itemOrdenVentaSchema` no declara `unitCost`, así que la interfaz no lo pinta y los tests que validan con zod lo descartan en silencio. Los que sí tienen un barrido de claves (`coste-solo-admin-operativo.test.ts`, `CLAVES_DE_COSTE`) no cubren ventas.
**Impacto:** `USER`, `WAREHOUSE` y `SELLER` leen el coste de cada producto vendido (línea enviada o cancelada tras envío) con solo mirar la pestaña de red o llamar a `GET /sale-orders?status=SHIPPED`. `SELLER` lo recibe además en la respuesta de su propia `POST /sale-orders/counter`, y `WAREHOUSE` en la de `POST /sale-orders/:id/ship`. Es justo lo que AUD-009/023/024 declaran cerrado («el coste es del ADMIN, en todas sus formas»); junto con el precio de venta, da el margen por línea.
**Evidencia:** lectura del recorrido completo (include, `conTotales`, `aRespuesta`, controlador sin `userRole`). `grep unitCost` en `src/tests` solo da lecturas directas de Prisma (`venta-de-mostrador.test.ts:85,127,451`) y ningún `not.toHaveProperty("unitCost")` sobre una respuesta de ventas. Pendiente de reproducir con una cuenta no ADMIN.
**Solución propuesta:** mismo patrón que compras: `segunCoste(orden, verCoste)` que quite `unitCost` de las líneas, con `verCoste: req.userRole === "ADMIN"` pasado desde el controlador a las cuatro rutas (por defecto, sin coste). Más simple: sustituir `include` por un `select` explícito de las columnas de línea que el contrato declara. Añadir `unitCost` (y `unitPrice`/`totalLine` no, esos son precio de venta) a la barrida de claves de un test nuevo de ventas, para `WAREHOUSE`, `USER` y `SELLER`, incluyendo la respuesta de `ship` y `counter`. Declarar `unitCost` como `.optional()` en el contrato si ADMIN lo ha de ver.
**Criterio de aceptación:** `JSON.stringify` de la respuesta de las cuatro rutas, con cuenta `WAREHOUSE`, `USER` y `SELLER`, no contiene `"unitCost"`; con ADMIN, sí (o no, si se decide quitarlo para todos); el test nuevo pasa.
*CVSS v4.0 complementario:* CVSS:4.0/AV:N/AC:L/AT:N/PR:L/UI:N/VC:L/VI:N/VA:N/SC:N/SI:N/SA:N

## Matriz de autorización

Alcance: los 45 puntos de entrada de `trabajo/superficie.md`. Todos pasan por `requireAuth` (router: `product.routes.ts:16`, `purchase-orders.routes.ts:15`, `inventory-counts.routes.ts:8`, `warehouses.routes.ts:8`, `reports/index.ts:7`) y por `permitir("<ruta>")`, que lee la fila de `PERMISOS` (`auth.middleware.ts:58-60`, `requireRole`:43-53). `requireAuth` lee el rol de la base en cada petición (`auth.middleware.ts:19-24`), rechaza cuentas inactivas (`:31`) y `PENDING` no está en ningún grupo (`api.ts:45`). **Por objeto:** la aplicación es de un solo negocio, sin recursos con propietario; el recurso no se restringe por usuario y no se evalúa como falta. La columna final separa el veredicto de autorización y el de «coste/importe a no ADMIN».

Siglas de roles: A = ADMIN, U = USER, W = WAREHOUSE, S = SELLER. Todas las líneas `permitir` están en la fila de `routes` indicada en superficie.md; aquí se cita la fila de `PERMISOS`.

| Punto de entrada | Roles que deberían usarlo | Comprobación (archivo:línea) | Veredicto |
|---|---|---|---|
| P01 GET /products | A U W S | api.ts:76; coste: product.controller.ts:18 + product.service.ts:263 (`segunCoste`); `withoutCost` 403 si no ADMIN: product.service.ts:221 | correcta; sin `costPrice` para no ADMIN |
| P02 GET /products/export | A U W S | api.ts:77; `PRODUCT_EXPORT_SELECT` (product.service.ts:117-130) y `filaDeExportacion` (:155-169) no incluyen `costPrice` | correcta; **cerrado: no hay coste** |
| P03 GET /products/lookup | A U W S | api.ts:79; product.controller.ts:44 → `getById` | correcta |
| P04 GET /products/labels | A U W S | api.ts:80; select sin coste (product.service.ts:317-320), solo `price` | correcta |
| P05 GET /products/:id | A U W S | api.ts:81; product.controller.ts:31, product.service.ts:273 | correcta |
| P06 GET /products/:id/movements | A U W S | api.ts:82; product.service.ts:690 (`segunCoste` del producto); filas de movimiento sin columnas de coste (esquema Prisma 342-381) | correcta |
| P07 GET /products/:id/movements/export | A U W S | api.ts:83; filas en product.service.ts:738-753, sin coste | correcta; **cerrado: no hay coste** |
| P08 GET /products/:id/price-history | A U W S | api.ts:84; product.service.ts:909 | correcta (precio de venta, de todos) |
| P09 GET /products/:id/cost-history | A | api.ts:86 `SOLO_ADMIN` | correcta |
| P10 GET /products/:id/lots | A U W S | api.ts:88; product.service.ts:806-834, sin coste | correcta |
| P11 POST /products/import | A | api.ts:89; respuesta `{created, errors}` (product.service.ts:648), sin coste; el validador (product.validator.ts:73-88) ni acepta `costPrice` | correcta; ver hipótesis sobre `errors[].error` |
| P12 POST /products | A | api.ts:90; devuelve el producto con coste, solo a ADMIN | correcta |
| P13 PUT /products/:id | A | api.ts:91; id. | correcta |
| P14 DELETE /products/:id | A | api.ts:92 | correcta |
| P15 PATCH /products/:id/restore | A | api.ts:93 | correcta |
| P16 POST /products/:id/movements | A W | api.ts:94; product.controller.ts:230, product.service.ts:798 | correcta; sin coste ni escritura de coste |
| P17 PATCH /products/bulk-stock | A W | api.ts:95; respuesta `{productId, success, error}` (product.service.ts:842-867) | correcta; ver hipótesis sobre `error` |
| C01 GET /inventory-counts | A U W S | api.ts:146; inventory-counts.service.ts:113 (`conResumen`, `verCoste`) | correcta |
| C02 POST /inventory-counts | A W | api.ts:147; `create` → `getById` con `verCoste` (:233) | correcta |
| C03 GET /inventory-counts/:id | A U W S | api.ts:148; service :178 | correcta |
| C04 GET /inventory-counts/:id/lines | A U W S | api.ts:149; `aLinea` (:137) | correcta |
| C05 PATCH /inventory-counts/:id/lines | A W | api.ts:150; `aLinea` (:334) | correcta |
| C06 POST /inventory-counts/:id/close | A W | api.ts:151; service :405 | correcta |
| C07 POST /inventory-counts/:id/cancel | A W | api.ts:152; service :417 | correcta |
| O01 GET /purchase-orders | A U W S | api.ts:118; purchase-orders.service.ts:167 | correcta |
| O02 GET /purchase-orders/export | A | api.ts:119 `SOLO_ADMIN`; `unitPrice`/`totalLine` solo a ADMIN | correcta |
| O03 GET /purchase-orders/suggestions | A U W S | api.ts:120; reposicion.service.ts:184 (`verCoste &&`) | correcta |
| O04 POST /purchase-orders/suggestions | A | api.ts:121; respuesta con `unitPrice` solo a ADMIN | correcta |
| O05 GET /purchase-orders/:id | A U W S | api.ts:122; purchase-orders.service.ts:173 | correcta |
| O06 POST /purchase-orders | A | api.ts:123; respuesta con `unitPrice` solo a ADMIN | correcta |
| O07 POST /purchase-orders/:id/receipts | A W | api.ts:124; service :370 (`segunCoste`) | correcta; el coste medio se recalcula con el `unitPrice` guardado, no con entrada del cliente |
| O08 PATCH /purchase-orders/:id | A | api.ts:125; respuesta con `unitPrice` solo a ADMIN | correcta |
| O09 DELETE /purchase-orders/:id | A | api.ts:126 | correcta |
| R01 GET /reports (JSON y PDF) | A U W S (importes: A) | api.ts:168; reports.controller.ts:14, reports.service.ts:357-362, 585, 588-627 | correcta |
| R02 GET /reports/period (JSON, CSV, PDF) | A U W S (importes: A) | api.ts:171; reports.controller.ts:48, 64, 66; reports.service.ts:827-837 | correcta |
| R03 GET /reports/abc | A U W S | api.ts:172; `resumen()` devuelve `from`, `to`, `timezone`, `calculatedAt`, `counts` (reports.abc.ts:219-225), sin importes | correcta; **cerrado: no hay importe** |
| R04 GET /reports/expiring | A U W S (valoración: A) | api.ts:174; reports.controller.ts:123, reports.caducidades.ts:114-141 | correcta |
| R05 GET /reports/attention | A U W S | api.ts:170; reports.service.ts:636-660 (llama a `informe` sin `verCoste`; recuentos y fechas) | correcta |
| W01 GET /warehouses | A U W S | api.ts:155; `findMany` sin `select` sobre `Warehouse` (esquema: id, name, address, isDefault, isActive, fechas), sin coste | correcta; **cerrado: no hay coste** |
| W02 GET /warehouses/summary | A U W S (valor: A) | api.ts:156; warehouses.controller.ts:19, warehouses.service.ts:73 | correcta |
| W03 POST /warehouses | A | api.ts:157 | correcta |
| W04 PUT /warehouses/:id | A | api.ts:158 | correcta |
| W05 PATCH /warehouses/:id/default | A | api.ts:159 | correcta |
| W06 PATCH /warehouses/:id/activate | A | api.ts:160 | correcta |
| W07 PATCH /warehouses/:id/deactivate | A | api.ts:161 | correcta |

**Cobertura: 45 de 45 puntos de entrada revisados** (los 5 routers con `requireAuth` abierto y leído; cada `permitir` y cada ruta de salida con coste o importe cotejada con su servicio). Cierre de los huecos del inventario: R03, P02, P07, W01, P11, P17, O04, O06 y O08 resueltos arriba, ninguno devuelve coste a un no ADMIN. Con respuestas de compra (O04/O06/O08) y conteo, el único camino de escritura de coste para un no ADMIN es indirecto y por diseño: `POST /purchase-orders/:id/receipts` (A, W) actualiza `costPrice` con el `unitPrice` ya guardado de la línea.

**Fuera del inventario, puntos de entrada que reciben coste y no estaban en los 45** (hallados siguiendo el rastro del coste):

| Punto de entrada | Roles que deberían usarlo | Comprobación (archivo:línea) | Veredicto |
|---|---|---|---|
| GET /sale-orders | A U W S, sin `unitCost` | api.ts:134; ninguna en `getAll` (sale-orders.service.ts:360) | falta el filtro de coste (P-02-1) |
| GET /sale-orders/:id | A U W S, sin `unitCost` | api.ts:136; service :368-370 | falta (P-02-1) |
| POST /sale-orders/:id/ship | A W | api.ts:142; `despachar` devuelve `ORDER_INCLUDE` (service :271-275) | falta (P-02-1) |
| POST /sale-orders/counter | A S | api.ts:141; service :510 | falta (P-02-1) |

## Hipótesis por verificar

- **H-1 · Errores crudos de Prisma en el cuerpo de dos respuestas de escritura.** `bulkUpdateStock` copia `err.message` a `results[].error` (product.service.ts:860-862) y `importBulk` a `errors[].error` (:639-642), saltándose el saneado del manejador global (T3-13, `fuga-de-rutas.test.ts`). Un `stock` entero por encima de int4 en `bulk-stock` (el validador no pone `max`, product.validator.ts:150-152) podría devolver a `WAREHOUSE` el texto de la consulta y la ruta del archivo. Confirmaría: enviar `stock: 3000000000` con cuenta WAREHOUSE y leer `data[0].error`. Gravedad probable Media o Baja, no se desarrolla.
- **H-2 · Cambio de cuenta entre pestañas sin recarga.** `qc.clear()` solo corre en la pestaña donde se hace login, logout o salta el 401. Otra pestaña abierta con la cuenta anterior conserva su caché en memoria, y el único listener entre pestañas es el de idioma y tema (`idioma.ts:95`, `tema.ts:83`; sin `BroadcastChannel`). Con `refetchOnWindowFocus: false` y `staleTime` de 60 s, esa pestaña seguiría enseñando datos de la cuenta anterior bajo la sesión nueva. Confirmaría: login como ADMIN en una pestaña, logout y login como WAREHOUSE en otra, volver a la primera. Baja, requiere ya compartir navegador con la persona de la cuenta anterior.
- **H-3 · `useUpdatePassword` no vacía la caché completa** (`useUpdatePassword.ts:20`: solo `removeQueries({queryKey: user})`, mientras la sesión termina por la cookie borrada). No es explotable hoy, porque el siguiente login vacía todo (`useLogin.ts:17`) y cualquier petición posterior da 401 y vacía (`axios.ts:98,111`). Incoherencia con la decisión de AUD-022, a unificar con `qc.clear()`.
- **H-4 · `shippedRevenue` en la ficha de cliente** (`GET /customers/:id`, `customers.service.ts:85-107`, rol TODOS) y los totales de las órdenes de venta son importes de venta visibles a todos los roles, mientras `GET /reports` y `/reports/period` los reservan a ADMIN (AUD-009/015). Si «los importes, solo ADMIN» incluye las ventas, hay una incoherencia de política; si «el precio de venta, de todos», es lo previsto. Pregunta de producto, no defecto verificado.
- No se repiten H-03 (pre-secuestro de cuenta, `auth.service.ts:31-70`) ni la fuerza bruta por cuenta: el diff no toca `auth`.

## Pendiente de verificar en ejecución

- P-02-1: con cuentas WAREHOUSE, USER y SELLER, enviar una venta (`ship`, `counter`) y leer `items[].unitCost` en `GET /sale-orders`, `GET /sale-orders/:id` y en la respuesta de `ship` y `counter`.
- H-1: cuerpo de `PATCH /products/bulk-stock` con stock fuera de rango.
- H-2: comportamiento entre pestañas (arriba).
- Barrido final de claves de coste (`CLAVES_DE_COSTE` más `unitCost`, `costPrice`) sobre todas las rutas GET de la matriz con cada uno de los tres roles no ADMIN, incluidos los CSV y PDF de reportes y etiquetas, para tener evidencia de los «correcta» por lectura estática.

## Para escalar

Nada que exija más capacidad. Queda una cobertura que otra pasada debería cerrar: los módulos de ventas, clientes, transferencias y notificaciones no están en el tramo y solo se leyeron para seguir el rastro del coste. Si se quiere garantía de «ningún coste a no ADMIN en toda la API», conviene un barrido dinámico de la API entera (último punto de «Pendiente de verificar»), en lugar de revisar módulo por módulo.

## Puntos fuertes

- Patrón por defecto seguro: `verCoste` por defecto `false` en todos los servicios del tramo, decidido por el controlador desde `req.userRole`, que `requireAuth` carga de la base en cada petición (no del JWT). Una ruta nueva que olvide pedirlo no filtra.
- Las claves de coste no existen para los demás roles (ni `null` ni cero): `sinCoste`, `segunCoste`, los spreads condicionales de `conResumen`, `aLinea`, `getResumen`, `informe`, `listar` y `getSummary`. Incluso se filtra la consulta que revelaría ausencia de coste (`withoutCost`, 403) y no se calculan en la base el margen, el top por valor ni las ventas de la semana cuando no hace falta.
- Una sola tabla `PERMISOS` en el contrato, con `permitir(ruta)` y un test (`permisos.test.ts`) que rompe la suite si una ruta no tiene fila o responde distinto de lo que dice; `PENDING` fuera de todos los grupos.
- Escritura de coste cerrada: crear y editar producto u orden, importar y recepcionar compra son `SOLO_ADMIN` o no aceptan coste del cliente (el recálculo usa el `unitPrice` guardado). La venta de mostrador ignora `unitPrice` y `unitCost` enviados (test en `venta-de-mostrador.test.ts:121`).
- Exportaciones: CSV con guarda contra inyección de fórmulas (`csv.ts:14-17`), tope de filas antes de escribir (413), nombre de archivo derivado de un id ya validado como existente.
- AUD-022 en el frontend: `queryClient.clear()` en login, logout, 401 y refresh fallido (`useLogin.ts:17`, `useLogout.ts:19`, `axios.ts:98,111`), y todo cambio de cuenta pasa por login o por recarga completa (`location.replace`). No hay persistencia de la caché ni datos de sesión en `localStorage` (solo idioma, tema, almacén del mostrador y grupos de navegación).
- La interfaz decide por el dato recibido (`costPrice !== undefined`), no por el rol, así que no se pinta un «sin coste» falso para quien no lo recibe; el servidor hace lo importante.

## Para otras áreas

- QA (área 8): el barrido `CLAVES_DE_COSTE` de `coste-solo-admin-operativo.test.ts` no incluye ventas; la ausencia del test es lo que dejó pasar P-02-1. `parse` con zod en los tests de contrato descarta claves extra, así que no detecta exposición.
- Arquitectura (área 7): `purchase-orders.service.ts` y `product.service.ts` tienen cada uno su `segunCoste`/`OpcionesDeCoste` duplicado; un helper compartido evitaría que ventas se quede fuera la próxima vez (`product.service.ts:190-207`, `purchase-orders.service.ts:37-51`).
- `bulkStockSchema` sin tope de `stock` (`product.validator.ts:150-152`): validación de entrada, ver H-1.
