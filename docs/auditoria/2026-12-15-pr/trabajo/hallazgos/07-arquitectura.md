# Área 07 · Arquitectura, datos y resiliencia · hallazgos provisionales

Revisado: diff completo de B (`897d745..HEAD`, 15 archivos de `src` sin tests) y de F (`d552021..HEAD`, `src` sin tests, i18n ni `api.generated.ts`), leídos enteros. Contrato: `Stockly-B/src/contratos/api.ts` contra `Stockly-F/src/shared/contratos/api.generated.ts` (cabecera de 12 líneas aparte). Para seguir quién llama a qué: todos los usos de `costPrice`, `unitCost`, `productsWithoutCost` y `OpcionesDeCoste` en `src` de B; todos los usos de coste e importes en `src` de F, incluidos los consumidores que el diff no toca (`ProductsPage`, `PurchaseOrdersPage` completa, `SugerenciasReposicionPage`); `sale-orders.service.ts` (cabecera) y los `include` de `purchase-orders`, `stock-transfers` y `reposicion`. Por muestra: cabecera de `coste-solo-admin.test.ts` (el resto de los tests solo por nombre). No abiertos: `shared/lib/stock.ts` (no está en el diff, ver abajo), migraciones y `schema.prisma` (el diff no los toca), `reports.service.ts` fuera de `getSummary`. Alcance de tramo: no hay cambios en transacciones, en `stock.ts` ni en el esquema de datos.
Herramientas ejecutadas: `git diff`/`git grep`; `tsc --noEmit` en B (sin errores); `tsc -b --noEmit` en F (sin errores); `pnpm exec vitest run` en F sobre 8 archivos del tramo (`CosteSoloAdmin` de productos y de compras, `Conteo`, `resumen`, `Almacenes`, `Lotes`, `vaciarCache`, `StockMovementsPage`): 8 de 8 archivos, 192 tests, todos en verde. No se ejecutó ningún test de B. Sin skills de apoyo.
Modelo: Sonnet 5.5 · esfuerzo high. Profundidad rápida: solo Crítico y Alto.

## Hallazgos

Ninguno Crítico ni Alto en el área 7 dentro del alcance. Las cuatro preguntas del encargo tienen respuesta abajo; lo que sale de ellas es Medio o menor y, por la profundidad, solo se anota en *Hipótesis por verificar* y *Para otras áreas*.

Respuestas a las preguntas del encargo, con la evidencia:

1. **Contrato B y F coinciden.** `diff` entre `Stockly-B/src/contratos/api.ts` y `api.generated.ts` sin las 12 líneas de cabecera: sin diferencias. Los tipos del frontend (`Product`, `PurchaseOrder`, `InventoryCount`, `ReportSummary`, `WarehouseWithFigures`, `Caducidad`, `SugerenciaReposicion`) son `z.infer` del generado, no declaraciones a mano.
2. **Hacer opcionales los campos de coste no rompe consumidores del frontend.** Como los tipos salen del contrato, TypeScript obliga a tratar `undefined` en cada uso: `tsc -b --noEmit` pasa limpio y no queda ningún consumidor de coste sin guarda. Se revisaron además a mano los puntos del encargo:
   - `toFixed`/`formatearImporte` sobre coste: todos van detrás de `!== undefined` (`ProductDetailModal.tsx:148`, `StockMovementsPage.tsx:215`, `WarehousesPage.tsx:129`, `CaducidadesPage.tsx:455`, `PurchaseOrdersPage.tsx:827`).
   - Total que sume `undefined` a `NaN`: `orderTotal` (`PurchaseOrdersPage.tsx:58`) solo se llama detrás de `conPrecios(order)` (`:713`, `:838`). No hay otro llamador. Los totales de caducidades, conteo y reportes se pintan solo si la clave llega (`CaducidadesPage.tsx:416,433`, `InventoryCountPage.tsx:115-116`).
   - Ordenar por coste: no existe en ninguna tabla ni selector de F.
   - Los formularios que escriben coste (`ProductForm`, `OrderFormModal`, `SugerenciasReposicionPage`) son de ADMIN y usan `!= null`, que cubre `null` y `undefined`. El cambio en `ProductForm.tsx:161` evita además que un `undefined` se traduzca en «» y borre el coste al editar.
3. **Los cálculos derivados siguen bien para ADMIN y no se hacen con coste ausente para los demás.** En B el recorte es siempre sobre la salida, después de calcular: `conResumen` separa `valueOver`/`valueShort`/`linesWithoutCost` con desestructuración (`inventory-counts.service.ts:101,108`); la valoración al cerrar sigue en SQL (`:391`, `unitCost = p."costPrice"`) y no depende del rol; `caducidades` calcula `costValue` a partir de `unitCost` sin redondear antes (`reports.caducidades.ts:122-126`) y el resumen redondea solo los importes (`:637-642`); `getSummary` mueve `productsWithoutCost` al bloque de importes junto a `inventoryCostValue` (`reports.service.ts:593-598`) y el margen potencial sigue como `costedSaleValue - inventoryCostValue`; la recepción de compra recalcula el coste medio con el `unitPrice` guardado dentro de la transacción y recorta la orden **después** (`purchase-orders.service.ts:333-370`). Ningún cálculo de dinero usa un valor recortado.
4. **Transacciones y `stock.ts`: sin cambios.** `stock.ts` no está en el diff. La única reestructuración transaccional es `receive`: `return prisma.$transaction(...)` pasa a `const orden = await prisma.$transaction(...); return segunCoste(orden, verCoste)`. El contenido y el alcance de la transacción son los mismos; `hoyDelNegocio()` sigue fuera, como antes.
5. **Contrato de permisos.** `GET /products/:id/cost-history` pasa a `SOLO_ADMIN` en `PERMISOS` (`api.ts:86`); el frontend deja de pedirlo si el producto no trae coste (`useCostHistory.ts:263`, `enabled: ... && verCoste`), así que no hay 403 de fondo para WAREHOUSE. Swagger declarado en `swagger.paths.ts:294-299`.

## Matriz de autorización

No aplica (área 7).

## Hipótesis por verificar

- **H-1 · El recorte por rol está repartido, y el patrón no impide olvidarlo (Medio, no se desarrolla por la profundidad).** Evidencia: el recorte se ha implementado cuatro veces con el mismo diseño pero sin código compartido:
  - `OpcionesDeCoste` declarado tres veces (no exportado): `product.service.ts:196-204`, `purchase-orders.service.ts:37-51`, `inventory-counts.service.ts:45-54`. Reposición, caducidades y almacenes usan un literal `{ verCoste?: boolean }`, y reportes usa otro nombre para lo mismo (`conImportes`, `reports.service.ts:357`).
  - Dos `segunCoste` distintos con la misma firma de nombre: producto (`product.service.ts:205`, quita `costPrice`) y orden de compra (`purchase-orders.service.ts:48`, quita `unitPrice` de las líneas). Más spreads condicionales a mano en conteos, caducidades, reposición y almacenes (`...(verCoste && {...})`).
  - La decisión `req.userRole === "ADMIN"` está escrita inline en 19 sitios de seis controladores (`product.controller.ts` ×6, `purchase-orders.controller.ts` ×4, `reports.controller.ts` ×3, `warehouses.controller.ts`, `inventory-counts.controller.ts` vía `opciones(req)`).
  - El patrón es por defecto seguro **solo si el servicio lo adopta**. P-02-1 (`sale-orders` devuelve `unitCost`) es la prueba: el diff de coste no pasó por ese módulo y nada lo detecta, porque la causa raíz es que Prisma `include` sobre `SaleOrderItem` devuelve todas las columnas y `...item` las esparce (ver `sale-orders.service.ts:43-57`). Cualquier columna nueva con coste en un módulo con `include` y spreads se filtrará por defecto.
  - No es Alto por sí mismo: no hay fallo propio más allá de P-02-1. Qué lo subiría: una segunda fuga de coste a un rol no ADMIN en un módulo fuera del diff (transferencias, clientes, notificaciones) que no sea la de ventas; el barrido dinámico de claves de coste sobre todas las rutas (ver Pendiente) lo confirmaría o lo descartaría.
- **H-2 · Despliegue en dos tiempos (Bajo/Medio).** Quitar `costPrice` y los importes del JSON para los roles no ADMIN es un cambio incompatible hacia atrás para cualquier cliente que dé esas claves por presentes. F y B se publican por separado (ADR 0006: contrato copiado entre repositorios, `frescura.test.ts` solo comprueba el repositorio de F contra el de B). Si el backend nuevo sale antes que el frontend nuevo, un WAREHOUSE vería `formatearImporte(undefined)` en la ficha, el conteo y los almacenes hasta que se publique F. Confirmaría: ver si el orden de publicación está escrito en `docs/` o en el CHANGELOG; si no, anotarlo (F primero, B después, o ambos).
- **H-3 · `?aviso=sinCoste` por URL con rol no ADMIN.** `ProductsPage.tsx:66` convierte el parámetro en `withoutCost: true`, y el servicio responde 403 a quien no es ADMIN (`product.service.ts:338`). El enlace solo se pinta cuando llega `productsWithoutCost` (ADMIN), así que la ruta normal no lo dispara; una URL pegada o guardada de un ADMIN abierta por otro rol daría una pantalla de error en vez de la lista vacía. Bajo, verificar en ejecución.
- **H-4 · `StockMovementsPage` con `?tab=costs` y rol no ADMIN.** La pestaña se retira de la lista pero el panel se condiciona por `verCoste && activeTab === "costs"` (`:243`), así que quedaría sin ningún panel visible si el estado inicial de la pestaña viniera de la URL. Bajo, verificar si el estado se inicializa desde la URL.

## Pendiente de verificar en ejecución

- Barrido final de claves de coste (`costPrice`, `unitCost`, `unitPrice` de compras, `costValue`, `proposedUnitPrice`, `valueOver`, `valueShort`) sobre todas las rutas GET con cada rol no ADMIN, incluido cualquier módulo que devuelva productos u órdenes anidadas (ventas, transferencias, clientes). Es el cierre natural de H-1.
- Con WAREHOUSE: abrir una orden de compra, un conteo cerrado, almacenes, caducidades y la ficha del producto, y confirmar que no queda columna vacía ni hueco de maquetación.

## Para escalar

Nada que exija más capacidad.

## Puntos fuertes

- **Contrato único y verificado.** B y F coinciden byte a byte tras la cabecera, los tipos del frontend se derivan del contrato y `frescura.test.ts` rompe la suite si divergen; hacer los campos opcionales no ha exigido tocar tipos a mano, y `tsc` garantiza que ningún consumidor trata el coste como presente. Es la razón por la que el cambio no rompe nada en F pese a tocar una docena de pantallas.
- **Recorte por la salida, nunca por el cálculo.** Todos los importes se calculan completos y se recortan al final; no hay un cálculo que mire el rol. Por eso los derivados no se estropean y no hay `NaN` por coste ausente.
- **Por defecto seguro dentro de los servicios del tramo** (`verCoste = false`) y decisión en el controlador a partir del rol leído de la base, no del JWT.
- **La interfaz decide por el dato, no por el rol** (`costPrice !== undefined`): no puede pintar un «sin coste» falso ni desincronizarse si el rol cambia.
- **El cambio no toca transacciones, `stock.ts` ni el esquema.** Cero riesgo de datos en este tramo; sin migraciones en el diff.
- **Cobertura de pruebas proporcionada:** `coste-solo-admin.test.ts` y `coste-solo-admin-operativo.test.ts` barren el JSON entero buscando la clave, no solo validan con zod (que descarta claves extra).

## Para otras áreas

- Seguridad (área 2): la causa arquitectónica de P-02-1 está en H-1 (no hay mecanismo común de recorte y los `include` esparcen todas las columnas). Una solución estructural, si se quiere cerrar la clase entera: función única `recortarCoste(respuesta, rol)` en `src/shared/` o un middleware de salida con lista de claves de coste del contrato (`CLAVES_DE_COSTE` ya existe en el test), en vez de `OpcionesDeCoste` por módulo.
- QA (área 8): el barrido de `CLAVES_DE_COSTE` (`coste-solo-admin-operativo.test.ts`) no cubre ventas; como la lista vive en un test y no en el contrato, un módulo nuevo no entra en ella por defecto.
- Documentación (área 10): la política «el coste es del ADMIN; el precio de venta, de todos» (AUD-009/023/024) está repartida en comentarios de código y no en un ADR; vale uno corto junto a `0006-contrato-copiado-entre-repositorios.md`, incluyendo el orden de publicación de F y B (H-2).
