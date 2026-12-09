import { prisma } from "@/shared/lib/prisma";
import { $Enums, Prisma, type PurchaseOrderItem } from "@/generated/prisma/client";
import { HttpError } from "@/shared/lib/httpError";
import { parsePagination } from "@/shared/lib/pagination";
import { TAM_LOTE_EXPORTACION } from "@/shared/lib/exportacion";
import { costeMedioTrasRecepcion, mismoCoste } from "@/shared/lib/costeMedio";
import { bloquearProductos, entrar, sacar } from "@/shared/lib/stock";
import { almacenDelFiltro, almacenParaOperar } from "@/shared/lib/almacenes";
import { hoyDelNegocio, loteDeEntrada, type LoteDeLaPeticion } from "@/shared/lib/lotes";
import { siguienteNumeroDeCompra } from "@/shared/lib/numeroDeCompra";
import { escribirNumeroDeCompra } from "@/contratos/api";
import type { CreatePurchaseOrderDto, ReceivePurchaseOrderDto, UpdatePurchaseOrderDto } from "./purchase-orders.types";

const ORDER_INCLUDE = {
    supplier: { select: { id: true, name: true } },
    // T5-14 — a qué almacén entra lo que se reciba.
    warehouse: { select: { id: true, name: true } },
    items: {
        include: { product: { select: { id: true, name: true, sku: true, tracksLots: true } } },
    },
} as const;

// Solo acepta como filtro un status que sea miembro válido del enum. AUD-008: también varios
// separados por comas —`PENDING,PARTIALLY_RECEIVED`, «por recibir», la fila del panel—; los que
// no son del enum se ignoran, como antes el único.
function parseStatusFilter(status?: string): $Enums.PurchaseOrderStatus[] | undefined {
    if (!status) return undefined;
    const validos = status
        .split(",")
        .map((s) => s.trim())
        .filter((s): s is $Enums.PurchaseOrderStatus => Object.hasOwn($Enums.PurchaseOrderStatus, s));
    return validos.length > 0 ? validos : undefined;
}

type Tx = Prisma.TransactionClient;

/**
 * AUD-024 — el precio de cada línea de compra es el **coste** de la mercancía: «el coste es del
 * ADMIN; el precio de venta, de todos». Quien no es ADMIN recibe la orden **sin la clave
 * `unitPrice`** en sus líneas (ni `null`, ni cero), y conserva lo que necesita para recibir:
 * productos, cantidades pedidas y recibidas, y estado. El contrato lo declara `.optional()`.
 *
 * Lo decide quien llama —el controlador, por `req.userRole`— y **por defecto no se ve**: una ruta
 * nueva que se olvide de pedirlo no filtra nada.
 */
type OpcionesDeCoste = { verCoste?: boolean };

function segunCoste<T extends { items: Array<{ unitPrice?: unknown }> }>(orden: T, verCoste: boolean) {
    if (verCoste) return orden;
    return { ...orden, items: orden.items.map(({ unitPrice: _coste, ...linea }) => linea) };
}

/**
 * T5-04 — bloquea la orden hasta el final de la transacción y la devuelve con sus líneas
 * leídas **después** del bloqueo. Dos recepciones de la misma orden a la vez leerían el mismo
 * `receivedQuantity` y podrían pasarse entre las dos de lo pedido; así la segunda espera y ve
 * lo que dejó la primera.
 */
async function bloquearOrden(tx: Tx, id: string) {
    const filas = await tx.$queryRaw<Array<{ id: string }>>`SELECT id FROM purchase_orders WHERE id = ${id} FOR UPDATE`;
    if (filas.length === 0) throw new HttpError(404, "Orden de compra no encontrada", "PURCHASE_ORDER_NOT_FOUND");
    return tx.purchaseOrder.findUniqueOrThrow({ where: { id }, include: { items: true } });
}

/**
 * Mete en el inventario lo recibido de cada línea: suma `receivedQuantity`, y en las ligadas a
 * un producto, el stock, el movimiento `IN` y el coste medio (T5-01) **con la cantidad
 * recibida**, no con la pedida. Las líneas escritas a mano solo cuentan para cerrar la orden.
 *
 * T5-14 — entra **en el almacén de la orden**. El coste medio, en cambio, sigue siendo uno por
 * producto y se pondera con el stock de todos los almacenes: lo que costó una unidad no
 * depende de en qué local esté.
 *
 * T5-15 — lo que entra de un producto **que lleva lotes** entra en uno: el de la fecha de
 * caducidad que diga la línea. Sin fecha no entra nada de la entrega: una caja recibida sin
 * apuntar cuándo caduca ya no se puede vender por orden de caducidad.
 */
async function registrarEntradas(
    tx: Tx,
    orden: { id: string; number: number; warehouseId: string },
    lineas: Array<{ item: PurchaseOrderItem; cantidad: number; lote?: LoteDeLaPeticion }>,
    hoy: string,
) {
    const purchaseOrderId = orden.id;
    const productIds = lineas.flatMap(({ item }) => (item.productId ? [item.productId] : []));
    // Todos los productos, bloqueados antes de tocar ninguno y en orden de id: dos recepciones
    // con los mismos productos en distinto orden no se esperan en cruz.
    await bloquearProductos(tx, productIds);

    // Con la fila ya bloqueada: si lleva lotes o no es lo que hay ahora, no lo que había.
    const productos = new Map(
        (await tx.product.findMany({ where: { id: { in: productIds } }, select: { id: true, name: true, tracksLots: true } })).map((p) => [p.id, p]),
    );

    for (const { item, cantidad, lote } of lineas) {
        await tx.purchaseOrderItem.update({
            where: { id: item.id },
            data: { receivedQuantity: { increment: cantidad } },
        });

        if (!item.productId) continue;

        const lotId = await loteDeEntrada(tx, productos.get(item.productId)!, lote ?? {}, hoy);

        const product = await entrar(tx, {
            productId: item.productId,
            warehouseId: orden.warehouseId,
            cantidad,
            lotId,
            type: "IN",
            // AUD-019 — por su número, que se puede dictar, y no por el principio del id.
            note: `Orden de compra #${escribirNumeroDeCompra(orden.number)}`,
            // T5-09 — fecha esta recepción para el informe de compras por periodo.
            purchaseOrderItemId: item.id,
        });

        // T5-01 — el coste se lee de la fila que devuelve `entrar`, no de una lectura previa.
        // Esa escritura ya tiene la fila bloqueada hasta el final de la transacción, así que
        // dos recepciones simultáneas del mismo producto no pueden promediar las dos sobre el
        // mismo coste de partida: la segunda espera.
        const stockAntes = product.stock - cantidad;
        const costeNuevo = costeMedioTrasRecepcion(stockAntes, product.costPrice, cantidad, item.unitPrice);

        if (!mismoCoste(product.costPrice, costeNuevo)) {
            await tx.product.update({ where: { id: item.productId }, data: { costPrice: costeNuevo } });
            await tx.costHistory.create({
                data: {
                    productId: item.productId,
                    oldCost: product.costPrice,
                    newCost: costeNuevo,
                    source: "PURCHASE_RECEIPT",
                    purchaseOrderId,
                },
            });
        }
    }
}

export const purchaseOrderService = {
    // Era la única lista de la API sin techo: traía todas las órdenes con el detalle
    // completo de cada ítem. Mismo contrato `{ data, meta }` que las de venta.
    async getAll(
        query: { page?: string; limit?: string; status?: string; warehouseId?: unknown; id?: unknown } = {},
        { verCoste = false }: OpcionesDeCoste = {},
    ) {
        const { page, limit, skip } = parsePagination(query, { defaultLimit: 10 });

        const statusFilter = parseStatusFilter(query.status);
        // T5-14 — las de un almacén.
        const warehouseId = await almacenDelFiltro(query.warehouseId);
        // AUD-017 — una orden concreta (`?id=`): el aviso de compra atrasada lleva a ella, y en el
        // listado por fechas una orden antigua podía estar varias páginas más allá.
        const id = typeof query.id === "string" && query.id ? query.id : undefined;
        const where = { ...(statusFilter && { status: { in: statusFilter } }), ...(warehouseId && { warehouseId }), ...(id && { id }) };

        const [orders, total] = await prisma.$transaction([
            prisma.purchaseOrder.findMany({
                where,
                skip,
                take: limit,
                include: ORDER_INCLUDE,
                orderBy: { createdAt: "desc" },
            }),
            prisma.purchaseOrder.count({ where }),
        ]);

        return { data: orders.map((o) => segunCoste(o, verCoste)), meta: { total, page, limit, totalPages: Math.ceil(total / limit) } };
    },

    async getById(id: string, { verCoste = false }: OpcionesDeCoste = {}) {
        const order = await prisma.purchaseOrder.findUnique({ where: { id }, include: ORDER_INCLUDE });
        if (!order) throw new HttpError(404, "Orden de compra no encontrada", "PURCHASE_ORDER_NOT_FOUND");
        return segunCoste(order, verCoste);
    },

    async create(dto: CreatePurchaseOrderDto) {
        // T5-14 — a qué almacén entrará: el de la petición o el predeterminado.
        const almacen = await almacenParaOperar(dto.warehouseId);

        // AUD-019 — el número se toma dentro de la transacción que crea la orden: si la creación
        // falla, el contador vuelve atrás con ella y el número no se gasta.
        return prisma.$transaction(async (tx) =>
            tx.purchaseOrder.create({
                data: {
                    number: await siguienteNumeroDeCompra(tx),
                    warehouseId: almacen.id,
                    supplierId: dto.supplierId ?? null,
                    notes: dto.notes,
                    items: {
                        create: dto.items.map((item) => ({
                            productId: item.productId ?? null,
                            productName: item.productName,
                            quantity: item.quantity,
                            unitPrice: item.unitPrice,
                        })),
                    },
                },
                include: ORDER_INCLUDE,
            }),
        );
    },

    async update(id: string, dto: UpdatePurchaseOrderDto) {
        const hoy = await hoyDelNegocio();
        // T5-04 — todo dentro de una transacción con la orden bloqueada. Antes el estado se leía
        // fuera, y dos «recibir» simultáneos veían los dos `PENDING` y sumaban el stock dos
        // veces; con recepciones parciales de por medio, el hueco sería además más ancho.
        return prisma.$transaction(async (tx) => {
            const orden = await bloquearOrden(tx, id);
            if (orden.status === "CANCELLED") throw new HttpError(400, "No se puede modificar una orden cancelada", "CANNOT_MODIFY_CANCELLED_ORDER");

            const conRecepcion = orden.status === "PARTIALLY_RECEIVED" || orden.status === "RECEIVED";
            const orderData = {
                ...(dto.supplierId !== undefined && { supplierId: dto.supplierId }),
                ...(dto.notes !== undefined && { notes: dto.notes }),
            };

            // Volver a pendiente una orden que ya metió stock dejaría ese stock sin orden que lo
            // explique, y permitiría recibirlo otra vez. Antes de T5-04 se aceptaba en silencio.
            if (dto.status === "PENDING" && conRecepcion) {
                throw new HttpError(400, "No se puede devolver a pendiente una orden con mercancía recibida", "CANNOT_REOPEN_RECEIVED_ORDER");
            }

            // Marcar recibida recibe **lo que falta** de cada línea: todo, si estaba pendiente;
            // el resto, si iba a medias. Es la forma corta de una recepción completa.
            if (dto.status === "RECEIVED" && orden.status !== "RECEIVED") {
                // T5-15 — el lote de cada línea que lo lleve. Uno para una línea que no es de
                // esta orden es un error de quien llama, no algo que ignorar.
                const lotes = new Map((dto.lots ?? []).map((l) => [l.itemId, l]));
                if ([...lotes.keys()].some((itemId) => !orden.items.some((item) => item.id === itemId))) {
                    throw new HttpError(404, "La línea no pertenece a esta orden de compra", "PURCHASE_ORDER_ITEM_NOT_FOUND");
                }

                const lineas = orden.items
                    .filter((item) => item.receivedQuantity < item.quantity)
                    .map((item) => ({ item, cantidad: item.quantity - item.receivedQuantity, lote: lotes.get(item.id) }));
                await registrarEntradas(tx, orden, lineas, hoy);

                return tx.purchaseOrder.update({
                    where: { id },
                    data: { ...orderData, status: "RECEIVED" },
                    include: ORDER_INCLUDE,
                });
            }

            // Cancelación de una orden con mercancía recibida: se revierte lo que entró, en la
            // misma transacción. El decremento es condicional (stock >= cantidad) para no dejar
            // stock negativo si esas unidades ya salieron por una venta; en ese caso se rechaza
            // entera.
            //
            // T5-04 — **lo que entró es `receivedQuantity`, no `quantity`.** Cancelar una orden
            // recibida a medias retirando lo pedido sacaría unidades que nunca llegaron.
            //
            // T5-14 — se retira **del almacén al que entró**. Si esas unidades se transfirieron
            // a otro, aquí ya no están, y es el mismo caso que si se hubieran vendido.
            //
            // T5-15 — y **del lote en el que entró**: lo recibido en un lote se retira de ese
            // lote, no del que toque por caducidad. Si ya se vendió, es el mismo caso de arriba
            // aunque queden unidades de otro lote. Lo que entró sin lote sale por el orden de
            // siempre, caducado incluido: se está deshaciendo una entrada, no vendiendo.
            //
            // T5-01 — **el coste medio no se toca al cancelar**, y es una decisión, no un olvido
            // (anotada en la ficha). Deshacer una media ponderada solo es exacto si no hubo otra
            // recepción ni un ajuste manual entre medias; dejarlo como está es siempre válido, y
            // si la compra tenía un precio atípico lo corrige la siguiente recepción o un ADMIN.
            if (dto.status === "CANCELLED" && conRecepcion) {
                const items = await tx.purchaseOrderItem.findMany({
                    where: { purchaseOrderId: id, productId: { not: null }, receivedQuantity: { gt: 0 } },
                });
                // Todos los productos, bloqueados antes de tocar ninguno y en orden de id.
                await bloquearProductos(tx, items.flatMap((item) => (item.productId ? [item.productId] : [])));

                // Cuánto entró de cada línea en cada lote: lo dicen sus movimientos de recepción.
                const recibidoPorLote = await tx.stockMovement.groupBy({
                    by: ["purchaseOrderItemId", "lotId"],
                    where: { purchaseOrderItemId: { in: items.map((item) => item.id) }, lotId: { not: null }, delta: { gt: 0 } },
                    _sum: { delta: true },
                });

                for (const item of items) {
                    if (!item.productId) continue;
                    const productId = item.productId;

                    const deLotes = recibidoPorLote
                        .filter((r) => r.purchaseOrderItemId === item.id)
                        .map((r) => ({ lotId: r.lotId, cantidad: r._sum.delta ?? 0 }));
                    const sinLote = item.receivedQuantity - deLotes.reduce((suma, r) => suma + r.cantidad, 0);
                    const retiradas = [...deLotes, { lotId: null, cantidad: sinLote }].filter((r) => r.cantidad > 0);

                    for (const { lotId, cantidad: retirar } of retiradas) {
                        await sacar(
                            tx,
                            {
                                productId,
                                warehouseId: orden.warehouseId,
                                cantidad: retirar,
                                lotId,
                                type: "OUT",
                                note: `Cancelación de orden de compra #${escribirNumeroDeCompra(orden.number)}`,
                            },
                            (enAlmacen, producto) =>
                                new HttpError(
                                    400,
                                    `No se puede cancelar: las unidades recibidas de "${producto.name}" ya se consumieron. Disponible: ${enAlmacen}, requerido: ${retirar}`,
                                    "CANNOT_CANCEL_UNITS_CONSUMED",
                                    { producto: producto.name, disponible: enAlmacen, requerido: retirar },
                                ),
                        );
                    }
                }

                return tx.purchaseOrder.update({
                    where: { id },
                    data: { ...orderData, status: "CANCELLED" },
                    include: ORDER_INCLUDE,
                });
            }

            // Sin recepción ni cancelación de una recepción: actualización simple de campos / estado.
            return tx.purchaseOrder.update({
                where: { id },
                data: { ...orderData, ...(dto.status !== undefined && { status: dto.status }) },
                include: ORDER_INCLUDE,
            });
        });
    },

    /**
     * T5-04 — registra una entrega: unas cantidades por línea, no necesariamente todas ni
     * completas. La orden queda `RECEIVED` si con esto se completan todas sus líneas y
     * `PARTIALLY_RECEIVED` si no. Las líneas que no aparecen no reciben nada.
     */
    async receive(id: string, dto: ReceivePurchaseOrderDto, { verCoste = false }: OpcionesDeCoste = {}) {
        const hoy = await hoyDelNegocio();
        // AUD-024 — WAREHOUSE recibe (`ALMACEN`) y la orden que recibe de vuelta no lleva el coste.
        const orden = await prisma.$transaction(async (tx) => {
            const orden = await bloquearOrden(tx, id);
            if (orden.status === "CANCELLED" || orden.status === "RECEIVED") {
                throw new HttpError(400, "Solo se puede recibir mercancía de una orden pendiente o recibida a medias", "ORDER_NOT_RECEIVABLE");
            }

            const porId = new Map(orden.items.map((item) => [item.id, item]));
            const lineas = dto.items.map((linea) => {
                const item = porId.get(linea.itemId);
                if (!item) throw new HttpError(404, "La línea no pertenece a esta orden de compra", "PURCHASE_ORDER_ITEM_NOT_FOUND");

                const pendiente = item.quantity - item.receivedQuantity;
                if (linea.quantity > pendiente) {
                    throw new HttpError(
                        400,
                        `No se pueden recibir ${linea.quantity} de "${item.productName}": quedan ${pendiente} por recibir`,
                        "RECEIPT_EXCEEDS_PENDING",
                        { producto: item.productName, pendiente, requerido: linea.quantity },
                    );
                }
                return { item, cantidad: linea.quantity, lote: { expiresAt: linea.expiresAt, lotCode: linea.lotCode } };
            });

            await registrarEntradas(tx, orden, lineas, hoy);

            const recibidoAhora = new Map(lineas.map((l) => [l.item.id, l.cantidad]));
            const completa = orden.items.every((item) => item.receivedQuantity + (recibidoAhora.get(item.id) ?? 0) === item.quantity);

            return tx.purchaseOrder.update({
                where: { id },
                data: { status: completa ? "RECEIVED" : "PARTIALLY_RECEIVED" },
                include: ORDER_INCLUDE,
            });
        });
        return segunCoste(orden, verCoste);
    },

    async delete(id: string) {
        const existing = await prisma.purchaseOrder.findUnique({ where: { id } });
        if (!existing) throw new HttpError(404, "Orden de compra no encontrada", "PURCHASE_ORDER_NOT_FOUND");
        // T5-04 — tampoco una recibida a medias: su stock ya entró y la orden es lo que lo explica.
        if (existing.status === "RECEIVED" || existing.status === "PARTIALLY_RECEIVED") {
            throw new HttpError(400, "No se puede eliminar una orden ya recibida", "CANNOT_DELETE_RECEIVED_ORDER");
        }

        await prisma.purchaseOrder.delete({ where: { id } });
    },

    /** Filas del archivo: una por línea de orden, no una por orden (T2-05). */
    async contarParaExportar() {
        return prisma.purchaseOrderItem.count();
    },

    /** Las órdenes en lotes, por cursor, aplanadas a una fila por línea (T2-05). */
    async *exportarPorLotes() {
        let cursor: string | undefined;

        for (;;) {
            const pagina = await prisma.purchaseOrder.findMany({
                take: TAM_LOTE_EXPORTACION,
                ...(cursor && { cursor: { id: cursor }, skip: 1 }),
                // Desempate por `id`: `createdAt` no es único y el cursor necesita un
                // orden total para no depender del que devuelva Postgres por su cuenta
                // (ver el detalle en `product.service.ts`).
                orderBy: [{ createdAt: "desc" }, { id: "desc" }],
                include: {
                    supplier: { select: { name: true } },
                    warehouse: { select: { name: true } },
                    items: { include: { product: { select: { sku: true } } } },
                },
            });

            if (pagina.length === 0) return;

            yield pagina.flatMap((o) =>
                o.items.map((item) => ({
                    orderId: o.id,
                    status: o.status,
                    supplierName: o.supplier?.name ?? "",
                    createdAt: o.createdAt.toISOString(),
                    productName: item.productName,
                    productSku: item.product?.sku ?? "",
                    quantity: item.quantity,
                    unitPrice: Number(item.unitPrice),
                    totalLine: item.quantity * Number(item.unitPrice),
                    // T5-14 — a qué almacén entra. Al final, para no mover las columnas que ya había.
                    warehouseName: o.warehouse.name,
                    // AUD-019 — el número con sus ceros, como en la pantalla. También al final.
                    orderNumber: escribirNumeroDeCompra(o.number),
                })),
            );

            if (pagina.length < TAM_LOTE_EXPORTACION) return;
            cursor = pagina[pagina.length - 1]!.id;
        }
    },
};
