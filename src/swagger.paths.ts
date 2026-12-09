/**
 * T2-30 — el resto del spec de OpenAPI.
 *
 * Vive en su propio archivo porque son nueve módulos y `swagger.ts` ya tenía 280 líneas;
 * juntarlo todo lo dejaba imposible de leer. `swagger.ts` lo mezcla dentro de `paths`.
 *
 * Los cuatro catálogos —categorías, marcas, etiquetas y proveedores— son **el mismo CRUD**
 * con otro nombre, así que se generan con una función en vez de copiarse cuatro veces:
 * copiado a mano, la quinta se olvida de un código de respuesta y nadie lo nota.
 */

import { rolAsignableSchema, rolSchema } from "@/contratos/api";

type Operacion = Record<string, unknown>;
type Ruta = Record<string, Operacion>;

const JSON_OK = (esquema: unknown, descripcion: string) => ({
    description: descripcion,
    content: {
        "application/json": {
            schema: {
                type: "object",
                properties: { success: { type: "boolean" }, message: { type: "string" }, data: esquema },
            },
        },
    },
});

const ERROR = (descripcion: string) => ({
    description: descripcion,
    content: { "application/json": { schema: { $ref: "#/components/schemas/Error" } } },
});

const PARAM_ID = { name: "id", in: "path", required: true, schema: { type: "string", format: "uuid" } };

/** T5-14 — el filtro por almacén de los listados. Uno que no existe es 404, no una lista vacía. */
const PARAM_ALMACEN = { name: "warehouseId", in: "query", schema: { type: "string", format: "uuid" }, description: "Solo lo de ese almacén (T5-14)" };

/** Los parámetros de paginación que acepta `parsePagination` en todos los listados. */
const PARAMS_PAGINA = [
    { name: "page", in: "query", schema: { type: "integer", minimum: 1, default: 1 } },
    { name: "limit", in: "query", schema: { type: "integer", minimum: 1, maximum: 100, default: 10 } },
];

/** AUD-017 — filtros de la auditoría: quién, y un rango de días del negocio (los dos incluidos). */
const PARAMS_AUDITORIA = [
    { name: "userId", in: "query", schema: { type: "string", format: "uuid" } },
    { name: "from", in: "query", schema: { type: "string", format: "date" }, description: "AAAA-MM-DD, en la zona horaria del negocio" },
    { name: "to", in: "query", schema: { type: "string", format: "date" }, description: "AAAA-MM-DD, incluido" },
];

/**
 * Sobre paginado real de la API: la lista va en `data.data`, junto a `data.meta`.
 * El `meta` se referencia (T4-02): lo genera `swagger.esquemas.ts` desde el contrato,
 * en vez de repetir aquí sus cuatro campos.
 */
const LISTA_PAGINADA = (ref: string) => ({
    type: "object",
    properties: {
        data: { type: "array", items: { $ref: ref } },
        meta: { $ref: "#/components/schemas/PaginationMeta" },
    },
});

/**
 * CRUD de un catálogo simple. Los cuatro comparten forma: listado sin paginar, alta,
 * lectura, edición y borrado, con escritura restringida a ADMIN.
 */
function crudDeCatalogo(base: string, etiqueta: string, ref: string, escritura: unknown): Record<string, Ruta> {
    const cuerpo = { required: true, content: { "application/json": { schema: escritura } } };
    return {
        [`/${base}`]: {
            get: {
                tags: [etiqueta], summary: `Listar ${etiqueta.toLowerCase()}`,
                responses: { "200": JSON_OK({ type: "array", items: { $ref: ref } }, "Listado completo"), "401": ERROR("No autenticado") },
            },
            post: {
                tags: [etiqueta], summary: `Crear (ADMIN)`, requestBody: cuerpo,
                responses: {
                    "201": JSON_OK({ $ref: ref }, "Creado"),
                    "401": ERROR("No autenticado"), "403": ERROR("Requiere rol ADMIN"),
                    "409": ERROR("Ya existe uno con ese nombre"), "422": ERROR("Datos inválidos"),
                },
            },
        },
        [`/${base}/{id}`]: {
            get: {
                tags: [etiqueta], summary: "Obtener por id", parameters: [PARAM_ID],
                responses: { "200": JSON_OK({ $ref: ref }, "Encontrado"), "404": ERROR("No encontrado") },
            },
            put: {
                tags: [etiqueta], summary: "Actualizar (ADMIN)", parameters: [PARAM_ID], requestBody: cuerpo,
                responses: {
                    "200": JSON_OK({ $ref: ref }, "Actualizado"), "403": ERROR("Requiere rol ADMIN"),
                    "404": ERROR("No encontrado"), "409": ERROR("Nombre duplicado"), "422": ERROR("Datos inválidos"),
                },
            },
            delete: {
                tags: [etiqueta], summary: "Eliminar (ADMIN)", parameters: [PARAM_ID],
                responses: { "200": JSON_OK(undefined, "Eliminado"), "403": ERROR("Requiere rol ADMIN"), "404": ERROR("No encontrado") },
            },
        },
    };
}

const NOMBRE_Y_DESCRIPCION = {
    type: "object",
    required: ["name"],
    properties: { name: { type: "string", example: "Electrónica" }, description: { type: "string" } },
};

/** Rutas de exportación: las tres aceptan `?format=csv` y responden JSON si no. */
const exportacion = (etiqueta: string, nombre: string): Ruta => ({
    get: {
        tags: [etiqueta], summary: `Exportar ${nombre}`,
        parameters: [{ name: "format", in: "query", schema: { type: "string", enum: ["json", "csv"], default: "json" } }],
        responses: {
            "200": {
                description: "Exportación completa. Se transmite por partes (T2-05); el CSV lleva marca de orden de bytes (T2-34).",
                content: { "application/json": {}, "text/csv": { schema: { type: "string" } } },
            },
            "401": ERROR("No autenticado"),
            "413": ERROR("La exportación supera el máximo de filas"),
        },
    },
});

// T4-02 — aquí vivían `ITEM_DE_ORDEN` y `esquemasAdicionales`: ~70 líneas de objetos
// literales que repetían de memoria la forma de las respuestas. Los genera ahora
// `swagger.esquemas.ts` desde el contrato, y se referencian por `$ref` como el resto.
// Lo que queda en este archivo son las **rutas**, que no se derivan de nada: qué
// endpoints hay, con qué resumen, qué rol piden y qué códigos devuelven.

/**
 * El `POST` de `/products/{id}/movements`, que se inserta **dentro** del objeto que
 * `swagger.ts` ya tiene para esa ruta con su `get`. Ver la nota más abajo.
 */
export const postDeMovimientoManual = {
    post: {
        tags: ["Stock Movements"], summary: "Registrar un movimiento manual (ADMIN o WAREHOUSE)", parameters: [PARAM_ID],
        requestBody: {
            required: true,
            content: { "application/json": { schema: {
                type: "object", required: ["type", "quantity"],
                properties: {
                    type: { type: "string", enum: ["IN", "OUT", "ADJUSTMENT"], description: "`ADJUSTMENT` deja **el almacén** en `quantity`, no el total del producto (T5-14); con `lotId`, deja en `quantity` lo que hay **de ese lote** (T5-15)" },
                    quantity: { type: "integer", example: 5, description: "Mayor que 0 en `IN` y `OUT`. En `ADJUSTMENT` puede ser 0: así se da de baja un lote caducado" },
                    reason: { type: "string" },
                    warehouseId: { type: "string", format: "uuid", description: "T5-14 — el almacén de la operación; sin él, el predeterminado" },
                    lotId: { type: "string", format: "uuid", description: "T5-15 — un lote del producto. En `IN` suma a ese lote; en `OUT` saca solo de él; en `ADJUSTMENT` fija lo que queda de él. Sin él, `OUT` y un ajuste a la baja siguen el orden de caducidad —vencido incluido—, y lo que un ajuste encuentra de más queda sin lote" },
                    expiresAt: { type: "string", format: "date", description: "T5-15 — solo `IN`: la caducidad de lo que entra. **Obligatoria si el producto lleva lotes** y no se da `lotId`" },
                    lotCode: { type: "string", description: "T5-15 — solo `IN`: el código del lote. Sin él, sale de la fecha (`L-AAAAMMDD`)" },
                },
            } } },
        },
        responses: {
            "201": JSON_OK({ $ref: "#/components/schemas/Product" }, "Movimiento registrado"),
            "400": ERROR("Stock insuficiente en ese almacén; entrada sin caducidad en un producto con lotes (`LOT_EXPIRY_REQUIRED`), con caducidad ya pasada (`LOT_ALREADY_EXPIRED`) o con lote en un producto que no los lleva (`PRODUCT_WITHOUT_LOTS`)"),
            "403": ERROR("Requiere rol ADMIN"), "404": ERROR("Producto, almacén o lote no encontrados"),
            "409": ERROR("El almacén está desactivado, o ese código de lote ya existe con otra caducidad (`LOT_EXPIRY_MISMATCH`)"),
        },
    },
};

export const rutasAdicionales: Record<string, Ruta> = {
    // ── Salud ────────────────────────────────────────────────────────────────
    "/health": {
        get: {
            tags: ["Salud"], security: [],
            summary: "Vivacidad: responde 200 mientras el proceso viva, **aunque la base esté caída**",
            responses: { "200": JSON_OK(undefined, "El proceso responde") },
        },
    },
    "/ready": {
        get: {
            tags: ["Salud"], security: [],
            summary: "Disponibilidad: comprueba la base de datos (T2-25)",
            responses: {
                "200": JSON_OK(undefined, "Lista para recibir tráfico"),
                "503": ERROR("La base de datos no está disponible"),
            },
        },
    },

    // ── Auth que faltaba ─────────────────────────────────────────────────────
    "/auth/refresh": {
        post: {
            tags: ["Auth"], security: [],
            summary: "Rota el refresh token y renueva la sesión",
            description: "Reutilizar un token ya rotado cierra **todas** las sesiones del usuario y queda registrado en la auditoría (T2-31).",
            responses: { "200": JSON_OK({ $ref: "#/components/schemas/User" }, "Sesión renovada"), "401": ERROR("Sesión expirada o token reutilizado") },
        },
    },
    "/auth/resend-verification": {
        post: {
            tags: ["Auth"], security: [],
            summary: "Reenvía el correo de verificación",
            requestBody: { required: true, content: { "application/json": { schema: { type: "object", required: ["email"], properties: { email: { type: "string", format: "email" } } } } } },
            description: "Responde siempre lo mismo, exista o no la cuenta y esté o no confirmada (AUD-014): no revela qué correos están registrados.",
            responses: { "200": JSON_OK(undefined, "Si la cuenta existe y falta confirmarla, se envió un enlace nuevo") },
        },
    },
    "/auth/reset-password/check": {
        post: {
            tags: ["Auth"], security: [],
            summary: "Comprueba un enlace de restablecer o de invitación sin consumirlo (AUD-014)",
            description: "La pantalla lo pregunta al abrirse, para decir que el enlace caducó antes de que se escriba la contraseña. El token va en el cuerpo para que no quede en los registros de acceso.",
            requestBody: { required: true, content: { "application/json": { schema: { type: "object", required: ["token"], properties: { token: { type: "string" } } } } } },
            responses: {
                "200": JSON_OK(
                    {
                        type: "object",
                        properties: {
                            email: { type: "string", format: "email" },
                            invitation: {
                                type: "object",
                                description: "AUD-020 — solo en una invitación sin usar: quién invita (nombre) y el negocio, `null` si Configuración no lo tiene",
                                properties: { inviterName: { type: "string" }, businessName: { type: "string", nullable: true } },
                            },
                        },
                    },
                    "El enlace sirve; `email` es el de la cuenta",
                ),
                "400": ERROR("Enlace inválido o caducado (`INVALID_OR_EXPIRED_TOKEN`)"),
            },
        },
    },

    // ── Catálogos ────────────────────────────────────────────────────────────
    ...crudDeCatalogo("categories", "Categories", "#/components/schemas/Category", NOMBRE_Y_DESCRIPCION),
    ...crudDeCatalogo("brands", "Brands", "#/components/schemas/Brand", NOMBRE_Y_DESCRIPCION),
    ...crudDeCatalogo("tags", "Tags", "#/components/schemas/Tag", {
        type: "object", required: ["name"],
        properties: { name: { type: "string", example: "Oferta" }, color: { type: "string", example: "#ef4444" } },
    }),
    ...crudDeCatalogo("suppliers", "Suppliers", "#/components/schemas/Supplier", {
        type: "object", required: ["name"],
        properties: {
            name: { type: "string", example: "Distribuidora Norte" },
            email: { type: "string", format: "email" }, phone: { type: "string" }, notes: { type: "string" },
            leadTimeDays: { type: "integer", minimum: 0, maximum: 365, nullable: true, description: "Días de entrega (T5-05). Vacío: se usa el plazo por defecto de Configuración" },
        },
    }),

    // ── Productos: lo que faltaba ────────────────────────────────────────────
    "/products/bulk-stock": {
        patch: {
            tags: ["Products"], summary: "Ajuste masivo de stock (ADMIN o WAREHOUSE)",
            description: "T5-14 — cada `stock` es lo que tiene que quedar **en el almacén** de la petición (o en el predeterminado), no el total del producto.",
            requestBody: {
                required: true,
                content: { "application/json": { schema: {
                    type: "object", required: ["items"],
                    properties: {
                        reason: { type: "string", example: "Recuento de inventario" },
                        warehouseId: { type: "string", format: "uuid", description: "T5-14 — el almacén de la operación; sin él, el predeterminado" },
                        items: { type: "array", items: { type: "object", properties: { productId: { type: "string", format: "uuid" }, stock: { type: "integer" } } } },
                    },
                } } },
            },
            responses: {
                // Devuelve 200 con el detalle por producto: un fallo suelto no tumba el lote.
                "200": JSON_OK({ type: "array", items: { type: "object", properties: { productId: { type: "string" }, success: { type: "boolean" }, error: { type: "string" } } } }, "Resultado por producto"),
                "403": ERROR("Requiere rol ADMIN"), "422": ERROR("Datos inválidos"),
            },
        },
    },
    // OJO: `/products/{id}/movements` **no** va aquí, aunque le tocaría. Esa ruta ya está
    // documentada en `swagger.ts` con su `get`, y repetir la clave la sobrescribiría
    // entera —el spread sustituye, no fusiona—, dejando el `get` sin documentar **en
    // silencio**. Su `post` se exporta arriba y se inserta dentro del objeto existente.
    "/products/{id}/movements/export": exportacion("Stock Movements", "los movimientos de un producto"),
    "/products/{id}/lots": {
        get: {
            tags: ["Products"], summary: "Lotes con existencias de un producto, en el orden en que salen (T5-15)",
            description: "Del que caduca antes al que caduca después (FEFO), con lo que hay de cada uno en cada almacén. Los agotados no vienen. `withoutLot` es lo que hay sin lote, que sale antes que cualquiera. `daysLeft` cuenta en la zona del negocio: 0 es «caduca hoy» y todavía se vende; negativo, caducado.",
            parameters: [PARAM_ID],
            responses: { "200": JSON_OK({ $ref: "#/components/schemas/ProductLots" }, "Lotes"), "404": ERROR("Producto no encontrado") },
        },
    },
    "/products/{id}/price-history": {
        get: {
            tags: ["Products"], summary: "Historial de cambios de precio", parameters: [PARAM_ID],
            responses: {
                "200": JSON_OK({ type: "array", items: { $ref: "#/components/schemas/PriceHistory" } }, "Historial"),
                "404": ERROR("Producto no encontrado"),
            },
        },
    },

    "/products/{id}/cost-history": {
        get: {
            tags: ["Products"], summary: "Historial de cambios de coste medio (T5-01)",
            description: "Del más reciente al más antiguo. Cada recepción de compra que cambia el coste medio deja una fila, igual que cada edición manual. **Solo ADMIN** (AUD-023): el coste no lo ven los demás roles.",
            parameters: [PARAM_ID, ...PARAMS_PAGINA],
            responses: {
                "200": JSON_OK({ $ref: "#/components/schemas/CostHistoryPage" }, "Página del historial"),
                "403": ERROR("Requiere rol ADMIN"),
                "404": ERROR("Producto no encontrado"),
            },
        },
    },

    // ── Órdenes de compra ────────────────────────────────────────────────────
    "/purchase-orders": {
        get: {
            tags: ["Purchase Orders"], summary: "Listar órdenes de compra",
            parameters: [...PARAMS_PAGINA, { name: "status", in: "query", schema: { type: "string", enum: ["PENDING", "PARTIALLY_RECEIVED", "RECEIVED", "CANCELLED"] } }, PARAM_ALMACEN, { name: "id", in: "query", schema: { type: "string", format: "uuid" }, description: "AUD-017 — solo esa orden" }],
            responses: { "200": JSON_OK(LISTA_PAGINADA("#/components/schemas/PurchaseOrder"), "Listado paginado"), "401": ERROR("No autenticado") },
        },
        post: {
            tags: ["Purchase Orders"], summary: "Crear orden de compra",
            requestBody: { required: true, content: { "application/json": { schema: {
                type: "object", required: ["items"],
                properties: {
                    supplierId: { type: "string", format: "uuid" }, notes: { type: "string" },
                    warehouseId: { type: "string", format: "uuid", description: "T5-14 — a qué almacén entra lo recibido; sin él, al predeterminado. No se cambia después" },
                    items: { type: "array", minItems: 1, items: { type: "object", properties: { productId: { type: "string", format: "uuid" }, productName: { type: "string" }, quantity: { type: "integer" }, unitPrice: { type: "number" } } } },
                },
            } } } },
            responses: { "201": JSON_OK({ $ref: "#/components/schemas/PurchaseOrder" }, "Creada"), "422": ERROR("Datos inválidos") },
        },
    },
    "/purchase-orders/export": exportacion("Purchase Orders", "las órdenes de compra"),
    "/purchase-orders/suggestions": {
        get: {
            tags: ["Purchase Orders"], summary: "Sugerencias de reposición (T5-05)",
            description: "Productos activos a los que la fórmula pide reponer: `⌈velocidad diaria × plazo + mínimo − disponible − pendiente de recibir⌉`, solo si sale positiva. La velocidad son las salidas `OUT` de los últimos 30 días; el plazo, el del proveedor o, sin él, el ajuste `defaultLeadTimeDays`. Agrupadas por proveedor, con los productos **sin proveedor al final**: se listan, pero no se pueden generar.",
            parameters: [...PARAMS_PAGINA],
            responses: { "200": JSON_OK({ $ref: "#/components/schemas/ReorderSuggestions" }, "Página de sugerencias"), "401": ERROR("No autenticado") },
        },
        post: {
            tags: ["Purchase Orders"], summary: "Generar órdenes desde las sugerencias (ADMIN, T5-05)",
            description: "Crea **una orden `PENDING` por proveedor** con las líneas revisadas. Cantidad y precio son los enviados, no los sugeridos. El proveedor sale de cada producto. Todas o ninguna.",
            requestBody: { required: true, content: { "application/json": { schema: { $ref: "#/components/schemas/ReorderSuggestionsRequest" } } } },
            responses: {
                "201": JSON_OK({ type: "array", items: { $ref: "#/components/schemas/PurchaseOrder" } }, "Órdenes creadas"),
                "400": ERROR("Un producto sin proveedor (`PRODUCT_WITHOUT_SUPPLIER`)"), "403": ERROR("Requiere rol ADMIN"),
                "404": ERROR("Producto inexistente o inactivo"), "422": ERROR("Datos inválidos"),
            },
        },
    },
    "/purchase-orders/{id}/receipts": {
        post: {
            tags: ["Purchase Orders"], summary: "Registrar una recepción, parcial o completa (T5-04; ADMIN o WAREHOUSE)",
            description: "Suma a cada línea indicada la cantidad recibida, con su stock, su movimiento `IN` y el coste medio calculado sobre lo recibido. La orden queda `RECEIVED` si todas sus líneas se completan y `PARTIALLY_RECEIVED` si no. Las líneas que no se envían no reciben nada. T5-15 — la línea de un producto **que lleva lotes** necesita `expiresAt`: lo recibido entra en ese lote. Dos lotes de la misma línea son dos recepciones.",
            parameters: [PARAM_ID],
            requestBody: { required: true, content: { "application/json": { schema: {
                type: "object", required: ["items"],
                properties: {
                    items: { type: "array", minItems: 1, items: { type: "object", required: ["itemId", "quantity"], properties: { itemId: { type: "string", format: "uuid" }, quantity: { type: "integer", minimum: 1 }, expiresAt: { type: "string", format: "date", description: "T5-15 — la caducidad de lo que entra; obligatoria si el producto lleva lotes" }, lotCode: { type: "string", description: "T5-15 — el código del lote; sin él, sale de la fecha" } } } },
                },
            } } } },
            responses: {
                "201": JSON_OK({ $ref: "#/components/schemas/PurchaseOrder" }, "Recepción registrada"),
                "400": ERROR("Más de lo pendiente (`RECEIPT_EXCEEDS_PENDING`), orden recibida o cancelada (`ORDER_NOT_RECEIVABLE`), o un producto con lotes sin caducidad (`LOT_EXPIRY_REQUIRED`) o con una ya pasada (`LOT_ALREADY_EXPIRED`)"),
                "404": ERROR("La orden o la línea no existen"), "409": ERROR("Ese código de lote ya existe con otra caducidad (`LOT_EXPIRY_MISMATCH`)"), "422": ERROR("Datos inválidos"),
            },
        },
    },
    "/purchase-orders/{id}": {
        get: {
            tags: ["Purchase Orders"], summary: "Obtener una orden", parameters: [PARAM_ID],
            responses: { "200": JSON_OK({ $ref: "#/components/schemas/PurchaseOrder" }, "Encontrada"), "404": ERROR("No encontrada") },
        },
        patch: {
            tags: ["Purchase Orders"], summary: "Actualizar o cambiar de estado",
            description: "Pasar a `RECEIVED` **suma lo que falte** de cada línea ligada a un producto; cancelar una recibida, entera o a medias, retira lo que entró (`receivedQuantity`) y falla con 400 si esas unidades ya se consumieron (T0-04). `PARTIALLY_RECEIVED` no se escribe: se llega a él con `POST /purchase-orders/{id}/receipts`. Una orden con mercancía recibida no vuelve a `PENDING`. T5-15 — al pasar a `RECEIVED`, cada línea de un producto que lleva lotes necesita su entrada en `lots`; al cancelar, lo recibido en un lote se retira **de ese lote**.",
            parameters: [PARAM_ID],
            requestBody: { required: true, content: { "application/json": { schema: { type: "object", properties: { status: { type: "string", enum: ["PENDING", "RECEIVED", "CANCELLED"] }, supplierId: { type: "string", format: "uuid" }, notes: { type: "string" }, lots: { type: "array", description: "T5-15 — con `status: RECEIVED`: el lote de lo que falta por entrar de cada línea que lo lleve", items: { type: "object", required: ["itemId"], properties: { itemId: { type: "string", format: "uuid" }, expiresAt: { type: "string", format: "date" }, lotCode: { type: "string" } } } } } } } } },
            responses: {
                "200": JSON_OK({ $ref: "#/components/schemas/PurchaseOrder" }, "Actualizada"),
                "400": ERROR("Transición inválida, vuelta a pendiente de una orden con mercancía o stock ya consumido"), "404": ERROR("No encontrada"),
            },
        },
        delete: {
            tags: ["Purchase Orders"], summary: "Eliminar (no permitido si ya se recibió algo)", parameters: [PARAM_ID],
            responses: { "200": JSON_OK(undefined, "Eliminada"), "400": ERROR("No se puede eliminar una orden recibida"), "404": ERROR("No encontrada") },
        },
    },

    // ── Clientes (T5-06) ─────────────────────────────────────────────────────
    "/customers": {
        get: {
            tags: ["Customers"], summary: "Listar clientes, por nombre",
            parameters: [
                ...PARAMS_PAGINA,
                { name: "search", in: "query", schema: { type: "string" }, description: "Busca en nombre, correo, teléfono y documento" },
            ],
            responses: { "200": JSON_OK(LISTA_PAGINADA("#/components/schemas/CustomerListItem"), "Listado paginado"), "401": ERROR("No autenticado") },
        },
        post: {
            tags: ["Customers"], summary: "Crear cliente (ADMIN)",
            description: "El correo se guarda en minúsculas y sin espacios alrededor: es la clave con la que las ventas se vinculan solas a su cliente.",
            requestBody: { required: true, content: { "application/json": { schema: { $ref: "#/components/schemas/CustomerWrite" } } } },
            responses: {
                "201": JSON_OK({ $ref: "#/components/schemas/Customer" }, "Creado"),
                "403": ERROR("Requiere rol ADMIN"), "409": ERROR("Ya hay un cliente con ese correo (`CUSTOMER_EMAIL_EXISTS`)"),
                "422": ERROR("Datos inválidos"),
            },
        },
    },
    "/customers/{id}": {
        get: {
            tags: ["Customers"], summary: "Ficha del cliente, con sus cifras",
            description: "`summary.shippedRevenue` suma **solo las órdenes enviadas**. Las órdenes, paginadas, en `GET /sale-orders?customerId=`.",
            parameters: [PARAM_ID],
            responses: { "200": JSON_OK({ $ref: "#/components/schemas/CustomerDetail" }, "Encontrado"), "404": ERROR("No encontrado") },
        },
        put: {
            tags: ["Customers"], summary: "Actualizar cliente (ADMIN)",
            description: "Un campo ausente no se toca y uno vacío se borra. **No reescribe las órdenes pasadas**: cada una conserva a quién se vendió.",
            parameters: [PARAM_ID],
            requestBody: { required: true, content: { "application/json": { schema: { $ref: "#/components/schemas/CustomerWrite" } } } },
            responses: {
                "200": JSON_OK({ $ref: "#/components/schemas/Customer" }, "Actualizado"), "403": ERROR("Requiere rol ADMIN"),
                "404": ERROR("No encontrado"), "409": ERROR("Ya hay un cliente con ese correo"), "422": ERROR("Datos inválidos"),
            },
        },
        delete: {
            tags: ["Customers"], summary: "Eliminar cliente (ADMIN)",
            description: "Sus órdenes se quedan, sin cliente y con los datos de a quién se vendió.",
            parameters: [PARAM_ID],
            responses: { "200": JSON_OK(undefined, "Eliminado"), "403": ERROR("Requiere rol ADMIN"), "404": ERROR("No encontrado") },
        },
    },

    // ── Órdenes de venta ─────────────────────────────────────────────────────
    "/sale-orders": {
        get: {
            tags: ["Sale Orders"], summary: "Listar órdenes de venta",
            parameters: [
                ...PARAMS_PAGINA,
                { name: "status", in: "query", schema: { type: "string", enum: ["PENDING", "SHIPPED", "CANCELLED"] } },
                { name: "customerId", in: "query", schema: { type: "string", format: "uuid" }, description: "Solo las de un cliente (T5-06)" },
                { name: "number", in: "query", schema: { type: "string", pattern: "^[0-9]+$" }, description: "La venta con ese número correlativo, exacto: `123` y `000123` son la misma (T6-04)" },
                { name: "from", in: "query", schema: { type: "string", format: "date" }, description: "Creadas desde este día, incluido. Un día **del negocio**: empieza en la zona horaria de Configuración, no en UTC (T6-01)" },
                { name: "to", in: "query", schema: { type: "string", format: "date" }, description: "Creadas hasta este día, incluido, en la misma zona (T6-01)" },
                PARAM_ALMACEN,
            ],
            responses: {
                "200": JSON_OK(LISTA_PAGINADA("#/components/schemas/SaleOrder"), "Listado paginado"),
                "400": ERROR("INVALID_FILTER_VALUE: un estado que no existe, una fecha que no existe, un rango al revés o un `number` que no son solo dígitos"),
                "401": ERROR("No autenticado"),
            },
        },
        post: {
            tags: ["Sale Orders"], summary: "Crear orden de venta",
            description: "T6-06 — `createdByEmail` lo pone el servidor con la sesión de quien crea la venta; no se envía ni se edita. T6-05 — `subtotal`, `tax` y `total` los calcula el servidor con la tasa de Configuración vigente, que queda congelada en cada línea (`taxRate`); los que vengan en el cuerpo se descartan, y `unitPrice` es siempre sin impuesto. T6-04 — la respuesta trae `number`, el correlativo de la venta: lo asigna el servidor dentro de la transacción que la crea, y una venta rechazada no lo gasta. T5-06 — con `customerId` se vincula a ese cliente, y los datos de cliente que falten se copian de él. Sin `customerId`, se vincula **por el correo**: al cliente que lo tenga o a uno nuevo. Sin correo, a ninguno.",
            requestBody: { required: true, content: { "application/json": { schema: {
                type: "object", required: ["items"],
                properties: {
                    customerId: { type: "string", format: "uuid" },
                    customerName: { type: "string" }, customerEmail: { type: "string", format: "email" },
                    customerPhone: { type: "string" }, customerDocument: { type: "string", maxLength: 40, description: "Cédula, RNC, NIF (T6-06). Sin él se copia el del cliente vinculado" }, notes: { type: "string" },
                    warehouseId: { type: "string", format: "uuid", description: "T5-14 — de qué almacén sale; sin él, del predeterminado. Lo disponible es **lo de ese almacén**. No se cambia después" },
                    items: { type: "array", minItems: 1, items: { type: "object", properties: { productId: { type: "string", format: "uuid" }, productName: { type: "string" }, quantity: { type: "integer" }, unitPrice: { type: "number" } } } },
                },
            } } } },
            responses: {
                "201": JSON_OK({ $ref: "#/components/schemas/SaleOrder" }, "Creada"),
                "404": ERROR("Un productId o el customerId no existe"),
                // T5-03 — la venta pide más de lo disponible (stock menos ventas pendientes).
                "409": ERROR("INSUFFICIENT_AVAILABLE_STOCK: la cantidad supera lo disponible de un producto"),
                "422": ERROR("Datos inválidos"),
            },
        },
    },
    "/sale-orders/counter": {
        post: {
            tags: ["Sale Orders"], summary: "Venta de mostrador: crear y enviar en un paso (ADMIN o SELLER)",
            description: "T6-08 — crea la orden y la deja **enviada** en una sola transacción: comprueba lo disponible, descuenta el stock, congela el coste y escribe un movimiento `OUT` por línea. Cada línea es un producto del catálogo y una cantidad: **el precio y el nombre los pone el producto**, y un `unitPrice` enviado se descarta. Si algo falla no queda ni la orden ni su número. Devuelve la orden con sus importes, lista para pedir su comprobante.",
            requestBody: { required: true, content: { "application/json": { schema: {
                type: "object", required: ["items"],
                properties: {
                    customerId: { type: "string", format: "uuid" },
                    customerName: { type: "string" }, customerEmail: { type: "string", format: "email" },
                    customerPhone: { type: "string" }, customerDocument: { type: "string", maxLength: 40 },
                    warehouseId: { type: "string", format: "uuid", description: "T5-14 — el local del mostrador; sin él, el predeterminado" },
                    items: { type: "array", minItems: 1, maxItems: 100, items: { type: "object", required: ["productId", "quantity"], properties: { productId: { type: "string", format: "uuid" }, quantity: { type: "integer", minimum: 1 } } } },
                },
            } } } },
            responses: {
                "201": JSON_OK({ $ref: "#/components/schemas/SaleOrder" }, "Vendida y enviada"),
                "403": ERROR("Requiere rol ADMIN o SELLER"),
                "404": ERROR("Un productId o el customerId no existe"),
                "409": ERROR("INSUFFICIENT_AVAILABLE_STOCK: la cantidad supera lo disponible · INACTIVE_PRODUCT_SALE: el producto está descatalogado"),
                "422": ERROR("Datos inválidos"),
            },
        },
    },
    "/sale-orders/export": exportacion("Sale Orders", "las órdenes de venta"),
    "/sale-orders/{id}": {
        get: {
            tags: ["Sale Orders"], summary: "Obtener una orden", parameters: [PARAM_ID],
            responses: { "200": JSON_OK({ $ref: "#/components/schemas/SaleOrder" }, "Encontrada"), "404": ERROR("No encontrada") },
        },
        patch: {
            tags: ["Sale Orders"], summary: "Actualizar o cambiar de estado",
            description: "Pasar a `SHIPPED` **descuenta stock**; cancelar una ya enviada lo repone (T0-03). La interfaz pide confirmación antes de esa reposición (T2-42). Transiciones (AUD-005): `PENDING → SHIPPED | CANCELLED` y `SHIPPED → CANCELLED`; una cancelada no se modifica. La orden se bloquea mientras se aplica, así que dos peticiones a la vez no envían ni cancelan dos veces: la segunda recibe el error del estado que dejó la primera.",
            parameters: [PARAM_ID],
            requestBody: { required: true, content: { "application/json": { schema: { type: "object", properties: { status: { type: "string", enum: ["PENDING", "SHIPPED", "CANCELLED"] }, customerId: { type: "string", format: "uuid", nullable: true, description: "T5-06 — `null` desvincula; no cambia los datos de cliente de la orden" }, customerName: { type: "string" }, notes: { type: "string" } } } } } },
            responses: {
                "200": JSON_OK({ $ref: "#/components/schemas/SaleOrder" }, "Actualizada"),
                "400": ERROR("Stock insuficiente, orden ya enviada (`ORDER_ALREADY_SHIPPED`) u orden cancelada (`CANNOT_MODIFY_CANCELLED_ORDER`)"), "404": ERROR("No encontrada"),
                "409": ERROR("Transición no admitida desde el estado actual (`INVALID_STATUS_TRANSITION`), como `SHIPPED → PENDING`"),
            },
        },
        delete: {
            tags: ["Sale Orders"], summary: "Eliminar (no permitido si ya se envió)", parameters: [PARAM_ID],
            responses: { "200": JSON_OK(undefined, "Eliminada"), "400": ERROR("No se puede eliminar una orden enviada"), "404": ERROR("No encontrada") },
        },
    },

    "/sale-orders/{id}/receipt": {
        get: {
            tags: ["Sale Orders"], summary: "Comprobante de la venta, en PDF",
            description: "T6-07 — el comprobante de una venta **enviada**: datos y logo del negocio, número, fecha en la zona del negocio, cliente con su documento, quién la registró, las líneas y subtotal, impuesto y total. Es un **comprobante interno**: lleva la leyenda «Documento sin valor fiscal». Una orden cancelada después de enviarse lo conserva, marcado como «ANULADA». Sale en español y en A4. Si el logo no se puede traer, sale sin él.",
            parameters: [PARAM_ID],
            responses: {
                "200": { description: "El PDF", content: { "application/pdf": { schema: { type: "string", format: "binary" } } } },
                "401": ERROR("No autenticado"), "404": ERROR("No encontrada"),
                "409": ERROR("SALE_ORDER_NOT_SHIPPED: la orden no se ha enviado y todavía no tiene comprobante"),
            },
        },
    },
    "/sale-orders/{id}/ship": {
        post: {
            tags: ["Sale Orders"], summary: "Enviar la orden (ADMIN o WAREHOUSE)",
            description: "T5-13 — lo mismo que `PATCH` con `status: SHIPPED` —**descuenta stock** y fija `shippedAt`—, sin nada más de la orden que se pueda tocar. Es la ruta del rol de almacén: el `PATCH`, que también edita y cancela, es solo de ADMIN.",
            parameters: [PARAM_ID],
            responses: {
                "200": JSON_OK({ $ref: "#/components/schemas/SaleOrder" }, "Enviada"),
                "400": ERROR("Ya enviada, cancelada o sin stock suficiente"), "403": ERROR("Requiere rol ADMIN o WAREHOUSE"), "404": ERROR("No encontrada"),
            },
        },
    },

    // ── Conteos físicos (T5-07) ──────────────────────────────────────────────
    "/inventory-counts": {
        get: {
            tags: ["Inventory Counts"], summary: "Listar sesiones de conteo, con sus cifras",
            parameters: [...PARAMS_PAGINA, { name: "status", in: "query", schema: { type: "string", enum: ["OPEN", "CLOSED", "CANCELLED"] } }, PARAM_ALMACEN],
            responses: { "200": JSON_OK(LISTA_PAGINADA("#/components/schemas/InventoryCount"), "Listado paginado"), "404": ERROR("Almacén no encontrado") },
        },
        post: {
            tags: ["Inventory Counts"], summary: "Abrir un conteo (ADMIN o WAREHOUSE)",
            description: "Crea una línea sin contar por cada producto **activo** del filtro (`categoryId`, o todo el catálogo). Se cuenta **un almacén** (`warehouseId`; sin él, el predeterminado): el esperado de cada línea es lo que hay en él. Un producto no puede estar en dos conteos abiertos del mismo almacén.",
            requestBody: { required: true, content: { "application/json": { schema: { $ref: "#/components/schemas/InventoryCountCreate" } } } },
            responses: {
                "201": JSON_OK({ $ref: "#/components/schemas/InventoryCount" }, "Abierto"),
                "400": ERROR("Ningún producto activo con ese filtro"), "404": ERROR("Categoría o almacén no encontrados"),
                "409": ERROR("Algún producto ya está en otro conteo abierto de ese almacén, o el almacén está desactivado"),
            },
        },
    },
    "/inventory-counts/{id}": {
        get: {
            tags: ["Inventory Counts"], summary: "Una sesión y sus cifras", parameters: [PARAM_ID],
            responses: { "200": JSON_OK({ $ref: "#/components/schemas/InventoryCount" }, "Encontrada"), "404": ERROR("No encontrada") },
        },
    },
    "/inventory-counts/{id}/lines": {
        get: {
            tags: ["Inventory Counts"], summary: "Líneas de una sesión, paginadas",
            description: "`expectedQuantity` y `difference` solo existen en las líneas ya contadas: la pantalla de captura no las enseña (conteo a ciegas).",
            parameters: [
                PARAM_ID, ...PARAMS_PAGINA,
                { name: "filter", in: "query", schema: { type: "string", enum: ["pending", "counted", "difference"] } },
                { name: "search", in: "query", schema: { type: "string" }, description: "Nombre o SKU, o el código de barras exacto (T5-08)" },
                { name: "productId", in: "query", schema: { type: "string", format: "uuid" }, description: "La línea de un producto: la del que se acaba de escanear (T5-08)" },
            ],
            responses: { "200": JSON_OK(LISTA_PAGINADA("#/components/schemas/InventoryCountLine"), "Listado paginado"), "404": ERROR("No encontrada") },
        },
        patch: {
            tags: ["Inventory Counts"], summary: "Anotar lo contado (ADMIN o WAREHOUSE)",
            description: "Guarda la cantidad contada y, **en ese momento**, el stock que esperaba el sistema: es contra lo que se comparará al cerrar. Volver a contar sobrescribe los dos.",
            parameters: [PARAM_ID],
            requestBody: { required: true, content: { "application/json": { schema: { $ref: "#/components/schemas/InventoryCountLinesRequest" } } } },
            responses: {
                "200": JSON_OK({ type: "array", items: { $ref: "#/components/schemas/InventoryCountLine" } }, "Anotadas"),
                "400": ERROR("Sesión cerrada, o un producto que no está en ella"), "404": ERROR("No encontrada"),
            },
        },
    },
    "/inventory-counts/{id}/close": {
        post: {
            tags: ["Inventory Counts"], summary: "Cerrar: aplicar las diferencias (ADMIN o WAREHOUSE)",
            description: "Cada línea contada con diferencia genera un movimiento `ADJUSTMENT` de `contado − esperado` sobre el stock actual **del almacén del conteo**, todos en una transacción. Las no contadas no se tocan. Si algún ajuste dejara un producto en negativo, no se cierra nada.",
            parameters: [PARAM_ID],
            responses: {
                "200": JSON_OK({ $ref: "#/components/schemas/InventoryCount" }, "Cerrada"),
                "400": ERROR("Ya cerrada o cancelada"), "404": ERROR("No encontrada"),
                "409": ERROR("Algún ajuste dejaría un producto en negativo"),
            },
        },
    },
    "/inventory-counts/{id}/cancel": {
        post: {
            tags: ["Inventory Counts"], summary: "Cancelar sin mover nada (ADMIN o WAREHOUSE)", parameters: [PARAM_ID],
            responses: {
                "200": JSON_OK({ $ref: "#/components/schemas/InventoryCount" }, "Cancelada"),
                "400": ERROR("Ya cerrada o cancelada"), "404": ERROR("No encontrada"),
            },
        },
    },

    // ── Almacenes (T5-14) ────────────────────────────────────────────────────
    "/warehouses": {
        get: {
            tags: ["Warehouses"], summary: "Todos los almacenes",
            description: "Sin paginar: son los locales de un negocio, y de esta lista sale el selector de cada formulario. El predeterminado va primero. No trae cifras: para eso, `GET /warehouses/summary`.",
            responses: { "200": JSON_OK({ type: "array", items: { $ref: "#/components/schemas/Warehouse" } }, "Listado") },
        },
        post: {
            tags: ["Warehouses"], summary: "Dar de alta un almacén (ADMIN)",
            description: "Nace activo, vacío y sin ser el predeterminado.",
            requestBody: { required: true, content: { "application/json": { schema: { $ref: "#/components/schemas/WarehouseCreate" } } } },
            responses: { "201": JSON_OK({ $ref: "#/components/schemas/Warehouse" }, "Creado"), "409": ERROR("Ya existe uno con ese nombre") },
        },
    },
    "/warehouses/summary": {
        get: {
            tags: ["Warehouses"], summary: "Todos los almacenes, con lo que guarda cada uno",
            description: "Productos con existencias, unidades y valor a coste de cada almacén, sobre los productos activos. `costValue` suma solo los productos con coste; las unidades de los que no lo tienen van en `unitsWithoutCost`. Recorre todos los niveles del catálogo: no es la lista para un selector.",
            responses: { "200": JSON_OK({ type: "array", items: { $ref: "#/components/schemas/WarehouseWithFigures" } }, "Listado") },
        },
    },
    "/warehouses/{id}": {
        put: {
            tags: ["Warehouses"], summary: "Cambiar el nombre o la dirección (ADMIN)", parameters: [PARAM_ID],
            requestBody: { required: true, content: { "application/json": { schema: { $ref: "#/components/schemas/WarehouseUpdate" } } } },
            responses: {
                "200": JSON_OK({ $ref: "#/components/schemas/Warehouse" }, "Actualizado"),
                "404": ERROR("No encontrado"), "409": ERROR("Ya existe uno con ese nombre"),
            },
        },
    },
    "/warehouses/{id}/default": {
        patch: {
            tags: ["Warehouses"], summary: "Hacerlo el predeterminado (ADMIN)",
            description: "El predeterminado es el que usa una operación que no dice almacén. Siempre hay uno y solo uno: marcar este se lo quita al que lo era.",
            parameters: [PARAM_ID],
            responses: {
                "200": JSON_OK({ $ref: "#/components/schemas/Warehouse" }, "Es el predeterminado"),
                "404": ERROR("No encontrado"), "409": ERROR("Está desactivado"),
            },
        },
    },
    "/warehouses/{id}/activate": {
        patch: {
            tags: ["Warehouses"], summary: "Reactivar un almacén (ADMIN)", parameters: [PARAM_ID],
            responses: { "200": JSON_OK({ $ref: "#/components/schemas/Warehouse" }, "Activo"), "404": ERROR("No encontrado") },
        },
    },
    "/warehouses/{id}/deactivate": {
        patch: {
            tags: ["Warehouses"], summary: "Desactivar un almacén (ADMIN)",
            description: "Deja de admitir operaciones nuevas; su historia se conserva. No se puede si es el predeterminado, si le quedan existencias o si tiene ventas pendientes, compras por recibir o conteos abiertos.",
            parameters: [PARAM_ID],
            responses: {
                "200": JSON_OK({ $ref: "#/components/schemas/Warehouse" }, "Desactivado"),
                "404": ERROR("No encontrado"),
                "409": ERROR("Es el predeterminado, guarda existencias o tiene operaciones sin terminar"),
            },
        },
    },

    // ── Transferencias (T5-14) ───────────────────────────────────────────────
    "/stock-transfers": {
        get: {
            tags: ["Stock Transfers"], summary: "Listar transferencias, de la más reciente a la más antigua",
            parameters: [...PARAMS_PAGINA, { ...PARAM_ALMACEN, description: "Las que salen de ese almacén o entran en él" }],
            responses: { "200": JSON_OK(LISTA_PAGINADA("#/components/schemas/StockTransfer"), "Listado paginado"), "404": ERROR("Almacén no encontrado") },
        },
        post: {
            tags: ["Stock Transfers"], summary: "Mover mercancía de un almacén a otro (ADMIN o WAREHOUSE)",
            description: "Una salida y una entrada **en la misma transacción**, sin estado «en tránsito»: deja dos movimientos `TRANSFER` por producto, enlazados por `transferId`, y el total del producto no cambia. Todo o nada. Se puede transferir lo **disponible** en el origen: lo que hay menos lo comprometido en sus ventas pendientes.",
            requestBody: { required: true, content: { "application/json": { schema: { $ref: "#/components/schemas/StockTransferCreate" } } } },
            responses: {
                "201": JSON_OK({ $ref: "#/components/schemas/StockTransferDetail" }, "Registrada"),
                "400": ERROR("El origen y el destino son el mismo almacén"),
                "404": ERROR("Almacén o producto no encontrados"),
                "409": ERROR("No hay suficiente disponible en el origen, o un almacén está desactivado"),
            },
        },
    },
    "/stock-transfers/{id}": {
        get: {
            tags: ["Stock Transfers"], summary: "Una transferencia con sus líneas", parameters: [PARAM_ID],
            responses: { "200": JSON_OK({ $ref: "#/components/schemas/StockTransferDetail" }, "Encontrada"), "404": ERROR("No encontrada") },
        },
    },

    // ── Reportes ─────────────────────────────────────────────────────────────
    "/reports": {
        get: {
            tags: ["Reports"], summary: "Resumen de inventario para el dashboard",
            description: "Abierta a todos los roles, pero **los importes solo le llegan a ADMIN** (AUD-009): para los demás no vienen ni el valor del inventario, ni el margen, ni el valor por categoría, ni el top por valor, ni las ventas de la semana. El PDF sigue la misma regla.",
            parameters: [{ name: "format", in: "query", schema: { type: "string", enum: ["json", "pdf"], default: "json" } }],
            responses: {
                // T4-02 — cuatro de las seis listas se documentaban como `items: {}`, o sea
                // «un array de algo»: quien leyera esto no sabía qué campos trae una
                // métrica de rotación. `ReportSummary` sale del contrato y las trae todas.
                "200": {
                    description: "Resumen. Con `format=pdf` devuelve el informe en PDF.",
                    content: {
                        "application/json": {
                            schema: {
                                type: "object",
                                properties: {
                                    success: { type: "boolean" },
                                    message: { type: "string" },
                                    data: { $ref: "#/components/schemas/ReportSummary" },
                                },
                            },
                        },
                        "application/pdf": { schema: { type: "string", format: "binary" } },
                    },
                },
                "401": ERROR("No autenticado"),
            },
        },
    },
    "/reports/period": {
        get: {
            tags: ["Reports"],
            summary: "Ventas enviadas y compras recibidas de un periodo (T5-09)",
            description:
                "Los días son del negocio, en la zona del ajuste `timezone`. Se pide un atajo (`preset`) o un rango " +
                "(`from` y `to`, ambos incluidos), no las dos cosas; sin ninguno, este mes. Máximo 60 meses. " +
                "`format=csv` exporta el desglose por producto completo; `format=pdf`, el informe.",
            parameters: [
                { name: "preset", in: "query", schema: { type: "string", enum: ["this-month", "last-month", "this-quarter", "this-year"] } },
                { name: "from", in: "query", schema: { type: "string", format: "date" }, description: "Primer día, AAAA-MM-DD" },
                { name: "to", in: "query", schema: { type: "string", format: "date" }, description: "Último día, AAAA-MM-DD, incluido" },
                { name: "format", in: "query", schema: { type: "string", enum: ["json", "csv", "pdf"], default: "json" } },
            ],
            responses: {
                "200": {
                    description: "Informe del periodo, o su CSV o PDF.",
                    content: {
                        "application/json": {
                            schema: {
                                type: "object",
                                properties: {
                                    success: { type: "boolean" },
                                    message: { type: "string" },
                                    data: { $ref: "#/components/schemas/PeriodReport" },
                                },
                            },
                        },
                        "text/csv": { schema: { type: "string" } },
                        "application/pdf": { schema: { type: "string", format: "binary" } },
                    },
                },
                "400": ERROR("Periodo no válido: fecha mal escrita, atajo desconocido, fin antes del inicio o más de 60 meses"),
                "401": ERROR("No autenticado"),
                "413": ERROR("El CSV supera el máximo de filas de una exportación"),
            },
        },
    },
    "/reports/attention": {
        get: {
            tags: ["Reports"],
            summary: "Lo que necesita atención hoy, para el panel (AUD-010)",
            description:
                "Stock bajo (con los primeros productos), lotes caducados o por caducar en el plazo del ajuste, conteos abiertos, " +
                "compras por recibir y ventas por enviar, en una sola petición. Cada cifra coincide con la de su lista filtrada. Sin importes.",
            responses: {
                "200": JSON_OK({ $ref: "#/components/schemas/AttentionToday" }, "Las cifras de hoy"),
                "401": ERROR("No autenticado"),
            },
        },
    },
    "/reports/expiring": {
        get: {
            tags: ["Reports"],
            summary: "Lo caducado y lo que caduca en los próximos días, con su valor a coste (T5-15)",
            description:
                "Una fila por lote **y almacén** con existencias cuya caducidad ya pasó o cae de hoy a dentro de `days` días, " +
                "los dos extremos incluidos. Ordenado por caducidad. Los días se cuentan en la zona del negocio. `summary` " +
                "suma todo lo que cumple el filtro, no solo la página; el valor es a coste medio, y las unidades de " +
                "productos sin coste se cuentan aparte en `unitsWithoutCost`.",
            parameters: [
                { name: "days", in: "query", schema: { type: "integer", minimum: 0, maximum: 730 }, description: "El plazo. Sin él, el del ajuste `expiryWarningDays` (30 por defecto)" },
                { name: "expired", in: "query", schema: { type: "string", enum: ["true"] }, description: "Solo lo ya caducado en `data` y `meta` (AUD-019). `summary` no cambia" },
                PARAM_ALMACEN,
                ...PARAMS_PAGINA,
            ],
            responses: {
                "200": JSON_OK({ $ref: "#/components/schemas/ExpiryReport" }, "Informe paginado"),
                "400": ERROR("`days` no es un entero entre 0 y 730"),
                "404": ERROR("Almacén no encontrado"),
            },
        },
    },
    "/reports/abc": {
        get: {
            tags: ["Reports"],
            summary: "Periodo de la clasificación ABC y productos por clase (T5-10)",
            description:
                "La clase de cada producto sale de lo que facturó en los doce meses naturales completos anteriores al " +
                "actual: A hasta el 80 % acumulado, B hasta el 95 %, C el resto y los que no vendieron. Se recalcula " +
                "sola al cambiar el periodo o la zona, o pasado un día. En el catálogo, `abcClass` en cada producto y " +
                "`?abcClass=` para filtrar.",
            responses: {
                "200": {
                    description: "Periodo, fecha del cálculo y recuento por clase.",
                    content: {
                        "application/json": {
                            schema: {
                                type: "object",
                                properties: {
                                    success: { type: "boolean" },
                                    message: { type: "string" },
                                    data: { $ref: "#/components/schemas/AbcSummary" },
                                },
                            },
                        },
                    },
                },
                "401": ERROR("No autenticado"),
            },
        },
    },

    // ── Usuarios ─────────────────────────────────────────────────────────────
    "/users": {
        get: {
            tags: ["Users"], summary: "Listar usuarios (ADMIN)",
            parameters: [
                ...PARAMS_PAGINA,
                { name: "search", in: "query", schema: { type: "string" }, description: "Busca en nombre y correo (índice de trigramas, T2-09)" },
                { name: "role", in: "query", schema: { type: "string", enum: rolSchema.options }, description: "`PENDING`: cuentas registradas que esperan aprobación (AUD-001)" },
                { name: "isActive", in: "query", schema: { type: "string", enum: ["true", "false"] } },
            ],
            responses: { "200": JSON_OK(LISTA_PAGINADA("#/components/schemas/User"), "Listado paginado"), "403": ERROR("Requiere rol ADMIN") },
        },
        // T6-10
        post: {
            tags: ["Users"], summary: "Invitar a una persona (ADMIN)",
            description: "Crea la cuenta con su rol y envía un correo con un enlace para que la persona elija su contraseña; ninguna contraseña viaja por correo. El enlace caduca a los 7 días y, al usarlo, la cuenta queda verificada. El correo sale en el idioma de la petición (`Accept-Language`).",
            requestBody: { required: true, content: { "application/json": { schema: {
                type: "object", required: ["name", "email", "role"],
                properties: {
                    name: { type: "string", maxLength: 80 },
                    email: { type: "string", format: "email" },
                    role: { type: "string", enum: rolAsignableSchema.options },
                },
            } } } },
            responses: {
                "201": JSON_OK({ $ref: "#/components/schemas/User" }, "Cuenta creada e invitación enviada"),
                "403": ERROR("Requiere rol ADMIN"), "409": ERROR("El correo ya está registrado"),
                "422": ERROR("Datos inválidos"), "503": ERROR("El envío de correo no está configurado"),
            },
        },
    },
    "/users/{id}": {
        get: {
            tags: ["Users"], summary: "Obtener un usuario (ADMIN)", parameters: [PARAM_ID],
            responses: { "200": JSON_OK({ $ref: "#/components/schemas/User" }, "Encontrado"), "403": ERROR("Requiere rol ADMIN"), "404": ERROR("No encontrado") },
        },
    },
    "/users/{id}/role": {
        patch: {
            tags: ["Users"], summary: "Cambiar el rol (ADMIN)", parameters: [PARAM_ID],
            description: "Queda en la auditoría como `USER_ROLE_CHANGE`. Dar el primer rol a una cuenta `PENDING` es **aprobarla** (AUD-001): su aviso sale de las campanas y la persona recibe un correo, que no deshace nada si falla. `PENDING` no se puede asignar.",
            requestBody: { required: true, content: { "application/json": { schema: { type: "object", required: ["role"], properties: { role: { type: "string", enum: rolAsignableSchema.options } } } } } },
            responses: {
                "200": JSON_OK({ $ref: "#/components/schemas/User" }, "Rol actualizado"),
                "400": ERROR("No puedes cambiar tu propio rol"), "403": ERROR("Requiere rol ADMIN"), "404": ERROR("No encontrado"),
            },
        },
    },
    "/users/{id}/activate": {
        patch: {
            tags: ["Users"], summary: "Reactivar una cuenta (ADMIN)", parameters: [PARAM_ID],
            responses: { "200": JSON_OK({ $ref: "#/components/schemas/User" }, "Cuenta activada"), "403": ERROR("Requiere rol ADMIN"), "404": ERROR("No encontrado") },
        },
    },
    "/users/{id}/deactivate": {
        patch: {
            tags: ["Users"], summary: "Desactivar una cuenta (ADMIN)", parameters: [PARAM_ID],
            description: "Anula además el refresh token, así que la sesión abierta cae en cuanto expira el token de acceso (T1-06).",
            responses: {
                "200": JSON_OK({ $ref: "#/components/schemas/User" }, "Cuenta desactivada"),
                "400": ERROR("No puedes desactivarte a ti mismo"), "403": ERROR("Requiere rol ADMIN"), "404": ERROR("No encontrado"),
            },
        },
    },

    // ── Configuración ────────────────────────────────────────────────────────
    "/settings": {
        // T4-02 — esto documentaba un **mapa de cadenas** en las dos direcciones, y la API
        // devuelve un **array de ajustes** cuyo `value` ya viene convertido según su
        // `type`. Es la misma clase de defecto que originó T2-29, y justamente en el
        // módulo cuya confusión de contrato costó T1-05 y T1-06: `"false"` es una cadena
        // verdadera, así que documentarlo como cadena invitaba a repetir el fallo.
        get: {
            tags: ["Settings"], summary: "Leer la configuración de la aplicación",
            responses: {
                "200": JSON_OK({ type: "array", items: { $ref: "#/components/schemas/Setting" } }, "Configuración actual"),
                "401": ERROR("No autenticado"),
            },
        },
        patch: {
            tags: ["Settings"], summary: "Guardar configuración (ADMIN)",
            description: "Lote de cambios: un objeto `{ clave: valor }` con el valor **ya tipado** —booleano, número o cadena— según el `type` del ajuste.",
            requestBody: {
                required: true,
                content: { "application/json": { schema: {
                    type: "object",
                    additionalProperties: { oneOf: [{ type: "boolean" }, { type: "number" }, { type: "string" }] },
                    example: { lowStockAlertEnabled: true },
                } } },
            },
            responses: {
                "200": JSON_OK({ type: "array", items: { type: "object", properties: { key: { type: "string" }, value: { oneOf: [{ type: "boolean" }, { type: "number" }, { type: "string" }] } } } }, "Ajustes guardados"),
                "403": ERROR("Requiere rol ADMIN"), "422": ERROR("Datos inválidos"),
            },
        },
    },
    // T6-03 — lo único de la configuración que lee cualquier rol.
    "/settings/business": {
        get: {
            tags: ["Settings"], summary: "Datos del negocio y símbolo de la moneda",
            description: "Para cualquier rol: el símbolo lo pinta toda pantalla con un importe. Un dato sin rellenar llega como cadena vacía; `logoUrl` es `null` sin logo.",
            responses: {
                "200": JSON_OK({ $ref: "#/components/schemas/Business" }, "Datos del negocio"),
                "401": ERROR("No autenticado"),
            },
        },
    },
    "/settings/logo": {
        put: {
            tags: ["Settings"], summary: "Subir o sustituir el logo del negocio (ADMIN)",
            description: "JPEG, PNG o WebP de hasta 2 MB, validado por sus bytes. Se guarda como PNG de 600 px como mucho.",
            requestBody: {
                required: true,
                content: { "multipart/form-data": { schema: {
                    type: "object", required: ["logo"],
                    properties: { logo: { type: "string", format: "binary" } },
                } } },
            },
            responses: {
                "200": JSON_OK({ $ref: "#/components/schemas/Business" }, "Logo actualizado"),
                "403": ERROR("Requiere rol ADMIN"), "422": ERROR("Falta el archivo o no es una imagen admitida"),
                "503": ERROR("Cloudinary no está configurado"),
            },
        },
        delete: {
            tags: ["Settings"], summary: "Quitar el logo del negocio (ADMIN)",
            description: "Sin logo no hace nada y responde igual.",
            responses: {
                "200": JSON_OK({ $ref: "#/components/schemas/Business" }, "Logo eliminado"),
                "403": ERROR("Requiere rol ADMIN"),
            },
        },
    },

    // ── Auditoría ────────────────────────────────────────────────────────────
    "/audit-logs": {
        get: {
            tags: ["Audit Logs"], summary: "Registro de auditoría (ADMIN)",
            parameters: [
                ...PARAMS_PAGINA,
                { name: "action", in: "query", schema: { type: "string" } },
                { name: "entity", in: "query", schema: { type: "string" } },
                ...PARAMS_AUDITORIA,
            ],
            responses: { "200": JSON_OK(LISTA_PAGINADA("#/components/schemas/AuditLog"), "Listado paginado"), "403": ERROR("Requiere rol ADMIN") },
        },
    },
    "/audit-logs/actors": {
        get: {
            tags: ["Audit Logs"], summary: "Quién aparece en la auditoría (ADMIN)",
            description: "Una fila por cuenta que tiene registros, también las que ya no existen (por su correo). Es la lista del filtro por usuario.",
            responses: { "200": JSON_OK({ type: "array", items: { $ref: "#/components/schemas/AuditActor" } }, "Cuentas"), "403": ERROR("Requiere rol ADMIN") },
        },
    },
    "/audit-logs/export": {
        get: {
            tags: ["Audit Logs"], summary: "Exportar la auditoría filtrada (ADMIN)",
            description: "Los mismos filtros que el listado; por lotes, en CSV (`format=csv`) o JSON. 413 si pasa del máximo de filas.",
            parameters: [
                { name: "action", in: "query", schema: { type: "string" } },
                { name: "entity", in: "query", schema: { type: "string" } },
                ...PARAMS_AUDITORIA,
                { name: "format", in: "query", schema: { type: "string", enum: ["csv", "json"] } },
            ],
            responses: { "200": { description: "Archivo" }, "403": ERROR("Requiere rol ADMIN"), "413": ERROR("Demasiadas filas") },
        },
    },

    // ── Avisos (T5-12) ───────────────────────────────────────────────────────
    "/notifications": {
        get: {
            tags: ["Notifications"], summary: "Mis avisos más recientes",
            description:
                "Los 30 últimos **del usuario de la sesión**, del más reciente al más antiguo, y cuántos tiene sin leer en total. " +
                "Cada aviso lleva los huecos de su texto en `data`, no el texto: lo compone el cliente en su idioma.",
            responses: { "200": JSON_OK({ $ref: "#/components/schemas/Notifications" }, "Avisos y contador"), "401": ERROR("No autenticado") },
        },
    },
    "/notifications/unread-count": {
        get: {
            tags: ["Notifications"], summary: "Cuántos avisos tengo sin leer",
            description:
                "La consulta periódica de la campana. De paso, y como mucho cada cinco minutos, genera los avisos de " +
                "compras que pasaron su plazo y purga los leídos hace más de 90 días.",
            responses: { "200": JSON_OK({ $ref: "#/components/schemas/NotificationsUnread" }, "Contador"), "401": ERROR("No autenticado") },
        },
    },
    "/notifications/read-all": {
        post: {
            tags: ["Notifications"], summary: "Marcar todos mis avisos como leídos",
            responses: { "200": JSON_OK({ $ref: "#/components/schemas/NotificationsUnread" }, "Marcados"), "401": ERROR("No autenticado") },
        },
    },
    "/notifications/{id}/read": {
        post: {
            tags: ["Notifications"], summary: "Marcar un aviso como leído",
            description: "Marcarlo dos veces no es un error. El aviso de otro usuario responde 404, igual que uno que no existe.",
            parameters: [PARAM_ID],
            responses: {
                "200": JSON_OK({ $ref: "#/components/schemas/NotificationsUnread" }, "Marcado; devuelve los que quedan sin leer"),
                "404": ERROR("No encontrado (`NOTIFICATION_NOT_FOUND`)"),
            },
        },
    },
};

export const etiquetasAdicionales = [
    { name: "Salud", description: "Sondas de vivacidad y disponibilidad" },
    { name: "Categories", description: "Categorías de producto" },
    { name: "Brands", description: "Marcas" },
    { name: "Tags", description: "Etiquetas de producto" },
    { name: "Suppliers", description: "Proveedores" },
    { name: "Purchase Orders", description: "Órdenes de compra — recibir suma stock" },
    { name: "Customers", description: "Clientes y su historial de ventas" },
    { name: "Sale Orders", description: "Órdenes de venta — enviar descuenta stock" },
    { name: "Reports", description: "Resumen de inventario y exportación en PDF" },
    { name: "Users", description: "Gestión de usuarios (solo ADMIN)" },
    { name: "Settings", description: "Configuración de la aplicación" },
    { name: "Audit Logs", description: "Rastro de acciones sensibles" },
    { name: "Notifications", description: "Avisos dentro de la aplicación, por usuario" },
    { name: "Warehouses", description: "Almacenes: sucursales y bodegas que guardan stock por separado" },
    { name: "Stock Transfers", description: "Transferencias entre almacenes — el total del producto no cambia" },
];
