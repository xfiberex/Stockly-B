# Área 05 · Accesibilidad y semántica · hallazgos provisionales
Revisado: diff de F leído en las pantallas del encargo (`ProductDetailModal`, `ProductForm`, `StockMovementsPage`, `PurchaseOrdersPage`, `SugerenciasReposicionPage`, `CaducidadesPage`, `ReportsPage`, `WarehousesPage`, `InventoryCountPage`, `DashboardPage`) y el diff de `es.ts` (6 claves nuevas). Por muestra: `InventoryCountPage.tsx` 440-470, cabecera de `src/tests/accesibilidad.test.ts`. No abiertos: `en.ts` (mismas claves, por el patrón del diff), `docs/design-system.md`, resto de las pantallas fuera del diff.
Herramientas ejecutadas: ninguna (revisión estática; el contraste, el foco y el árbol de accesibilidad exigen la app corriendo).
Modelo: Sonnet 5.5 · esfuerzo medium. Profundidad rápida: solo Crítico y Alto.

## Hallazgos
Sin hallazgos Crítico ni Alto en el tramo.

## Matriz de autorización
No aplica.

## Hipótesis por verificar
- Tablas con columnas que desaparecen: en `PurchaseOrdersPage.tsx` (cabecera `conPrecios(order)` en `:812-813`, celdas por `item.unitPrice !== undefined`, `tfoot` también condicionado) y en `InventoryCountPage.tsx:250,281,304` (`conValor` en cabecera y celdas) cabeceras y celdas se ocultan con la misma condición, y el `colSpan` del total solo existe cuando hay precios, así que quedan alineados. Se desalinearía solo si el servidor mandara `unitPrice` en unas líneas y en otras no, caso que el contrato no prevé.
- `StockMovementsPage.tsx:64,193,463`: la pestaña «Costes» sale cuando llega `costPrice`; con los datos aún sin cargar no está y aparece después (salto de la lista de pestañas, no pérdida de foco). Comprobarlo con teclado en ejecución. Bajo.
- Avisos nuevos (`caducidades.subtituloSinValor`, tarjetas «Sobrante (uds.)» / «Faltante (uds.)», `lotesYUnidades`): son texto estático dentro de cabeceras y tarjetas, no mensajes de estado, así que no necesitan `role`. Sin hallazgo. Los dos cambios de formato solo cambian la etiqueta de una tarjeta que existía.
- `WarehousesPage.tsx:126`: `grid-cols-2` frente a `grid-cols-3` según llegue `costValue`; solo visual, revisar el reflujo a 320 px en ejecución.

## Pendiente de verificar en ejecución
- Recorrido con teclado y lector de pantalla de `/purchase-orders` (detalle de orden), `/inventory-counts/:id` y `/expiry` con un rol no ADMIN, para confirmar que no quedan cabeceras vacías ni etiquetas que anuncien un valor ausente.
- Contraste de los textos de apoyo (`text-foreground-muted`) en tema oscuro en las pantallas tocadas.

## Para escalar
Nada.

## Puntos fuertes
- La ausencia de dato se resuelve **quitando** la columna, la tarjeta o el `<dt>`/`<dd>` y no pintando un guion o `$0.00`; así un lector de pantalla no anuncia «valor a coste: guion» ni una columna vacía.
- El tramo cambia el texto de la etiqueta cuando falta el importe («Faltante (uds.)»), de modo que la tarjeta sigue diciendo lo que mide.
- Los tests de F comprueban las cabeceras con `getByRole("columnheader")`, es decir, la estructura que lee la tecnología de apoyo.
- Existen guardias de accesibilidad en `src/tests/accesibilidad.test.ts` que se ejecutan en `pnpm verify`.

## Para otras áreas
Nada.
