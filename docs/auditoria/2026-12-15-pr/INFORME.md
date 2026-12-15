# Auditoría · Stockly · 2026-12-15 · revisión de cambios (`pr`)

## 0. Alcance acordado

- **Commits auditados:** `Stockly-B` `884e2e6` y `Stockly-F` `82a87aa`, los dos en la rama `main`, con el árbol limpio e iguales a `origin/main` tras `git fetch --prune`.
- **Alcance:** `diff` desde la revisión anterior (preset `pr`; base `897d745` en B y `d552021` en F). El preset pide comparar con `origin/main`, y ese diff estaba vacío en los dos repositorios. Por acuerdo con el propietario se revisa **lo subido desde la revisión anterior** ([2026-12-08-pr](../2026-12-08-pr/INFORME.md)), más lo que llama o es llamado por esos archivos.
  - **B:** base `897d745`. 29 archivos cambiados, 0 nuevos sin seguimiento y 0 borrados (`git diff --name-only --diff-filter=d`, `git ls-files --others` y `--diff-filter=D`).
  - **F:** base `d552021`. 28 archivos cambiados, 0 nuevos y 0 borrados.
  - Las listas están en `trabajo/diff-B.txt` y `trabajo/diff-F.txt`.
  - El tramo son las tareas `AUD-021` (dependencias), `AUD-022` (caché del cliente al cambiar de sesión), `AUD-023` y `AUD-024` (el coste, solo para ADMIN).
- **Fuera de la lectura:** `pnpm-lock.yaml`, que cubre `pnpm audit`; `api.generated.ts`, que es generado y solo se cotejó con el contrato; los `.md`; y la carpeta de la revisión anterior.
- **Áreas incluidas:** 2 Seguridad, 5 Accesibilidad, 7 Arquitectura y 8 QA. Las demás quedan fuera del preset.
- **Profundidad:** rápida, solo Crítico y Alto.
- **Verificación:** solo estática en las cuatro áreas, porque no se acordó levantar el entorno. La línea base sí se ejecutó (§9).
- **Superficie:** **45 de 45** puntos de entrada del perímetro revisados (`trabajo/superficie.md` y la matriz de autorización de `trabajo/hallazgos/02-seguridad.md`). Siguiendo el rastro del coste se añadieron 4 rutas de ventas, fuera del perímetro.
- **Modelos:**

  | Encargo | Modelo · esfuerzo |
  |---|---|
  | Línea base y superficie (`recolector-datos`) | Haiku · low |
  | Áreas 2 y 7 (`auditor-area`) | Sonnet · high |
  | Áreas 8 y 5 (`auditor-area`, un solo encargo) | Sonnet · medium |
  | Verificación de P-08-2 (`verificador-hallazgos`) | Sonnet · high |

  El verificador de P-02-1 se paró a medias: el hallazgo era la tarea `AUD-025`, ya abierta (§8). Sin escalados.
- **Supuestos:**
  - La suite de B corre contra `Stockly_test` en `localhost`.
  - `pnpm audit` se ejecutó con el acuerdo del propietario. Envía la lista de dependencias al registro de npm.

## 1. Resumen ejecutivo

**Veredicto de release:** con reservas

- El tramo hace lo que promete. Dentro de los 45 puntos de entrada del perímetro, ningún rol que no sea ADMIN recibe coste ni importes, en ninguna forma: JSON, CSV, PDF, historiales, órdenes de compra, conteos, almacenes o caducidades.
  - Las escrituras de coste son `SOLO_ADMIN` o no aceptan coste del cliente.
  - El contrato de B y el generado de F coinciden byte a byte. `tsc` garantiza que ninguna pantalla trate el coste como presente.
  - `AUD-022` vacía la caché en el login, el logout, el 401 y el refresco fallido.
- **Ningún hallazgo nuevo de severidad Crítico o Alto.**
- **La reserva es `AUD-025`**, ya abierta en el Tier 1 desde el 2026-12-08. Las líneas de venta siguen devolviendo `unitCost` a todos los roles. Esta revisión le añade una ruta, `POST /sale-orders/:id/ship` (WAREHOUSE), y la red de pruebas que falta (§8).
- La línea base de B salió primero en rojo por el entorno, no por el código: a `Stockly_test` le faltaba la migración de `AUD-020`. Con la migración aplicada, 1963 de 1963 tests pasan (§9). F pasa `pnpm verify` entero.
- `pnpm audit`: 0 avisos en los dos repositorios.

Los hallazgos más graves que siguen abiertos:
1. `AUD-025` · Las órdenes de venta devuelven a todos los roles el coste de cada línea (`unitCost`), fuera del contrato. Ya conocido.

## 2. Puntuación por área

| Área | Nota | Profundidad · modelo | Anterior | Δ (completo, parcial o no comparable) | Verificación | Justificación |
|---|---|---|---|---|---|---|
| 2 · Seguridad | 7 | rápida · Sonnet high | 9 | no comparable (un diff mide otro código cada vez) | solo estática | El único Alto abierto del alcance es `AUD-025`, ya conocido, en ventas. El tramo no abre ninguno: 45 de 45 rutas correctas. Baja porque la revisión anterior no tenía `AUD-025` abierta, no porque el tramo empeore |
| 5 · Accesibilidad | 10 | rápida · Sonnet medium | 10 | no comparable (diff) | solo estática | Las columnas, tarjetas y `<dt>` se quitan en lugar de pintar un guion o `$0.00`; cabeceras, celdas y `colSpan` siguen alineados |
| 7 · Arquitectura | 10 | rápida · Sonnet high | 10 | no comparable (diff) | solo estática | Contrato idéntico en B y F; los importes se calculan completos y se recortan a la salida; no hay cambios en transacciones, `stock.ts` ni el esquema |
| 8 · QA y testing | 10 | rápida · Sonnet medium | 10 | no comparable (diff) | solo estática | Los tests nuevos comprueban la respuesta cruda por rol. Le falta red a ventas (va en `AUD-025`) y la prueba del PDF es débil (Medio, §7) |

## 3. Hallazgos

Esta revisión no abre ningún hallazgo nuevo de severidad Crítico o Alto. El único Alto abierto del alcance ya tenía tarea:

### AUD-025 · Las órdenes de venta devuelven a todos los roles el coste de cada línea (`unitCost`), fuera del contrato
**Área:** Seguridad · **Severidad:** Alto · **Confianza:** Alta · **Verificación:** estática · **Esfuerzo:** Bajo
**Ubicación:** `Stockly-B/src/modules/sale-orders/sale-orders.service.ts:21-34` (`ORDER_INCLUDE`) y `:43-57` (`aRespuesta`); `src/shared/lib/totalesDeVenta.ts:46-56` (`conTotales`)
**Estado:** ya conocido (AUD-025), abierto desde el 2026-12-08; esta revisión lo amplía
**Problema:**
- `ORDER_INCLUDE` pide `items: { include: { product, lots } }`. En Prisma, un `include` sobre una relación devuelve **todas** las columnas de `SaleOrderItem`, y entre ellas va `unitCost`, el coste medio que se congela al enviar.
- `conTotales` y `aRespuesta` esparcen cada línea con `...item`, y el controlador responde sin mirar el rol.
- El contrato (`itemOrdenVentaSchema`) no declara `unitCost`, así que la interfaz no lo pinta y los tests que validan con zod lo descartan sin avisar.

**Impacto:** USER, WAREHOUSE y SELLER leen el coste de cada producto vendido en la pestaña de red. Se lo dan `GET /sale-orders` y `GET /sale-orders/:id`. SELLER lo recibe además en su `POST /sale-orders/counter`, y WAREHOUSE en `POST /sale-orders/:id/ship`, una ruta que la ficha no nombraba. Con el precio de venta, da el margen por línea, que es justo lo que `AUD-009`, `AUD-023` y `AUD-024` reservan a ADMIN.
**Evidencia:**
- Se leyó el recorrido completo (área 2, P-02-1).
- `grep unitCost src/tests` solo encuentra lecturas directas de Prisma: ninguna aserción sobre una respuesta de ventas.
- El barrido `CLAVES_DE_COSTE` de `coste-solo-admin-operativo.test.ts:43-47,112-189` no cubre ventas (área 8, P-08-1, misma causa).
- No se reprodujo con una petición.

**Solución propuesta:**
- Que `aRespuesta` construya la línea con los campos del contrato en lugar de esparcir la fila, o quitar `unitCost` con el patrón `segunCoste` de compras.
- Añadir ventas al barrido `CLAVES_DE_COSTE`.

**Criterio de aceptación:**
- El test de B por rol cubre lista, detalle, `ship` y mostrador, dentro del barrido: ninguna línea trae `unitCost` para WAREHOUSE, USER ni SELLER, y la respuesta valida contra el contrato.
- Falsificado.
- `pnpm verify` en verde.

Lo demás que propusieron los auditores:
- El Alto del área 8 sobre la red de pruebas de ventas (P-08-1) tiene la misma causa raíz y queda dentro de `AUD-025`.
- El otro Alto del área 8 (P-08-2, el PDF sin aserción de contenido) quedó **rebajado a Medio** tras la verificación: va a §7.

## 4. Orden de ataque recomendado

1. **`AUD-025`** (Tier 1, esfuerzo Bajo). Es la única fuga de coste que queda.
   - En la misma tarea, añadir ventas al barrido `CLAVES_DE_COSTE` (lista, detalle, `ship` y `counter`, con WAREHOUSE, USER y SELLER).
   - Valorar a la vez la hipótesis H-1 de §7, el recorte común. Evitaría que el siguiente módulo con un `include` y `...item` repita la fuga.

## 5. Puntos fuertes

- **Seguro por defecto.**
  - En los servicios del tramo, `verCoste` vale `false` por defecto: una ruta nueva que olvide pedirlo no filtra el coste.
  - El rol sale de la base en cada petición (`requireAuth`), no del JWT.
- **No hay clave en lugar de clave vacía.**
  - Para quien no es ADMIN, las claves de coste no llegan: ni `null` ni cero.
  - Tampoco se calculan en la base el margen, el top por valor ni las ventas de la semana cuando no hacen falta.
  - `?withoutCost=true` da 403, porque dejaba descubrir qué productos no tienen coste.
- **Los importes se recortan a la salida, nunca en el cálculo.**
  - Ningún derivado usa un valor ya recortado: valoración del conteo, margen, valor de inventario, caducidades y coste medio de la recepción.
  - Por eso no aparece ningún `NaN`.
- **El contrato es único y está verificado.**
  - `api.ts` y `api.generated.ts` coinciden después de la cabecera.
  - Los tipos de F son `z.infer` del contrato y `frescura.test.ts` rompe la suite si divergen.
- **La interfaz decide por el dato, no por el rol** (`costPrice !== undefined`). Quita la columna o la tarjeta y cambia el rótulo («Faltante (uds.)») en lugar de pintar un hueco.
- **Las aserciones son reales.**
  - Los tests de coste de B comprueban `res.body` y `JSON.stringify` del cuerpo entero, no el resultado de zod, que descartaría las claves sobrantes igualmente.
  - Usan importes de escenario distintos entre sí (`37.77`, `11.11`…), así que buscarlos no da falsos positivos.
  - Con ADMIN comprueban el valor exacto.
- **Los tests no se relajaron.** Los antiguos que leían el coste como USER pasaron a ADMIN, con un comentario de `AUD-024`.

## 6. Descartados tras verificación

Ninguno descartado. Uno rebajado:

- **P-08-2 · «El PDF de quien no es ADMIN no se comprueba»** (propuesto como Alto, rebajado a Medio).
  - El hueco es real. `reports.test.ts:156-172` se titula «sin importes» pero solo comprueba `length > 1000`, e `informe-periodo.test.ts:438-454` solo comprueba `%PDF-`.
  - Aun así, `renderReportPdf` y `renderPeriodReportPdf` no deciden con el rol. Pintan lo que llega en el mismo objeto ya recortado del JSON: `reports.controller.ts:14,28,48,88` y `reports.pdf.ts:195-198,498`.
  - Ese objeto sí tiene aserciones por rol: `reports.test.ts:133-146` e `informe-periodo.test.ts:401-414`.
  - Por tanto no es una «ruta crítica sin ninguna prueba», sino una prueba débil de algo que está cubierto por otro lado. Pasa a §7.

## 7. Hipótesis por verificar

Son de severidad Medio o Bajo y, en profundidad rápida, no se desarrollan como hallazgos.

| ID | Sospecha | Ubicación | Qué la confirmaría |
|---|---|---|---|
| H-01 | **El recorte de coste está repartido** y no impide olvidarlo. Hay tres `OpcionesDeCoste`, dos `segunCoste` distintos, `conImportes` en informes y `req.userRole === "ADMIN"` escrito en línea en 19 sitios. Es la causa raíz de `AUD-025`. Una función común sobre `CLAVES_DE_COSTE`, o un recorte en la salida, cerraría todo el tipo de fallo. Medio | `product.service.ts:196-207`, `purchase-orders.service.ts:37-51`, `inventory-counts.service.ts:45-54`, `reports.service.ts:357` | Un barrido dinámico de claves de coste sobre todas las rutas GET con los tres roles no ADMIN. Una segunda fuga fuera de ventas la subiría a Alto |
| H-02 | **El PDF de quien no es ADMIN no tiene aserción de contenido** (P-08-2, rebajado, §6). Medio | `src/tests/reports.test.ts:156-172`, `src/tests/informe-periodo.test.ts:438-454` | Reutilizar `jest.spyOn(PDFDocument.prototype, "text")` de `moneda.test.ts:142-186` y comprobar que no hay rótulos ni cifras de importe con WAREHOUSE, USER y SELLER |
| H-03 | **Errores de Prisma sin sanear en el cuerpo de dos respuestas de escritura.** `bulkUpdateStock` e `importBulk` copian `err.message`, y el validador de `bulk-stock` no pone tope a `stock`. Un valor que pase de int4 podría devolver a WAREHOUSE el texto de la consulta. Medio o Bajo | `product.service.ts:639-642,860-862`, `product.validator.ts:150-152` | `PATCH /products/bulk-stock` con `stock: 3000000000` y una cuenta WAREHOUSE, y leer `data[0].error` |
| H-04 | **La rama 401 de `axios.ts` vacía la caché, pero ningún test lo comprueba.** `axios.test.ts:129-141` solo mira la redirección. Medio | `Stockly-F/src/shared/api/axios.ts:98,111` | Un test que llene la caché, provoque un 401 y compruebe que `getAll()` queda vacío |
| H-05 | **Otra pestaña con la cuenta anterior conserva su caché.** No hay `BroadcastChannel` ni otro aviso entre pestañas. Bajo: exige compartir el navegador | `Stockly-F/src/shared/api/axios.ts`, `useLogin.ts:17` | Entrar como ADMIN en una pestaña y como WAREHOUSE en otra, y volver a la primera |
| H-06 | **`useUpdatePassword` solo borra la clave `user`**, al revés de lo que decidió `AUD-022`. Hoy no es explotable. Bajo | `Stockly-F/src/modules/auth/hooks/useUpdatePassword.ts:20` | Lectura: cambiar a `qc.clear()` |
| H-07 | **Despliegue en dos tiempos.** Si B sale antes que F, durante ese intervalo un WAREHOUSE ve `formatearImporte(undefined)`. Bajo | ADR 0006 | Ver si el orden de publicación está escrito; si no, anotarlo |
| H-08 | `?aviso=sinCoste` y `?tab=costs` en una URL abierta por un rol que no es ADMIN dan una pantalla de error o un panel vacío. Bajo | `Stockly-F/src/modules/products/components/ProductsPage.tsx:66`, `StockMovementsPage.tsx:243` | En ejecución, con WAREHOUSE |
| H-09 | Otras rutas sin aserción para quien no es ADMIN en los tests nuevos: `GET /products/labels`, el CSV de movimientos y el 403 de `GET /purchase-orders/export`. Bajo | `src/tests/coste-solo-admin*.test.ts` | Buscar esos casos en `permisos.test.ts`; si no están, añadirlos |
| H-10 | **`shippedRevenue` de la ficha de cliente y los totales de venta llegan a todos los roles.** Según la decisión del 2026-12-08 («el precio de venta, de todos»), es lo previsto. Se anota para que no vuelva a proponerse como fuga | `customers.service.ts:85-107` | Nada: decisión tomada ([CONTEXTO.md §6](../../CONTEXTO.md)) |
| H-11 | La pestaña «Costes» aparece cuando carga el producto, y la lista de pestañas salta. Las tablas de `WarehousesPage` pasan de 3 a 2 columnas: queda por ver el reflujo a 320 px. Bajo | `StockMovementsPage.tsx:64,193`, `WarehousesPage.tsx:126` | En ejecución, con teclado y a 320 px |

## 8. Re-auditoría

| Hallazgo de esta revisión | Clasificación | Nota |
|---|---|---|
| P-02-1 · las ventas devuelven `unitCost` a cualquier rol | **ya conocido (`AUD-025`)** | Sigue abierta. Esta revisión añade a su ficha la ruta `POST /sale-orders/:id/ship` (WAREHOUSE), además de lista, detalle y mostrador, y `totalesDeVenta.ts:46-56` como segundo sitio donde se esparce la línea |
| P-08-1 · ningún test cubre el coste en ventas | **ya conocido (`AUD-025`)** | Su criterio de aceptación ya pide un test por rol en lista, detalle y mostrador. Se le añade `ship` y el barrido `CLAVES_DE_COSTE` |
| P-08-2 · PDF sin aserción de contenido | nuevo, rebajado a Medio | §6 y §7 (H-02) |

**Tareas del tramo cerradas en falso:** ninguna.
- `AUD-021`: `pnpm audit` da 0 avisos.
- `AUD-022`: `qc.clear()` en los cuatro caminos.
- `AUD-023` y `AUD-024`: 45 de 45 rutas correctas.
- **Regresiones:** ninguna.

## 9. Línea base y herramientas

Detalle en `trabajo/linea-base.md`.

| Repositorio | Paso | Resultado |
|---|---|---|
| B | `prisma migrate deploy` (dentro de `verify`) | Aplicó `20261119120000_aud_020_quien_invita` a la base de desarrollo local. Este portátil no la tenía, porque llegó del otro equipo |
| B | `check` (tsc) | pasa |
| B | `test:coverage`, primera pasada | **1615 fallan** de 1963. Es el entorno: a `Stockly_test` le faltaba esa misma migración («column (not available) does not exist»), la trampa que documenta `Stockly-B/CLAUDE.md` |
| B | `test:coverage`, tras aplicar el SQL de la migración a `Stockly_test` | **pasa**: 76/76 suites, 1963 tests pasan, 0 fallan, 0 omitidos (290 s); sentencias 96,99 %, ramas 88,08 %, funciones 97,06 %, líneas 97,63 %. Los tests nuevos del tramo (`coste-solo-admin*.test.ts`) están dentro |
| B | `build`, `smoke` y `auditoria` | pasan; `smoke` da 200 en `/api/v1/health` |
| B | `pnpm audit` (paso `auditoria`) | 0 avisos de cualquier severidad en 159 paquetes de producción; licencias, todas admitidas |
| F | `pnpm verify` completo | **pasa**: `check` y `lint` limpios; 101/101 suites, 1205 tests pasan y 1 se omite (260 s); cobertura de líneas 86,07 %; `build` en 15,5 s |
| F | `pnpm audit` | 0 avisos en 114 paquetes de producción; licencias, todas admitidas |

- **Escrituras fuera del código:**
  - En la base de desarrollo local `stockly`, la migración que aplicó `verify`.
  - En `Stockly_test`, el SQL de esa misma migración con `prisma db execute`, que es el procedimiento documentado en el proyecto.
  - Ningún archivo versionado cambió: `git status` antes y después.
- **E2E:** no se ejecutó, por acuerdo; la CI lo pasó con `82a87aa`.

## 10. Zonas no cubiertas

- **Verificación en ejecución:** no se hizo en ninguna área, por acuerdo. Queda pendiente:
  - el barrido dinámico de claves de coste con los tres roles no ADMIN sobre todas las rutas GET (es lo que cerraría H-01);
  - reproducir `AUD-025` con una petición real;
  - el recorrido con teclado y lector de pantalla de `/purchase-orders`, `/inventory-counts/:id` y `/expiry` con WAREHOUSE;
  - el contraste en tema oscuro.
- **Ventas, clientes, transferencias y notificaciones** están fuera del tramo: solo se leyeron para seguir el rastro del coste.
- **Hipótesis anteriores al diff:** el pre-secuestro de cuenta y la fuerza bruta por cuenta, de la revisión del 2026-12-08, no se repitieron porque el diff no toca `auth`.
- **Áreas fuera del preset:** 1, 3, 4, 6 y 9 a 14.
- **ISO/IEC 25010:2023:**
  - Quedan sin cubrir la eficiencia (área 3), la compatibilidad, la flexibilidad y la mantenibilidad del código (áreas 1 y 9).
  - Se cubren dentro del diff la seguridad, la fiabilidad (7), la adecuación funcional (8) y la capacidad de interacción (5).
