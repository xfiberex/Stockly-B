# Superficie de seguridad (área 2) · datos recogidos
Encargo: inventario de puntos de entrada del área 2 limitado a diff-B (products, inventory-counts, purchase-orders, reposición, reports, warehouses) y diff-F; sin severidad ni hallazgos.
Modelo: claude-haiku-5-5 (Haiku 5.5)

**45 rutas en el perímetro, 31 devuelven coste o importe.**

Rutas (registro en `Stockly-B/src/modules/*/…routes.ts` o `reports/index.ts`); todas las de estos módulos llevan `permitir(...)` como middleware de autorización por ruta, y los routers tienen `requireAuth` (`products` en `product.routes.ts:16`; los demás routers no se han comprobado línea a línea). Filas de `PERMISOS` en `Stockly-B/src/contratos/api.ts`; `TODOS`=`["ADMIN","USER","WAREHOUSE","SELLER"]`, `SOLO_ADMIN`=`["ADMIN"]`, `ALMACEN`=`["ADMIN","WAREHOUSE"]`, `MOSTRADOR`=`["ADMIN","SELLER"]` (api.ts:46-50). "Cambió" = el archivo aparece en diff-B.

## 1. Perímetro: rutas, protección y controlador

| ID | Método y ruta | Registro (archivo:línea) | Middleware | Fila PERMISOS (api.ts) | Función controlador (archivo:línea) | Ctrl / servicio en diff |
|---|---|---|---|---|---|---|
| P01 | GET /products | product.routes.ts:19 | `permitir("GET /products")` | `"GET /products": TODOS,` (:76) | getProducts (product.controller.ts:10) | sí / sí |
| P02 | GET /products/export | product.routes.ts:20 | `permitir("GET /products/export")` | `"GET /products/export": TODOS,` (:77) | exportProducts (product.controller.ts:182) | sí / sí |
| P03 | GET /products/lookup | product.routes.ts:22 | `permitir("GET /products/lookup")` | `"GET /products/lookup": TODOS,` (:79) | getProductByCode (product.controller.ts:38) | sí / sí |
| P04 | GET /products/labels | product.routes.ts:23 | `permitir("GET /products/labels")` | `"GET /products/labels": TODOS,` (:80) | printLabels (product.controller.ts:51) | sí / sí |
| P05 | GET /products/:id | product.routes.ts:24 | `permitir("GET /products/:id")` | `"GET /products/:id": TODOS,` (:81) | getProductById (product.controller.ts:25) | sí / sí |
| P06 | GET /products/:id/movements | product.routes.ts:25 | `permitir("GET /products/:id/movements")` | `"GET /products/:id/movements": TODOS,` (:82) | getProductMovements (product.controller.ts:140) | sí / sí |
| P07 | GET /products/:id/movements/export | product.routes.ts:26 | `permitir("GET /products/:id/movements/export")` | `"GET /products/:id/movements/export": TODOS,` (:83) | exportProductMovements (product.controller.ts:155) | sí / sí |
| P08 | GET /products/:id/price-history | product.routes.ts:27 | `permitir("GET /products/:id/price-history")` | `"GET /products/:id/price-history": TODOS,` (:84) | getPriceHistory (product.controller.ts:273) | sí / sí |
| P09 | GET /products/:id/cost-history | product.routes.ts:28 | `permitir("GET /products/:id/cost-history")` | `"GET /products/:id/cost-history": SOLO_ADMIN,` (:86) | getCostHistory (product.controller.ts:260) | sí / sí |
| P10 | GET /products/:id/lots | product.routes.ts:30 | `permitir("GET /products/:id/lots")` | `"GET /products/:id/lots": TODOS,` (:88) | getProductLots (product.controller.ts:215) | sí / sí |
| P11 | POST /products/import | product.routes.ts:33 | `permitir("POST /products/import")` | `"POST /products/import": SOLO_ADMIN,` (:89) | importProducts (product.controller.ts:201) | sí / sí |
| P12 | POST /products | product.routes.ts:36 | `permitir("POST /products")` | `"POST /products": SOLO_ADMIN,` (:90) | createProduct (product.controller.ts:72) | sí / sí |
| P13 | PUT /products/:id | product.routes.ts:37 | `permitir("PUT /products/:id")` | `"PUT /products/:id": SOLO_ADMIN,` (:91) | updateProduct (product.controller.ts:89) | sí / sí |
| P14 | DELETE /products/:id | product.routes.ts:38 | `permitir("DELETE /products/:id")` | `"DELETE /products/:id": SOLO_ADMIN,` (:92) | deleteProduct (product.controller.ts:106) | sí / sí |
| P15 | PATCH /products/:id/restore | product.routes.ts:39 | `permitir("PATCH /products/:id/restore")` | `"PATCH /products/:id/restore": SOLO_ADMIN,` (:93) | restoreProduct (product.controller.ts:123) | sí / sí |
| P16 | POST /products/:id/movements | product.routes.ts:40 | `permitir("POST /products/:id/movements")` | `"POST /products/:id/movements": ALMACEN,` (:94) | createManualMovement (product.controller.ts:224) | sí / sí |
| P17 | PATCH /products/bulk-stock | product.routes.ts:41 | `permitir("PATCH /products/bulk-stock")` | `"PATCH /products/bulk-stock": ALMACEN,` (:95) | bulkUpdateStock (product.controller.ts:242) | sí / sí |
| C01 | GET /inventory-counts | inventory-counts.routes.ts:11 | `permitir("GET /inventory-counts")` | `"GET /inventory-counts": TODOS,` (:146) | getAll (inventory-counts.controller.ts:10) | sí / sí |
| C02 | POST /inventory-counts | inventory-counts.routes.ts:12 | `permitir("POST /inventory-counts")` | `"POST /inventory-counts": ALMACEN,` (:147) | create (inventory-counts.controller.ts:24) | sí / sí |
| C03 | GET /inventory-counts/:id | inventory-counts.routes.ts:13 | `permitir("GET /inventory-counts/:id")` | `"GET /inventory-counts/:id": TODOS,` (:148) | getById (inventory-counts.controller.ts:17) | sí / sí |
| C04 | GET /inventory-counts/:id/lines | inventory-counts.routes.ts:14 | `permitir("GET /inventory-counts/:id/lines")` | `"GET /inventory-counts/:id/lines": TODOS,` (:149) | getLines (inventory-counts.controller.ts:36) | sí / sí |
| C05 | PATCH /inventory-counts/:id/lines | inventory-counts.routes.ts:15 | `permitir("PATCH /inventory-counts/:id/lines")` | `"PATCH /inventory-counts/:id/lines": ALMACEN,` (:150) | recordLines (inventory-counts.controller.ts:43) | sí / sí |
| C06 | POST /inventory-counts/:id/close | inventory-counts.routes.ts:16 | `permitir("POST /inventory-counts/:id/close")` | `"POST /inventory-counts/:id/close": ALMACEN,` (:151) | close (inventory-counts.controller.ts:55) | sí / sí |
| C07 | POST /inventory-counts/:id/cancel | inventory-counts.routes.ts:17 | `permitir("POST /inventory-counts/:id/cancel")` | `"POST /inventory-counts/:id/cancel": ALMACEN,` (:152) | cancel (inventory-counts.controller.ts:67) | sí / sí |
| O01 | GET /purchase-orders | purchase-orders.routes.ts:16 | `permitir("GET /purchase-orders")` | `"GET /purchase-orders": TODOS,` (:118) | getAllOrders (purchase-orders.controller.ts:14) | sí / sí |
| O02 | GET /purchase-orders/export | purchase-orders.routes.ts:17 | `permitir("GET /purchase-orders/export")` | `"GET /purchase-orders/export": SOLO_ADMIN,` (:119) | exportOrders (purchase-orders.controller.ts:146) | sí / sí |
| O03 | GET /purchase-orders/suggestions | purchase-orders.routes.ts:19 | `permitir("GET /purchase-orders/suggestions")` | `"GET /purchase-orders/suggestions": TODOS,` (:120) | getSuggestions (purchase-orders.controller.ts:93) | sí / sí (reposicion.service.ts) |
| O04 | POST /purchase-orders/suggestions | purchase-orders.routes.ts:20 | `permitir("POST /purchase-orders/suggestions")` | `"POST /purchase-orders/suggestions": SOLO_ADMIN,` (:121) | generateFromSuggestions (purchase-orders.controller.ts:107) | sí / sí |
| O05 | GET /purchase-orders/:id | purchase-orders.routes.ts:21 | `permitir("GET /purchase-orders/:id")` | `"GET /purchase-orders/:id": TODOS,` (:122) | getOrderById (purchase-orders.controller.ts:27) | sí / sí |
| O06 | POST /purchase-orders | purchase-orders.routes.ts:22 | `permitir("POST /purchase-orders")` | `"POST /purchase-orders": SOLO_ADMIN,` (:123) | createOrder (purchase-orders.controller.ts:36) | sí / sí |
| O07 | POST /purchase-orders/:id/receipts | purchase-orders.routes.ts:23 | `permitir("POST /purchase-orders/:id/receipts")` | `"POST /purchase-orders/:id/receipts": ALMACEN,` (:124) | receiveOrder (purchase-orders.controller.ts:74) | sí / sí |
| O08 | PATCH /purchase-orders/:id | purchase-orders.routes.ts:24 | `permitir("PATCH /purchase-orders/:id")` | `"PATCH /purchase-orders/:id": SOLO_ADMIN,` (:125) | updateOrder (purchase-orders.controller.ts:53) | sí / sí |
| O09 | DELETE /purchase-orders/:id | purchase-orders.routes.ts:25 | `permitir("DELETE /purchase-orders/:id")` | `"DELETE /purchase-orders/:id": SOLO_ADMIN,` (:126) | deleteOrder (purchase-orders.controller.ts:127) | sí / sí |
| R01 | GET /reports | reports/index.ts:8 | `permitir("GET /reports")` | `"GET /reports": TODOS,` (:168) | getSummary (reports.controller.ts:11) | sí / sí (reports.service.ts) |
| R02 | GET /reports/period | reports/index.ts:9 | `permitir("GET /reports/period")` | `"GET /reports/period": TODOS,` (:171) | getPeriod (reports.controller.ts:44) | sí / sí (reports.service.ts) |
| R03 | GET /reports/abc | reports/index.ts:10 | `permitir("GET /reports/abc")` | `"GET /reports/abc": TODOS,` (:172) | getAbc (reports.controller.ts:101) | sí / no (reports.abc.ts) |
| R04 | GET /reports/expiring | reports/index.ts:11 | `permitir("GET /reports/expiring")` | `"GET /reports/expiring": TODOS,` (:174) | getExpiring (reports.controller.ts:121) | sí / sí (reports.caducidades.ts) |
| R05 | GET /reports/attention | reports/index.ts:12 | `permitir("GET /reports/attention")` | `"GET /reports/attention": TODOS,` (:170) | getAttention (reports.controller.ts:112) | sí / sí (reports.service.ts) |
| W01 | GET /warehouses | warehouses.routes.ts:11 | `permitir("GET /warehouses")` | `"GET /warehouses": TODOS,` (:155) | getAll (warehouses.controller.ts:9) | sí / sí |
| W02 | GET /warehouses/summary | warehouses.routes.ts:12 | `permitir("GET /warehouses/summary")` | `"GET /warehouses/summary": TODOS,` (:156) | getResumen (warehouses.controller.ts:16) | sí / sí |
| W03 | POST /warehouses | warehouses.routes.ts:13 | `permitir("POST /warehouses")` | `"POST /warehouses": SOLO_ADMIN,` (:157) | create (warehouses.controller.ts:24) | sí / sí |
| W04 | PUT /warehouses/:id | warehouses.routes.ts:14 | `permitir("PUT /warehouses/:id")` | `"PUT /warehouses/:id": SOLO_ADMIN,` (:158) | update (warehouses.controller.ts:32) | sí / sí |
| W05 | PATCH /warehouses/:id/default | warehouses.routes.ts:15 | `permitir("PATCH /warehouses/:id/default")` | `"PATCH /warehouses/:id/default": SOLO_ADMIN,` (:159) | hacerPredeterminado (warehouses.controller.ts:40) | sí / sí |
| W06 | PATCH /warehouses/:id/activate | warehouses.routes.ts:16 | `permitir("PATCH /warehouses/:id/activate")` | `"PATCH /warehouses/:id/activate": SOLO_ADMIN,` (:160) | activar (warehouses.controller.ts:48) | sí / sí |
| W07 | PATCH /warehouses/:id/deactivate | warehouses.routes.ts:17 | `permitir("PATCH /warehouses/:id/deactivate")` | `"PATCH /warehouses/:id/deactivate": SOLO_ADMIN,` (:161) | desactivar (warehouses.controller.ts:56) | sí / sí |

Nota de rutas: `reposicion` no tiene router propio; sus rutas son O03 y O04. El router de `reports` no está en `reports.routes.ts`, sino en `reports/index.ts`. Las rutas de productos (P01-P17) y las de conteos llevan `permitir` en cada línea; la protección de router (`requireAuth`) se ve solo en `product.routes.ts:16`.

## 2. Rutas que devuelven coste o importe (31)

Columna «Campo»: nombre literal del campo en la respuesta. Columna «Decisión por rol»: dónde se decide si se envía. «PERMISOS» significa que solo llega a quien la matriz permite llamar; la función no filtra por rol.

| ID | Método y ruta | Campo(s) coste/importe | Decisión por rol (archivo:línea) |
|---|---|---|---|
| P01 | GET /products | `costPrice`; `price` | `verCoste: req.userRole === "ADMIN"` (product.controller.ts:18); `segunCoste`/`sinCoste` quitan `costPrice` (product.service.ts:200-206, 263). `price` sin filtro |
| P02 | GET /products/export | `price` (PRODUCT_EXPORT_SELECT product.service.ts:122, filaDeExportacion :160); `costPrice` no verificado en el select | Ninguna: el controlador no pasa `verCoste` (product.controller.ts:182-200); solo PERMISOS TODOS |
| P03 | GET /products/lookup | `costPrice`; `price` | product.controller.ts:44; product.service.ts:200-206 (getByCode) |
| P04 | GET /products/labels (PDF) | `precio` (`Number(p.price)`, product.service.ts:348); `price` en select :319 | Ninguna: solo PERMISOS TODOS (product.routes.ts:23) |
| P05 | GET /products/:id | `costPrice`; `price` | product.controller.ts:31; product.service.ts:268-273 |
| P06 | GET /products/:id/movements | `costPrice` en `product` | product.controller.ts:148; product.service.ts:670-690 (`segunCoste`) |
| P08 | GET /products/:id/price-history | `price` (historial de precios); `costPrice` en `product` | product.controller.ts:279; product.service.ts:900-909 (`segunCoste` sobre product); `price` sin filtro |
| P09 | GET /products/:id/cost-history | coste histórico (`oldCost`/`newCost` en costHistory, product.service.ts:478) | Solo PERMISOS `"GET /products/:id/cost-history": SOLO_ADMIN` (api.ts:86); el controlador (product.controller.ts:260) no filtra por rol |
| P12 | POST /products | `costPrice`; `price` (respuesta: producto creado) | Solo PERMISOS `SOLO_ADMIN` (api.ts:90); no hay `segunCoste` en el controlador (product.controller.ts:72-88) |
| P13 | PUT /products/:id | `costPrice`; `price` (respuesta: producto) | Solo PERMISOS `SOLO_ADMIN` (api.ts:91) (product.controller.ts:89-105) |
| P15 | PATCH /products/:id/restore | `costPrice`; `price` (respuesta: producto) | Solo PERMISOS `SOLO_ADMIN` (api.ts:93) (product.controller.ts:123-139) |
| P16 | POST /products/:id/movements | `costPrice` en producto devuelto | product.controller.ts:230; product.service.ts:798 (`segunCoste`) |
| O01 | GET /purchase-orders | `unitPrice` en items | `verCoste: req.userRole === "ADMIN"` (purchase-orders.controller.ts:19); `segunCoste` quita `unitPrice` (purchase-orders.service.ts:48-50, 167) |
| O02 | GET /purchase-orders/export | `unitPrice`, `totalLine` (purchase-orders.service.ts:419-420) | Solo PERMISOS `SOLO_ADMIN` (api.ts:119); el controlador no pasa `verCoste` (purchase-orders.controller.ts:146-158) |
| O03 | GET /purchase-orders/suggestions | `precioPropuesto` (claves de coste de cada sugerencia) | `verCoste` (purchase-orders.controller.ts:95); reposicion.service.ts:184 |
| O04 | POST /purchase-orders/suggestions | `unitPrice` en las órdenes creadas (PurchaseOrder[]) | Solo PERMISOS `SOLO_ADMIN` (api.ts:121); sin `verCoste` en el controlador (purchase-orders.controller.ts:107-125) |
| O05 | GET /purchase-orders/:id | `unitPrice` | purchase-orders.controller.ts:29; purchase-orders.service.ts:170-173 |
| O06 | POST /purchase-orders | `unitPrice` en la orden creada | Solo PERMISOS `SOLO_ADMIN` (api.ts:123); sin `verCoste` en purchase-orders.controller.ts:36-52 |
| O07 | POST /purchase-orders/:id/receipts | `unitPrice` en la orden devuelta; `costPrice` actualizado en el servicio | purchase-orders.controller.ts:80; purchase-orders.service.ts:370 (`segunCoste`) |
| O08 | PATCH /purchase-orders/:id | `unitPrice` en la orden (si se devuelve) | Solo PERMISOS `SOLO_ADMIN` (api.ts:125); sin `verCoste` en purchase-orders.controller.ts:53-73 |
| C01 | GET /inventory-counts | `valueOver`, `valueShort`, `linesWithoutCost` (summary) | `opciones` → `verCoste` (inventory-counts.controller.ts:7; inventory-counts.service.ts:157-170, 101-113 `conResumen`) |
| C02 | POST /inventory-counts | `valueOver`, `valueShort`, `linesWithoutCost` | inventory-counts.controller.ts:7, 24-35; inventory-counts.service.ts:187-233 |
| C03 | GET /inventory-counts/:id | `valueOver`, `valueShort`, `linesWithoutCost` | inventory-counts.controller.ts:17; inventory-counts.service.ts:175-178 |
| C04 | GET /inventory-counts/:id/lines | `unitCost` por línea | inventory-counts.controller.ts:36; inventory-counts.service.ts:123-137 (`aLinea`) |
| C05 | PATCH /inventory-counts/:id/lines | `unitCost` por línea | inventory-counts.controller.ts:43; inventory-counts.service.ts:288-334 |
| C06 | POST /inventory-counts/:id/close | `valueOver`, `valueShort`, `unitCost` | inventory-counts.controller.ts:55; inventory-counts.service.ts:343-405 |
| C07 | POST /inventory-counts/:id/cancel | `valueOver`, `valueShort`, `unitCost` | inventory-counts.controller.ts:67; inventory-counts.service.ts:409-417 |
| W02 | GET /warehouses/summary | `costValue`, `unitsWithoutCost` | `verCoste: req.userRole === "ADMIN"` (warehouses.controller.ts:19); warehouses.service.ts:69-73 |
| R01 | GET /reports | importes del resumen (`ResumenReporte`: ventas, margen, `costedSaleValue`, `potentialMargin`, `inventoryCostValue`, aviso «sin coste») | `conImportes: req.userRole === "ADMIN"` (reports.controller.ts:14); reports.service.ts:357-362, 432, 516-517, 585, 596. Respuesta PDF también (reports.controller.ts:14-24) |
| R02 | GET /reports/period | `salesRevenue`, `purchaseAmount` (JSON, CSV y PDF) | `conImportes = req.userRole === "ADMIN"` (reports.controller.ts:48); CSV: reports.controller.ts:50-80; reports.service.ts:672 |
| R04 | GET /reports/expiring | `unitCost`, `costValue`, importes del resumen | `verCoste: req.userRole === "ADMIN"` (reports.controller.ts:123); reports.caducidades.ts:73, 122, 137 |

Rutas del perímetro sin coste ni importe en la respuesta: P07, P10, P11, P14, P17, O09, R03 (`revenue` se escribe en `product_abc`, reports.abc.ts:110; la respuesta de `resumen` no se ha leído campo a campo), R05, W01, W03, W04, W05, W06, W07. Ver «No se pudo completar».

Campos no tomados en cuenta: `total` de paginación (`meta.total`) no es importe.

## 3. Exportaciones (CSV / PDF / XLSX) de estas rutas

| Ruta | Formato | archivo:línea |
|---|---|---|
| GET /products/export | `enviarExportacion` (CSV/JSON por `format`) | product.controller.ts:182-200; product.service.ts:545-557 (`exportarPorLotes`); shared/lib/exportacion.ts:69 |
| GET /products/:id/movements/export | CSV (`exportProductMovementsCsv` en frontend) | product.controller.ts:155-181; product.service.ts:718 (`exportarMovimientosPorLotes`) |
| GET /products/labels | PDF (`application/pdf`, `etiquetas-stockly.pdf`) | product.controller.ts:51-68 (cabeceras :62-63); product.etiquetas.ts |
| GET /purchase-orders/export | `enviarExportacion` | purchase-orders.controller.ts:146-158; purchase-orders.service.ts:385 (`contarParaExportar`), :390 aprox. (`exportarPorLotes`), :419-420 (`unitPrice`, `totalLine`) |
| GET /reports?format=pdf | PDF (`reporte-stockly.pdf`) | reports.controller.ts:14-30 (cabeceras :24-25) |
| GET /reports/period?format=csv / pdf | CSV y PDF (`informe-{from}-{to}.pdf`) | reports.controller.ts:44-100 (rama CSV y PDF; cabeceras :84-85) |

## 4. Frontend (diff-F)

### 4a. Llamadas a la API desde los archivos del diff

El mapeo de hooks a endpoints se hace por el `import` y la función de `src/modules/*/api/*.api.ts` que usa cada hook. Donde el hook no se ha abierto, se indica.

| Archivo diff-F (línea) | Hook / llamada | Ruta llamada (archivo:línea de la API) |
|---|---|---|
| src/modules/products/hooks/useCostHistory.ts:13 | `queryFn: () => getCostHistory(productId, page)` | GET `/products/${productId}/cost-history` (product.api.ts:116) |
| src/modules/products/hooks/useCostHistory.ts:16 | `enabled: !!productId && verCoste` | (solo condiciona la llamada; el filtro real lo hace PERMISOS) |
| src/modules/auth/hooks/useLogin.ts:12 | `AuthAPI.login(form)` | POST `/auth/login` (auth.api.ts:35) |
| src/modules/auth/hooks/useLogout.ts:14 | `AuthAPI.logout` | POST `/auth/logout` (auth.api.ts:40) |
| src/modules/dashboard/components/DashboardPage.tsx:60 | `useReports({ enabled })` | GET `/reports` (reports.api.ts:7), hook no abierto |
| src/modules/dashboard/components/DashboardPage.tsx:63 | `useAtencion()` | GET `/reports/attention` (reports.api.ts:13), hook no abierto |
| src/modules/reports/components/ReportsPage.tsx:79 | `useReports()` | GET `/reports` (reports.api.ts:7), hook no abierto |
| src/modules/reports/components/ReportsPage.tsx:13 y 83 | `downloadReportPdf()` | GET `/reports?format=pdf` (reports.api.ts:17-18) |
| src/modules/reports/components/CaducidadesPage.tsx:92 | `useExpiryReport({...})` | GET `/reports/expiring` (reports.api.ts:56), hook no abierto |
| src/modules/reports/components/CaducidadesPage.tsx:29 | `useWriteOffLot()` | No localizado en `api/` (hook no abierto) |
| src/modules/products/components/StockMovementsPage.tsx:56 | `useStockMovements(id, …)` | GET `/products/:id/movements` (product.api.ts:111), hook no abierto |
| src/modules/products/components/StockMovementsPage.tsx:63 | `usePriceHistory(id)` | GET `/products/:id/price-history` (product.api.ts:123), hook no abierto |
| src/modules/products/components/StockMovementsPage.tsx:67 | `useCostHistory(id, costPage, verCoste)` | GET `/products/:id/cost-history` (product.api.ts:116) |
| src/modules/products/components/StockMovementsPage.tsx:21 | `exportProductMovementsCsv` | GET `/products/:id/movements/export` (product.api.ts:156-170) |
| src/modules/products/components/ProductForm.tsx:68-69 | `useCreateProduct()` / `useUpdateProduct()` | POST `/products` (product.api.ts:71); PUT `/products/:id` (product.api.ts:78) |
| src/modules/products/components/ProductForm.tsx:77-80 | `useCategories`, `useBrands`, `useSuppliers`, `useTags` | No mapeado a `/categories`, `/brands`, `/suppliers`, `/tags` (hooks no abiertos) |
| src/modules/inventory-counts/components/InventoryCountPage.tsx:114, 247 | `useInventoryCountLines(id, …)` | GET `/inventory-counts/:id/lines` (inventory-counts.api.ts:26), hook no abierto |
| src/modules/inventory-counts/components/InventoryCountPage.tsx:330 | `useInventoryCount(id)` | GET `/inventory-counts/:id` (inventory-counts.api.ts:21), hook no abierto |
| src/modules/inventory-counts/components/InventoryCountPage.tsx:334-335 | `useCloseInventoryCount`, `useCancelInventoryCount` | POST `/inventory-counts/:id/close` (api.ts:41); POST `/inventory-counts/:id/cancel` (api.ts:46) |
| src/modules/inventory-counts/components/InventoryCountPage.tsx:340 | `useRecordInventoryCountLines(id)` | PATCH `/inventory-counts/:id/lines` (inventory-counts.api.ts:36) |
| src/modules/purchase-orders/components/PurchaseOrdersPage.tsx:345 | `useCreatePurchaseOrder()` | POST `/purchase-orders` (purchase-orders.api.ts:24) |
| src/modules/purchase-orders/components/PurchaseOrdersPage.tsx:560 | `usePurchaseOrders({...})` | GET `/purchase-orders` (purchase-orders.api.ts:17) |
| src/modules/purchase-orders/components/PurchaseOrdersPage.tsx:571-573 | `useUpdatePurchaseOrder`, `useDeletePurchaseOrder`, `useReceivePurchaseOrder` | PATCH `/purchase-orders/:id` (api:32); DELETE `/purchase-orders/:id` (api:43); POST `/purchase-orders/:id/receipts` (api:38) |
| src/modules/purchase-orders/components/SugerenciasReposicionPage.tsx:80 | `useReorderSuggestions({...})` | GET `/purchase-orders/suggestions` (purchase-orders.api.ts:51), hook no abierto |
| src/modules/purchase-orders/components/SugerenciasReposicionPage.tsx:81 | `useGenerateFromSuggestions()` | POST `/purchase-orders/suggestions` (purchase-orders.api.ts:57), hook no abierto |
| src/modules/warehouses/components/WarehousesPage.tsx:28-29 | `useCreateWarehouse`, `useUpdateWarehouse` | POST `/warehouses` (warehouses.api.ts:20); PUT `/warehouses/:id` (api:25) |
| src/modules/warehouses/components/WarehousesPage.tsx:68 | `useAlmacenesConCifras()` | GET `/warehouses/summary` (warehouses.api.ts:15), hook no abierto |
| src/modules/warehouses/components/WarehousesPage.tsx:69-70 | `useSetDefaultWarehouse`, `useSetWarehouseActive` | PATCH `/warehouses/:id/default` (api:30); PATCH `/warehouses/:id/activate` o `/deactivate` (api:35) |
| src/shared/api/axios.ts:92 | `api.post("/auth/refresh")` | POST `/auth/refresh` (cliente axios) |
| src/shared/api/axios.ts:118 | sondeo de avisos | `/notifications/unread-count` (condición en el interceptor) |

Archivos del diff-F sin llamadas propias a la API: `e2e/flows.spec.ts` (test), `ProductDetailModal.tsx` (solo enlaces), `dashboard/components/AtencionDeHoy` (solo enlaces), `i18n/*`, `shared/contratos/api.generated.ts`, `tests/*`.

### 4b. Caché en `axios.ts`, `useLogin.ts`, `useLogout.ts`

| Archivo:línea | Acción sobre la caché | Momento |
|---|---|---|
| src/shared/api/axios.ts:98 | `queryClient.clear()` | Tras fallar el `POST /auth/refresh` en un 401 (interceptor de respuesta), antes de `location.replace("/auth/login")` (:99-100) |
| src/shared/api/axios.ts:111 | `queryClient.clear()` | 401 posterior (refresh ya intentado o no aplicable), antes de `location.replace("/auth/login")` (:112) |
| src/modules/auth/hooks/useLogin.ts:17 | `qc.clear()` | `onSuccess` del login, antes de `navigate("/")` (:18) |
| src/modules/auth/hooks/useLogout.ts:19 | `qc.clear()` | `onSuccess` del logout, antes de `navigate("/auth/login")` (:20) |

Ningún otro `removeQueries`/`invalidateQueries` en los tres archivos. La caché se vacía entera (`clear()`), no solo por clave.

## Totales por apartado

- Rutas del perímetro (sección 1): 45 (17 productos, 7 conteos, 9 compras incluido reposición, 5 informes, 7 almacenes).
- Rutas con coste o importe (sección 2): 31.
- Exportaciones (sección 3): 6 rutas con export (P02, P07, P04 PDF, O02, R01 PDF, R02 CSV/PDF).
- Llamadas frontend (4a): 33 filas.

## No se pudo completar

- `GET /reports/abc` (R03): no se leyó la forma completa de la respuesta de `abcService.resumen()` (reports.abc.ts). Se dejó sin marca de importe. Confirmar si devuelve `revenue` por producto.
- `GET /products/export` (P02): el campo `costPrice` no se confirmó en `PRODUCT_EXPORT_SELECT` (product.service.ts:117-125) ni en `filaDeExportacion` (:155).
- `GET /products/:id/movements/export` (P07): no se leyó el contenido de cada fila de `exportarMovimientosPorLotes` (product.service.ts:718-), por lo que no se sabe si lleva coste.
- `GET /warehouses` y las mutaciones de almacenes (W01, W03-W07): `warehouses.service.ts:57-58` devuelve `findMany` sin `select`; las columnas del modelo `Warehouse` no se revisaron. Se marcan sin coste.
- `POST /products/import` (P11) y `PATCH /products/bulk-stock` (P17): la respuesta se leyó solo en el controlador (contadores / resultados); no se revisó `importBulk` ni `bulkUpdateStock` para ver si devuelven productos con coste.
- Respuestas de `generateFromSuggestions`, `createOrder` y `updateOrder` (O04, O06, O08): el servicio no se abrió línea a línea. Se marcan `unitPrice` por la tabla de tipos de compra y la regla de `segunCoste`, no por lectura de la respuesta.
- Frontend: los hooks `useReports`, `useAtencion`, `useStockMovements`, `usePriceHistory`, `useInventoryCountLines`, `useCategories`, `useBrands`, `useSuppliers`, `useTags`, `useWriteOffLot`, `useReorderSuggestions`, `useAlmacenesConCifras` y similares no se abrieron; su endpoint se infiere del nombre y de la función de `api/*.api.ts` que se ve en el diff. Los que van sin enlace a su definición están marcados así.
- `GET /reports/attention` (R05) se marca sin coste leyendo `getAttention` (reports.service.ts:636-660) y `caducidadesService.informe({limit:"1"})`; no se verificó `productosConStockBajo` ni `caducidades.summary` en detalle.
- No se revisaron rutas fuera de los módulos de diff-B (`users`, `settings`, `sale-orders`, etc.), que no entran en el encargo.
