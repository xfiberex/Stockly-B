# Registro de cambios

Formato basado en [Keep a Changelog](https://keepachangelog.com/es-ES/1.1.0/). Cubre **los dos
repositorios**, `Stockly-B` y `Stockly-F`. Entre paréntesis va la tarea del
[ROADMAP](docs/ROADMAP.md); lo que se midió al cerrarla está en el
[histórico](docs/historico/ROADMAP-2026-10-05.md).

> **Todavía no hay ninguna versión publicada.** Los repositorios están sin etiquetar y sus
> `package.json` no coinciden (`1.0.0` y `0.0.0`), así que todo vive en **Sin publicar**, sin
> fechas de versión inventadas. Al cortar la primera habrá que reconciliar esos dos números.

---

## [Sin publicar]

### Añadido

**Venta de mostrador y documento de venta (Tier 6)**

- **Alta de usuarios por invitación** (`T6-10`): un administrador da de alta a una persona desde
  **Usuarios** —nombre, correo y rol— con `POST /users`. A la persona le llega un correo con un
  enlace para elegir su contraseña, válido 7 días; ninguna contraseña viaja por correo. Queda en
  la auditoría como `CREATE` sobre `User`. Necesita el SMTP configurado (503 si no).
- **Ventas de la semana en el panel** (`T6-09`): las ventas enviadas de los últimos siete días,
  por día, y los cinco productos más vendidos. Por fecha de envío, en la zona horaria del negocio
  y sin impuesto. `GET /reports` lo trae en `salesByDay` y `topSold`.
- **Venta de mostrador y rol de vendedor** (`T6-08`): una pantalla nueva, **Mostrador**, para
  vender en un paso —buscar o escanear, decir cuántos y registrar—: la venta queda hecha, con el
  stock descontado, su número y su comprobante. Es `POST /sale-orders/counter`, que pone el
  precio del catálogo y no admite otro. Y un rol nuevo, **Vendedor** (`SELLER`), que lee lo que
  lee un usuario y vende en el mostrador: no crea órdenes pendientes, no cancela ventas y no
  cambia precios. En la auditoría, `SALE_COUNTER`. `GET /settings/business` añade `taxRate`.
  El seed trae `vendedor@stockly.app`. **Requiere migración.**
- **Comprobante de venta en PDF** (`T6-07`): cada venta enviada tiene un comprobante para darle a
  quien compra —`GET /sale-orders/:id/receipt`—, con el logo y los datos del negocio, el número,
  la fecha, el cliente y su documento, quién la registró, las líneas y subtotal, impuesto y
  total. Se descarga desde el detalle de la venta y desde la ficha del cliente, con cualquier
  rol. Es un **comprobante interno**: dice «Documento sin valor fiscal». Una venta cancelada
  después de enviarse lo conserva, marcado «ANULADA»; una pendiente no lo tiene (409). La orden
  declara ahora `shippedAt` en el contrato.
- **Vendedor y documento del cliente en la venta** (`T6-06`): cada venta dice quién la registró
  —el correo de su sesión, que sobrevive a la cuenta— y los clientes tienen un documento (cédula,
  RNC, NIF) que la venta copia a su instantánea. Se ven en el detalle de la venta, en la ficha
  del cliente y en la exportación, y los clientes se buscan también por su documento. El
  vendedor de las ventas anteriores se recupera de la auditoría. **Requiere migración.**
- **Impuesto en la venta** (`T6-05`): en Configuración, la tasa de impuesto sobre las ventas —un
  porcentaje, **0 por defecto**, que deja todo como estaba— y su nombre («ITBIS», «IVA»). Cada
  venta nueva congela la tasa vigente en sus líneas, y la orden trae `subtotal`, `tax` y `total`
  calculados por el servidor; cambiar la tasa después no altera las ventas ya creadas. Los
  precios, los informes, la ficha del cliente y el resumen semanal siguen sin impuesto. La
  exportación añade `taxRate`, `taxLine` y `totalLineWithTax`. **Requiere migración.**
- **Número correlativo de venta** (`T6-04`): cada venta tiene un número consecutivo, `#000123`, en
  lugar del principio de su identificador. Sale en la lista, la ficha del cliente, la nota de los
  movimientos de stock, el aviso de venta sin stock, el resumen semanal y la exportación —columna
  nueva `orderNumber`—, y la pantalla de ventas busca por él (`GET /sale-orders?number=`). Una
  venta rechazada por falta de disponible no gasta número. Las órdenes que ya existían se numeran
  por fecha de creación; las notas y los avisos anteriores conservan el identificador corto.
  **Requiere migración.**
- **Datos del negocio y moneda configurable** (`T6-03`): en Configuración, el nombre, el documento
  fiscal, la dirección, el teléfono, el correo y el logo del negocio, y el símbolo de su moneda,
  que pasa a ir delante de todos los importes: en pantalla, en los PDF de informes, en las
  etiquetas y en el resumen semanal. Sin tocar nada, todo sigue en `$`. Rutas nuevas
  `GET /settings/business` —para cualquier rol—, `PUT` y `DELETE /settings/logo`.

**Funcionalidad de negocio (Tier 5)**

- **Lotes y fechas de caducidad** (`T5-15`): un producto se puede marcar como «lleva lotes» al
  darlo de alta o después. Desde entonces, lo que entra de él —una recepción de compra, un
  movimiento, su stock inicial— pide la **fecha de caducidad** y, si se quiere, el código del
  lote; las ventas sacan **primero lo que caduca antes** (FEFO) y **lo caducado no se puede
  vender ni transferir**, aunque siga contando en el stock hasta que se dé de baja. Una pantalla
  nueva, **Caducidades**, lista lo ya caducado y lo que caduca en un plazo, con su valor a
  coste, y da de baja un lote vencido como un ajuste. La ficha del producto desglosa sus lotes;
  el histórico, el detalle de la venta y el comprobante dicen de qué lote salió cada cosa; y la
  campana avisa de los lotes que entran en el plazo. Los productos que no se marcan siguen
  exactamente como estaban. `GET /products/:id/lots` y `GET /reports/expiring`; `tracksLots` en
  el producto; `expiredStock` junto al disponible; `lots` en cada línea de venta; `lotId`,
  `expiresAt` y `lotCode` en movimientos y recepciones; un ajuste nuevo, `expiryWarningDays`
  (30 días). El seed trae cuatro productos perecederos. **Requiere migración, con la aplicación
  parada** ([operaciones.md §6](docs/operaciones.md)).
- **Varios almacenes** (`T5-14`): el stock de cada producto se reparte entre almacenes —sucursales,
  bodegas—, y cada venta, compra, conteo y movimiento ocurre en uno. Una pantalla nueva,
  **Almacenes**, para darlos de alta, elegir el predeterminado y ver lo que guarda cada uno; y
  otra, **Transferencias**, para pasar mercancía de uno a otro sin que cambie el total. El
  mostrador vende desde el local que se elija, y lo recuerda en ese dispositivo. El mínimo y su
  aviso siguen siendo del producto entero. Quien no dice almacén opera sobre el predeterminado:
  con uno solo, la aplicación y la API se comportan como antes. Rutas nuevas bajo `/warehouses`
  y `/stock-transfers`; `warehouseId` opcional en ventas, compras, conteos, movimientos y
  productos; `stockLevels` en el catálogo y la ficha. **Requiere migración, con la aplicación
  parada** ([operaciones.md §6](docs/operaciones.md)).
- **Avisos dentro de la aplicación** (`T5-12`): una campana con los avisos de cada usuario —stock
  bajo, venta que no se pudo enviar, compra fuera de plazo— y su contador de no leídos. El de
  stock bajo sale aunque el correo esté desactivado. Rutas bajo `/notifications`.
- **Resumen semanal por correo** (`T5-11`): lo vendido la semana anterior y lo que sigue
  pendiente, a cada administrador en su idioma. Lo envía `pnpm resumen:enviar`, programado desde
  fuera; repetirlo no manda nada dos veces.
- **Clientes** (`T5-06`): ficha con historial, alta y edición, y un buscador en el formulario de
  venta. Las ventas se vinculan por el correo, también las que ya existían.
- **Código de barras, escáner y etiquetas** (`T5-08`): campo validado en el producto, lectura con
  la cámara, una foto o una pistola USB, y etiquetas en PDF en hoja A4 o en rollo.
- **Conteo físico de inventario** (`T5-07`): se cuenta a ciegas, se revisan las diferencias y al
  cerrar cada una se convierte en un ajuste. Se compara con el stock del momento de contar.
- **Rol de almacén** (`T5-13`): `WAREHOUSE` recibe compras, envía ventas y mueve stock, sin tocar
  precios, catálogo, usuarios ni configuración. Ruta nueva `POST /sale-orders/:id/ship`.
- **Clasificación ABC** (`T5-10`): columna y filtro en el catálogo, sobre los doce meses naturales
  anteriores (`GET /reports/abc`, `?abcClass=`).
- **Ventas y compras por periodo** (`T5-09`): atajos o rango de fechas, con desglose por mes,
  categoría y producto, CSV y PDF (`GET /reports/period`). En la zona horaria del negocio, un
  ajuste nuevo.
- **Sugerencias de reposición y plazo de entrega del proveedor** (`T5-05`): qué pedir según
  salidas, plazo, mínimo, disponible y pendiente de recibir, y una orden por proveedor.
- **Recepción parcial de órdenes de compra** (`T5-04`): cada entrega registra lo que llega de cada
  línea (`POST /purchase-orders/:id/receipts`). Cancelar retira lo que entró, no lo pedido.
- **Stock comprometido y disponible** (`T5-03`): una venta nueva no puede pedir más de lo
  disponible; la API responde 409.
- **Valor del inventario a coste y margen realizado** (`T5-02`), en dashboard, informe y PDF. Cada
  venta congela su coste al enviarse.
- **Coste medio ponderado** (`T5-01`): cada recepción lo recalcula y deja una fila en el historial
  de costes. Un producto sin coste lo tiene desconocido, no cero. Las compras ya recibidas se
  pueden cancelar desde la interfaz.

**Plataforma**

- **Integración continua** ([ADR 0008](docs/adr/0008-integracion-continua.md)): GitHub Actions
  repite `pnpm verify` en cada push y pull request, y el frontend además el E2E.
- **Banco de pruebas de carga** (`T4-08`), en `load/`: 100 000 productos y 1 100 000 movimientos
  en una base aparte. Mediciones en [docs/rendimiento.md](docs/rendimiento.md).
- **Auditoría de dependencias en `verify`** (`T4-07`): una vulnerabilidad alta o crítica, o una
  licencia no permitida, rompen la compilación. El frontend distribuye su aviso de terceros.
- **Monitorización y alertas** (`T4-06`): `GET /api/v1/metrics` en formato Prometheus, aviso por
  correo ante un pico de 5xx y, en `observabilidad/`, las reglas de alerta con sus pruebas.
- **Copia de seguridad y restauración** (`T4-05`): `pnpm db:backup` con retención y
  `pnpm db:restaurar`, por defecto en una base de ensayo
  ([docs/operaciones.md](docs/operaciones.md)).
- **Interfaz en español e inglés** (`T4-04`), con motor propio
  ([ADR 0007](docs/adr/0007-i18n-propio.md)). Los errores de la API viajan con un código estable.
- **Modo oscuro y selector de tema** (`T4-03`, `T4-11`): claro, oscuro o automático, sin clases
  `dark:`.
- Detección de reuso de refresh tokens (`T2-31`) y validación de imágenes por *magic bytes*
  (`T2-32`).
- Exportación por lotes con tope configurable (`T2-05`) y sonda `/ready` separada de `/health`
  (`T2-25`).
- Registro estructurado con `requestId` (`T2-10`) y especificación OpenAPI completa (`T2-30`).
- Contenedor del frontend tras nginx y superposición de producción del compose (`T2-27`,
  `T2-28`).
- Tests de contrato entre los dos repositorios (`T2-24`).
- Sistema de diseño documentado (`T3-15`), decisiones de arquitectura (`T3-11`) y guía de
  contribución (`T3-10`).
- Alias `git buscar`, que excluye de las búsquedas el tooling de IA versionado (`T3-06`).

### Cambiado

- **Una cuenta que espera aprobación tiene su pantalla, y la invitación dice quién invita**
  (`AUD-020`): el login de una cuenta pendiente ya no deja un aviso sobre el formulario, sino una
  pantalla propia —qué falta, quién lo decide, a quién preguntar y con qué cuenta—, con vuelta al
  formulario sin perder lo escrito. El correo de invitación y la pantalla de elegir la contraseña
  dicen «Ana te ha invitado a Ferretería López» (el nombre de quien invita, no su correo, y el
  negocio de Configuración; sin él, «a su equipo»), y la cuenta con la que se entrará va en su
  línea. `POST /auth/reset-password/check` añade `invitation` solo en una invitación sin usar.
  **Requiere migración** (`users.invitedById`).
- **Pulido de la crítica del 2026-11-07** (`AUD-019`): números de compra correlativos
  (`#000042`); importes y confirmación en Sugerencias; la ficha del escáner lleva a registrar un
  movimiento o a escanear otro, con esas dos acciones fijas al pie; los filtros de Productos,
  Caducidades y Ventas viven en la URL y los de Ventas se pliegan en el móvil; las listas vacías
  por un filtro lo dicen y dejan quitarlo; «Nuevo conteo» marca lo que ya está en otro conteo
  abierto; un conteo es a ciegas también en sus cifras y en la lista de conteos; las
  transferencias se escanean y dicen «Tras la transferencia»; Caducidades filtra «Solo lo ya
  caducado»; la zona horaria se busca por ciudad o desfase; el texto secundario llega a 4,5:1
  sobre las cabeceras de tabla; y las tablas de líneas de las órdenes caben en el móvil.
  `GET /reports/expiring` acepta `expired=true` y su resumen añade `expiringCount`.
  **Requiere migración** (`purchase_orders.number`).
- **El panel hace una petición de datos, dos para ADMIN** (`AUD-010`): «Necesita atención» sale de
  `GET /reports/attention` en vez de cinco listados. Medido bajo carga: no empeora
  ([rendimiento.md §17](docs/rendimiento.md)).
- **Las pantallas de acceso dicen qué pasa y qué hacer** (`AUD-014`): el motivo de un rechazo se
  queda en la tarjeta hasta el siguiente intento (antes, un aviso de 3 s en una esquina), y lo que
  tiene salida dice cuál —reenviar la confirmación, recuperar la contraseña—. Una cuenta que
  espera a que la aprueben lo ve como un aviso informativo, con a quién preguntar, y no como un
  error. El registro anuncia los dos pasos antes de enviar, termina en «Revisa tu correo» con la
  dirección a la vista y deja corregirla. Un enlace caducado se detecta al abrirlo, con una sola
  salida —o dos, si la cuenta ya está lista y basta con iniciar sesión—, y la invitación habla de
  elegir la contraseña, no de restablecerla. El correo escrito pasa de una pantalla a otra.
  `POST /auth/reset-password` responde `pendingApproval`.
- **Lo que faltaba para usar la aplicación sin ratón ni vista** (`AUD-018`): las filas de Compras y
  Ventas se despliegan con el teclado desde el número de la orden y dicen si están abiertas; las
  pestañas del historial de un producto se recorren con las flechas y el lector sabe cuál está
  elegida; el nombre del cliente y los demás enlaces en verde pasan al acento fuerte, que se lee
  en los dos temas; los botones de icono de Catálogo, Proveedores y los formularios de compra y
  venta, y Activar/Desactivar en Usuarios, dicen sobre qué fila actúan; el buscador de Productos
  tiene nombre, y Escape cierra el menú móvil devolviendo el foco a su botón. El desplegable de
  Transferencias deja de tapar su contenido con un rótulo fijo.
- **La bitácora dice sobre quién se actuó, y la campana empieza por lo urgente** (`AUD-017`):
  cada fila de la auditoría nombra el producto, la persona o la venta afectada —enlazada si sigue
  existiendo— y sus detalles se leen traducidos, no como JSON. Se filtra por usuario y por días, el
  filtro queda en la dirección de la página y lo filtrado se exporta en CSV. En la campana, lo que
  bloquea a alguien sale primero; un lote ya caducado se dice distinto y con sus almacenes, y el
  aviso de una venta o una compra abre esa orden. Usuarios y la bitácora distinguen un fallo de
  carga de una lista vacía, con «Reintentar». `GET /audit-logs` añade `entityLabel`,
  `entityExists` y los filtros `userId`, `from` y `to`; nuevas `GET /audit-logs/actors` y
  `GET /audit-logs/export`; `GET /purchase-orders` acepta `id`.
- **Cada rol ve su menú** (`AUD-016`): el vendedor, el mostrador, sus ventas, sus clientes y los
  productos; el almacén empieza por el inventario. Todos los roles eligen tema e idioma desde su
  Perfil —y el idioma, también antes de entrar, bajo la tarjeta de acceso—, y el rol se ve en el
  menú de usuario y en el Perfil. Etiquetas ya no ofrece crear,
  editar ni eliminar a quien la API se lo rechaza.
- **Reportes: cifras que cuadran y gráficos que se leen** (`AUD-015`): el margen potencial
  enseña de qué resta sale —la venta y el coste de los productos que tienen coste— y el valor a
  coste dice que solo cuenta esos; el aviso de los que no tienen coste lleva a la lista. Los tres
  gráficos tienen sus cifras en una tabla para el lector de pantalla y ya no son una parada sin
  nombre; la tarta por categoría pasa a barras ordenadas; el gráfico de movimientos enseña siempre
  los seis meses, también los que no tuvieron ninguno. El informe por periodo guarda el periodo
  en la URL y, si sale vacío, ofrece el mes anterior o el año y no deja exportar ceros.
  `GET /reports` añade `totals.costedSaleValue` (solo ADMIN) y `movementMonths`.
- **El móvil de quien trabaja de pie** (`AUD-013`): a 390 px, Productos enseña el stock de cada
  fila sin desplazar (la tabla se queda con nombre, stock y acciones, y los filtros se pliegan
  tras «Filtros (n)»); la recepción de una compra, el campo de cada línea; un conteo, su primer
  campo, con «Guardar» en una barra fija abajo; y el mostrador, el total y «Registrar venta», en
  una barra fija hasta las tabletas y en dos columnas a partir de ahí. Toda tabla que sigue a lo
  ancho lo dice: el borde hacia el que continúa se desvanece.
- **El panel principal empieza por lo que hay que hacer hoy, y cada rol ve el suyo** (`AUD-008`):
  arriba, «Necesita atención» con stock bajo o agotado, lotes caducados o por caducar —y cuántos
  de cada—, conteos abiertos, compras por recibir y ventas por enviar. Cada cifra lleva a su lista
  ya filtrada, con el mismo número, y el color dice cuánto urge: rojo lo caducado o agotado, ámbar
  lo que va a estarlo, neutro el trabajo normal del día. La reposición sugerida va aparte y dice
  de dónde sale. El almacén ve caducidades y conteos y nada de dinero, con «Escanear» fijo abajo
  en el móvil; quien consulta, compras y ventas sin los importes del negocio. **El vendedor ya no
  tiene panel**: entra directamente en el mostrador, con sus ventas de hoy debajo. Si algo no se
  puede cargar lo dice en lenguaje normal y deja reintentar desde la propia fila —antes se quedaba
  cargando para siempre—, y dice a qué hora son los datos. `GET /reports/expiring` trae
  `summary.expiredCount`.
- **Las pantallas de datos cargan con esqueleto** (`AUD-007`): mientras llegan los datos, las
  tablas, listas y paneles enseñan su forma en gris en vez de un círculo girando, y la pantalla ya
  no salta cuando aparecen. La carga de Ventas en el móvil, la que más saltaba, queda quieta. Los
  botones y lo pequeño siguen con spinner. Y los dos anuncian «Cargando…» al lector de pantalla,
  que antes no oía nada.
- **Restablecer la contraseña verifica la cuenta** (`T6-10`): quien usa el enlace de «olvidé mi
  contraseña» ha demostrado que el buzón es suyo, así que una cuenta que no había confirmado su
  correo queda confirmada al poner la contraseña nueva.
- **Documentación reorganizada y compactada** (2026-10-05). El ROADMAP pasa a ser el índice del
  trabajo pendiente; las fichas completas y la auditoría se archivan en `docs/historico/`.
- **Licencia: GNU AGPL v3**, en lugar de la MIT ([ADR 0009](docs/adr/0009-licencia-agpl.md)). El
  perfil enlaza el código desde «Acerca de Stockly». Lo publicado antes del 2026-09-30 sigue
  siendo MIT.
- La consulta periódica de avisos tiene su propio cupo de peticiones (`T5-12`).
- El gráfico de movimientos por mes usa meses naturales completos, en la zona del negocio
  (`T5-09`).
- Una orden de compra con mercancía recibida ya no vuelve a pendiente ni se elimina a medias
  (`T5-04`).
- **El seed describe el esquema entero y su histórico cuadra**: un único libro mayor que cierra en
  el stock del catálogo, con datos reproducibles. `pnpm check` comprueba también `prisma/seed.ts`.
- **La imagen de producción del backend baja de 1.81 GB a 426 MB** (`T4-14`). Las migraciones
  salen del `CMD` a un servicio `migrate`.
- **La pila del compose pasa a PostgreSQL 17** (`T4-13`), y `pnpm db:restaurar` comprueba la
  versión del volcado antes de borrar nada.
- **Los correos salen en el idioma de quien los recibe** (`T4-12`). Columna `users.idioma` y
  `PATCH /auth/me/idioma`.
- **La navegación en pantallas anchas pasa a una barra lateral** (`T4-10`): todos los destinos a
  un clic. La cabecera deja de ser `<nav>`.
- **La especificación OpenAPI se deriva** del contrato y de los validadores (`T4-02`).
- **Los tipos de las respuestas se declaran una sola vez**, en el contrato, y el frontend compila
  contra una copia (`T4-01`, [ADR 0006](docs/adr/0006-contrato-copiado-entre-repositorios.md)).
- `users.role` y los campos de texto de `audit_logs` pasan a enums de PostgreSQL (`T3-02`).
- Escala tipográfica, radios y elevación reducidos a tokens con nombre (`T2-41`, `T3-14`).
- Las exportaciones CSV de los dos repositorios producen las mismas columnas (`T3-05`).
- El resumen del dashboard se calcula en la base (`T2-02`).

- **`stockAfter` de un movimiento es el total del producto**, y `warehouseStockAfter`, lo que
  quedó en su almacén (`T5-14`). Con un solo almacén coinciden.
- **`PUT /products/:id` trata `stock` como el total** (`T5-14`): lo que cambia es la diferencia,
  que entra o sale de un almacén. `ADJUSTMENT` y el ajuste masivo fijan **el almacén**, no el total.
- **El disponible de un producto descuenta lo caducado** (`T5-15`): es `stock − caducado −
  comprometido`. Sin lotes no cambia nada.
- **Una salida puede dejar más de un movimiento** (`T5-15`): uno por lote tocado. Una línea de
  venta que sale de dos lotes son dos movimientos `OUT`.
- **`POST /products/:id/movements` admite `quantity: 0` en un `ADJUSTMENT`** (`T5-15`): es como se
  da de baja un lote. En `IN` y `OUT` sigue siendo mayor que cero.
- **La navegación añade «Caducidades»** al grupo «Inventario» (`T5-15`).
- La exportación del histórico de un producto añade al final `lotCode` y `lotExpiresAt` (`T5-15`).
- **La navegación agrupa «Conteos físicos», «Transferencias» y «Almacenes»** bajo «Inventario»
  (`T5-14`).
- Las exportaciones de ventas, de compras y del histórico de un producto añaden al final la
  columna del almacén (`T5-14`).

### Eliminado

- `morgan` y `@types/morgan` (2026-10-05): nadie los importaba desde que `pino` los sustituyó en
  `T2-10`. Con ellos, tipos y funciones sin ninguna referencia en los dos repositorios.
- `NavDropdown`, sin usuarios tras la barra lateral (`T4-10`).

### Corregido

- **Ninguna acción irreversible ocurre ya con un solo toque** (`AUD-012`): borrar en el catálogo,
  cancelar o eliminar una compra o una venta pendiente, marcar una venta como enviada, cambiar un
  rol, aprobar una cuenta, desactivar a alguien o un almacén y cambiar el almacén predeterminado
  piden confirmación y dicen la consecuencia (qué stock sale y de dónde, de qué rol a cuál, qué les
  pasa a los productos). En Usuarios, el rol se elige en el desplegable y se aplica al confirmar:
  las flechas del teclado ya no lo cambian. Un almacén con existencias no ofrece «Desactivar», y
  dice por qué. Desactivar un producto ya no borra su imagen, así que restaurarlo lo devuelve entero.
- **Lo escrito ya no se pierde sin que la persona lo decida** (`AUD-011`): las cifras de un
  conteo sobreviven a pasar a «Revisar», a escanear, a paginar y a recargar, y «Guardar» envía
  todas las pendientes, no solo las de la página que se ve; la venta del mostrador sobrevive a
  recargar y a irse a otra pantalla; Configuración y Sugerencias de reposición preguntan antes de
  salir con cambios sin guardar; paginar en Sugerencias ya no borra lo editado, y los modales de
  Categorías y Marcas solo se cierran cuando el guardado sale bien. «Guardar cambios», en
  Configuración, va en una barra pegada abajo con el recuento y «Descartar».
- **Dos envíos o dos cancelaciones a la vez de la misma venta movían el stock dos veces**
  (`AUD-005`): las dos peticiones leían su estado antes de bloquear nada. Ahora la orden se
  bloquea primero y la segunda recibe el error del estado que dejó la primera. Además, una venta
  enviada ya no se puede devolver a pendiente (409), y una orden de venta admite 100 líneas como
  mucho.
- `pnpm verify` del backend estaba en rojo desde el 2026-10-24: un test de la moneda contaba los
  importes del margen con una venta de fecha fija, que se salió de la ventana de 30 días. Ahora
  crea una venta de ayer, relativa al reloj (`AUD-006`).
- `pnpm carga:sembrar` fallaba a medias desde `T6-04`: sembraba las ventas sin su número, que es
  obligatorio. Ahora las numera por fecha y deja el contador en la última (`T6-09`).
- Subir una imagen de más de 2 MB, de un tipo no admitido o en un campo equivocado respondía 500,
  en el logo y en la foto de un producto. Ahora responde 413, 422 o 400, con un código que la
  interfaz traduce (`T6-03`).
- Un importe negativo salía `$-1,234.50` en los PDF y `-$1,234.50` en pantalla: había un
  formateador por repositorio. Ahora es uno solo, en el contrato (`T6-03`).
- Los formularios de venta y de compra solo dejaban elegir los cien productos activos más
  recientes; uno más antiguo había que escribirlo a mano, y así la orden no movía stock. El
  producto de cada línea se busca ahora en el servidor mientras se escribe, o se escanea (`T6-02`).
- La pantalla de ventas solo enseñaba las diez órdenes más recientes, sin forma de llegar a las
  demás. Ahora pagina, cuenta todas y filtra por estado y por fecha de creación
  (`GET /sale-orders?from=&to=`, en días de la zona horaria del negocio) (`T6-01`).
- Los correos se salían de la pantalla en el móvil, y los interruptores de Configuración no
  tenían nombre para un lector de pantalla (`T5-11`).
- La barra de selección del catálogo ensanchaba la página en el móvil (`T5-06`).
- Un SKU repetido daba un error del servidor en lugar de decir que ya era de otro producto, y los
  botones de la ficha salían partidos (`T5-08`).
- Los botones de exportar órdenes salían a roles que no podían usarlos (`T5-13`).
- Las descargas fallaban con la API en otro origen y, con la sesión caducada, guardaban el error.
- Dos recepciones simultáneas de la misma compra podían sumar el stock dos veces (`T5-04`).
- La lista de productos no se refrescaba tras operar con órdenes (`T5-03`).
- «Nuevo proveedor» se abría con los datos del último creado (`T5-05`).
- **El histórico de un producto ya no se devuelve entero** (`T4-15`): pagina y filtra en la base,
  y su exportación va por lotes. De 3.17 s a 57 ms con 100 000 movimientos.
- **El dashboard baja de 1.91 s a 337 ms en el p(95)** (`T4-16`), reescribiendo dos consultas y
  sin tocar `work_mem`.
- **Accesibilidad de las pantallas principales a 100 en Lighthouse** (`T4-09`): desplegables sin
  nombre accesible, pantallas sin `<main>` y enlaces distinguidos solo por el color.
- Repaso de la interfaz en móvil: tablas que no se desplazaban, modales, filtros, campos de fecha y
  el menú de navegación, que dejaba desplazar la página por detrás.
- Ocho claves muertas fuera del catálogo de idiomas, con una guardia para que no vuelvan.
- La licencia declarada no era la del proyecto (`T4-07`).
- El anillo de foco dibujaba un halo blanco en tema oscuro (`T4-11`).
- La documentación de `/settings`, `/reports` y `/products/export` no describía lo que devolvían
  (`T4-02`).
- Importes declarados `number` que llegan como cadena, y una acción de auditoría sin color
  (`T4-01`).
- Un filtro de enum inesperado en la URL daba 500 en vez de 400 (`T3-02`).
- El botón flotante del catálogo dejaba la paginación sin poder pulsarse (`T3-09`).
- Un cuerpo por encima del límite respondía 500 en vez de 413 (`T2-33`), y los CSV perdían los
  acentos al abrirse en Excel (`T2-34`).
- Cinco listados reventaban con un `page` no numérico (`T1-16`).
- El guardado de configuración no guardaba (`T1-05`, `T1-06`) y las etiquetas de producto se
  descartaban en silencio (`T1-03`).
- Cancelar una venta enviada o una compra recibida no revertía el stock (`T0-03`, `T0-04`).

- **El foco saltaba al primer campo de un diálogo** cada vez que la pantalla de debajo se
  repintaba (`T5-14`). No se veía porque casi nunca pasaba con el diálogo abierto; con la lista de
  almacenes llegando un instante después de abrir un formulario, pasaba siempre.
- **Cambiar el almacén predeterminado dos veces a la vez podía dejar dos** (`T5-14`). No llegó a
  publicarse: lo encontró su propio test.
- La auditoría no dejaba filtrar por «Venta de mostrador» ni por «Cliente», aunque las pintaba
  (`T6-08`, `T5-06`).

### Seguridad

- **`effect` subido a ≥3.22.1** (GHSA-7589-6fvf-x4pw, ReDoS): lo fija a 3.20.0 exacta
  `@prisma/config`, del CLI de Prisma, así que va por `overrides` en `pnpm-workspace.yaml` hasta
  que Prisma traiga la corregida. El aviso salió el 2026-11-19 y tenía `pnpm verify` en rojo.
- **El seed se niega fuera de una base local, y el primer administrador tiene su comando**
  (`AUD-003`): el despliegue documentado mandaba ejecutar `pnpm db:seed`, que vacía la base y deja
  administradores con la contraseña del README. Ahora el seed sale con error, sin tocar nada, con
  `NODE_ENV=production` o con una base que no esté en esta máquina (`--forzar` lo salta). El primer
  ADMIN de una base real se crea con `pnpm admin:crear` —o `node dist/cli/admin-crear.js` en el
  contenedor—, que no vacía nada y solo funciona mientras no haya ningún ADMIN activo.
- **Los límites de peticiones cuentan por cliente detrás de nginx** (`AUD-002`): el backend solo
  veía a nginx, así que todos compartían un contador y 10 logins fallidos de cualquiera dejaban
  sin acceso al comercio entero durante 15 minutos. Nueva variable `TRUST_PROXY`, que el compose
  pone a `1`; solo admite un número, y `true` no arranca. El 3000 del backend queda publicado solo
  en `127.0.0.1`, y la superposición de producción lo cierra.
- **El registro público ya no da acceso** (`AUD-001`): cualquiera que confirmara un correo propio
  quedaba como `USER` y leía la agenda de clientes —con su documento de identidad—, todas las
  ventas y los costes. Ahora la cuenta nace **pendiente**: no puede iniciar sesión, los
  administradores reciben un aviso en la campana cuando confirma su correo, y la aprueban desde
  **Usuarios** eligiéndole un rol. Entonces le llega un correo. Rechazar es desactivarla. En
  pantalla, el rol `USER` pasa a llamarse **Consulta**, que es lo que hace: leer. Y cambiar un rol
  queda por fin en la auditoría (`USER_ROLE_CHANGE`).
- **Dependencias al día ante avisos publicados** (2026-09-28 y 2026-09-30): `axios` 1.20,
  `nodemailer` 10, `multer` 2.4 y `overrides` para cuatro transitivas. pnpm pasa a 12.4.1. El
  patrón, en [docs/dependencias.md §2](docs/dependencias.md). El 2026-10-06, `proxy-addr` 2.0.8
  en el backend y `source-map-js` 1.2.2 en el frontend, las dos transitivas y con `pnpm update`.
  El 2026-11-01 (`AUD-004`): `body-parser` 2.4 —un cuerpo comprimido con bytes de más podía
  tumbar el proceso—, `express` 5.3, `zod` 4.6, `multer` 2.5, `nodemailer` 10.3 y
  `express-rate-limit` 8.7 en el backend; `zod` 4.6, `vite` 8.3 y `follow-redirects` 1.16.2 en el
  frontend. Sin avisos de producción en ninguno de los dos. El 2026-12-08 (`AUD-021`):
  `cross-spawn` 7.1.2 en el backend (transitiva de `prisma`) y `react-router` 7.18.7 en el
  frontend, los dos dentro de su rango; ninguno se alcanzaba en producción, pero tenían `verify` en
  rojo.
- **El coste, solo para el administrador** (`AUD-023`, `AUD-024`). Los roles Almacén, Consulta y
  Vendedor ya no ven el coste de ningún producto: ni en la ficha ni en su historial de costes, ni
  en el precio de las compras, el valor a coste de los almacenes, la valoración de un conteo o la
  de las caducidades. Siguen viendo productos, cantidades, estados y precios de venta, que es lo
  que usan para recibir, contar y vender. Desde `AUD-025`, tampoco viaja el coste de cada línea de
  venta: iba en la respuesta de las órdenes de venta aunque ninguna pantalla lo enseñara.
- Al cerrar sesión, quien entraba después en la misma pestaña veía en **Reportes** los importes
  del administrador anterior (valor a coste, márgenes) aunque su rol no los tuviera (`AUD-022`).
  Ahora cerrar o iniciar sesión vacía todo lo que la aplicación guardaba de la sesión anterior.
- Una cuenta desactivada conservaba el acceso hasta 15 minutos (`T1-11`, `T1-12`).
- `logout` quedaba expuesto a CSRF (`T1-19`) y el correo salía sin cifrar (`T1-20`).
- Restablecer la contraseña no revocaba las sesiones (`T0-07`).
- El contenedor se ejecutaba como root (`T1-21`) y el primer usuario registrado se convertía en
  administrador (`T1-22`).
- Las respuestas de error filtraban rutas del sistema de archivos (`T3-13`).
- `robots.txt` y `noindex`: la aplicación declara que no debe indexarse (`T3-12`).

---

## Hitos

No son versiones: son los días en que se cerraron bloques de tareas.

| Fecha | Hito |
|---|---|
| 2026-05-24 | Primer commit |
| 2026-08-04 | Auditoría inicial. **Tier 0 cerrado**: los bloqueadores |
| 2026-08-09 | **Tiers 1 y 2 cerrados**: funciones rotas, rendimiento, accesibilidad, sistema de diseño |
| 2026-08-10 | **Tier 3 cerrado**: pulido, documentación y decisiones de arquitectura |
| 2026-08-12 | **Tier 4 cerrado**: contrato, i18n, modo oscuro, operaciones, carga y dependencias |
| 2026-09-13 | Se abre el **Tier 5**, funcionalidad de negocio |
| 2026-09-28 | Los repositorios pasan a ser públicos, con CI |
| 2026-09-30 | Licencia AGPL v3 |
| 2026-10-01 | Tier 5 en 13 de 15: quedan las dos tareas condicionadas |
| 2026-10-10 | Varios almacenes (`T5-14`), con el caso de uso de varias sucursales. Queda `T5-15` |
| 2026-10-10 | Lotes y caducidad (`T5-15`). **Tier 5 cerrado**: no queda ninguna tarea abierta |
| 2026-12-08 | Revisión de los cambios de `AUD-010` a `AUD-020`: *apto*; abre `AUD-021`, la puerta `auditoria` en rojo por dependencias ([informe](docs/auditoria/2026-12-08-pr/INFORME.md)) |
| 2026-12-15 | Revisión de los cambios de `AUD-021` a `AUD-024`: *con reservas*. Sin tareas nuevas; amplía `AUD-025`, cerrada ese mismo día ([informe](docs/auditoria/2026-12-15-pr/INFORME.md)) |
