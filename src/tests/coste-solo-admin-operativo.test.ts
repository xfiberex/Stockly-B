import request from "supertest";
import app from "@/app";
import { prisma } from "@/shared/lib/prisma";
import {
    almacenConCifrasSchema,
    conteoSchema,
    informeDeCaducidadesSchema,
    itemOrdenVentaSchema,
    lineasConteoSchema,
    ordenCompraSchema,
    ordenVentaSchema,
    paginadoSchema,
    sugerenciasReposicionSchema,
} from "@/contratos/api";
import { hoyEn, ZONA_HORARIA_POR_DEFECTO } from "@/shared/lib/zonaHoraria";
import { z } from "zod";
import { ALMACEN, cleanDb, createUser, crearProducto, getAuthCookie, numeroDeCompra } from "./helpers";

jest.mock("@/shared/lib/nodemailer", () => ({
    sendVerificationEmail: jest.fn().mockResolvedValue(undefined),
    sendPasswordResetEmail: jest.fn().mockResolvedValue(undefined),
    sendLowStockAlertEmail: jest.fn().mockResolvedValue(undefined),
    transporter: { sendMail: jest.fn() },
}));

/**
 * AUD-024 — «el coste es del ADMIN; el precio de venta, de todos», fuera del catálogo: el precio
 * de las líneas de compra, el valor de los almacenes, la valoración del conteo, las caducidades
 * y el precio que propone la reposición.
 *
 * Para los demás roles la clave **no existe** (ni `null`, que se leería como «sin coste», ni
 * cero). Se comprueba contra el contrato —la respuesta tiene que validar— y mirando el JSON
 * entero, que es lo que atrapa un coste que viaja anidado. Cada número «de coste» del escenario
 * es distinto de todos los demás, para que se pueda buscar en el cuerpo sin falsos positivos.
 */

const API = "/api/v1";
const ROLES_SIN_COSTE = ["WAREHOUSE", "USER", "SELLER"] as const;

const HOY = hoyEn(ZONA_HORARIA_POR_DEFECTO);
const dia = (n: number) => new Date(Date.parse(`${HOY}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);

/** Las claves de coste de cada respuesta: ninguna puede aparecer en ningún punto del cuerpo. */
const CLAVES_DE_COSTE = [
    "unitPrice", "unitCost", "costValue", "expiredCostValue", "expiringCostValue", "unitsWithoutCost",
    "valueOver", "valueShort", "linesWithoutCost", "proposedUnitPrice", "priceSource",
];
const claves = (cuerpo: unknown) => CLAVES_DE_COSTE.filter((k) => JSON.stringify(cuerpo).includes(`"${k}"`));

describe("El coste fuera del catálogo, solo para ADMIN (AUD-024)", () => {
    let cookieAdmin: string;
    const cookies = {} as Record<(typeof ROLES_SIN_COSTE)[number], string>;
    let ordenId: string;
    let conteoCerradoId: string;
    let taladroId: string;

    const como = (cookie: string) => ({
        get: (ruta: string) => request(app).get(`${API}${ruta}`).set("Cookie", cookie),
        post: (ruta: string, cuerpo?: object) => request(app).post(`${API}${ruta}`).set("Cookie", cookie).send(cuerpo),
        patch: (ruta: string, cuerpo?: object) => request(app).patch(`${API}${ruta}`).set("Cookie", cookie).send(cuerpo),
    });

    beforeAll(async () => {
        await cleanDb();
        cookieAdmin = getAuthCookie((await createUser({ email: "aud24_admin@example.com", role: "ADMIN" })).id);
        for (const rol of ROLES_SIN_COSTE) {
            cookies[rol] = getAuthCookie((await createUser({ email: `aud24_${rol.toLowerCase()}@example.com`, role: rol })).id);
        }

        const proveedor = await prisma.supplier.create({ data: { name: "Norte" } });

        // Con coste 52.5, con stock 2 y mínimo 50: sale en las sugerencias, con precio propuesto.
        const taladro = await crearProducto({
            data: { name: "Taladro", sku: "TAL-1", price: 80, costPrice: "52.5", stock: 2, minStock: 50, supplierId: proveedor.id },
        });
        taladroId = taladro.id;

        // Un producto con lotes y coste 4.25: lo caducado y lo que caduca, con su valoración.
        const leche = await crearProducto({ data: { name: "Leche", sku: "LEC-1", price: 9, costPrice: "4.25", tracksLots: true } });
        await prisma.$transaction(async (tx) => {
            for (const [code, expiresAt, stock] of [["VENCIDO", dia(-1), 5], ["PRONTO", dia(10), 3]] as const) {
                const lote = await tx.lot.create({ data: { productId: leche.id, code, expiresAt: new Date(`${expiresAt}T00:00:00Z`) } });
                await tx.stockLevel.create({ data: { productId: leche.id, warehouseId: ALMACEN, lotId: lote.id, stock } });
            }
            await tx.product.update({ where: { id: leche.id }, data: { stock: 8 } });
        });

        // Una orden de compra con una línea a 37.77 (el coste de compra) y otra a medias.
        const orden = await prisma.purchaseOrder.create({
            data: {
                number: await numeroDeCompra(),
                warehouseId: ALMACEN,
                supplierId: proveedor.id,
                items: {
                    create: [
                        { productId: taladro.id, productName: "Taladro", quantity: 3, unitPrice: "37.77" },
                        { productName: "Línea a mano", quantity: 2, receivedQuantity: 1, unitPrice: "11.11" },
                    ],
                },
            },
        });
        ordenId = orden.id;

        // Un conteo que WAREHOUSE abre, cuenta y cierra: el Taladro, 1 donde se esperaban 2.
        const abierto = await como(cookies.WAREHOUSE).post("/inventory-counts", {});
        expect(abierto.status).toBe(201);
        conteoCerradoId = abierto.body.data.id;
        expect((await como(cookies.WAREHOUSE).patch(`/inventory-counts/${conteoCerradoId}/lines`, { items: [{ productId: taladro.id, countedQuantity: 1 }] })).status).toBe(200);
        expect((await como(cookies.WAREHOUSE).post(`/inventory-counts/${conteoCerradoId}/close`)).status).toBe(200);
    });

    afterAll(async () => {
        await cleanDb();
    });

    describe.each(ROLES_SIN_COSTE)("%s", (rol) => {
        it("GET /purchase-orders: valida contra el contrato y las líneas no traen `unitPrice`", async () => {
            const res = await como(cookies[rol]).get("/purchase-orders");

            expect(res.status).toBe(200);
            const { data } = paginadoSchema(ordenCompraSchema).parse(res.body.data);
            // Lo que necesita para recibir sigue ahí: productos, cantidades y estado.
            expect(data).toHaveLength(1);
            expect(data[0]!.status).toBe("PENDING");
            expect(data[0]!.items.map((i) => [i.productName, i.quantity, i.receivedQuantity])).toEqual(
                expect.arrayContaining([["Taladro", 3, 0], ["Línea a mano", 2, 1]]),
            );
            expect(claves(res.body)).toEqual([]);
            expect(JSON.stringify(res.body)).not.toContain("37.77");
        });

        it("GET /purchase-orders/:id: el detalle tampoco", async () => {
            const res = await como(cookies[rol]).get(`/purchase-orders/${ordenId}`);

            expect(res.status).toBe(200);
            const orden = ordenCompraSchema.parse(res.body.data);
            expect(orden.items).toHaveLength(2);
            for (const linea of res.body.data.items) expect(linea).not.toHaveProperty("unitPrice");
            expect(claves(res.body)).toEqual([]);
            expect(JSON.stringify(res.body)).not.toContain("11.11");
        });

        it("GET /purchase-orders/suggestions: qué reponer y cuánto, sin el precio propuesto ni su origen", async () => {
            const res = await como(cookies[rol]).get("/purchase-orders/suggestions");

            expect(res.status).toBe(200);
            const { data } = sugerenciasReposicionSchema.parse(res.body.data);
            const taladro = data.find((s) => s.productId === taladroId)!;
            expect(taladro.suggestedQuantity).toBeGreaterThan(0);
            expect(taladro).not.toHaveProperty("proposedUnitPrice");
            expect(taladro).not.toHaveProperty("priceSource");
            expect(claves(res.body)).toEqual([]);
        });

        it("GET /warehouses/summary: productos y unidades sí; el valor a coste, no", async () => {
            const res = await como(cookies[rol]).get("/warehouses/summary");

            expect(res.status).toBe(200);
            const [almacen] = z.array(almacenConCifrasSchema).parse(res.body.data);
            // El Taladro quedó en 1 tras el conteo cerrado del `beforeAll` (se esperaban 2, se contó 1); la leche, en 8.
            expect(almacen).toMatchObject({ name: "Principal", products: 2, units: 9 });
            expect(claves(res.body)).toEqual([]);
        });

        it("GET /inventory-counts y /:id: el resumen trae unidades, no importes", async () => {
            const lista = await como(cookies[rol]).get("/inventory-counts");
            const uno = await como(cookies[rol]).get(`/inventory-counts/${conteoCerradoId}`);

            expect(lista.status).toBe(200);
            expect(uno.status).toBe(200);
            const conteo = conteoSchema.parse(uno.body.data);
            expect(conteo.summary).toMatchObject({ withDifference: 1, unitsShort: 1, unitsOver: 0 });
            paginadoSchema(conteoSchema).parse(lista.body.data);
            expect(claves(lista.body)).toEqual([]);
            expect(claves(uno.body)).toEqual([]);
        });

        it("GET /inventory-counts/:id/lines: lo esperado y lo contado sí; el coste de la línea, no", async () => {
            const res = await como(cookies[rol]).get(`/inventory-counts/${conteoCerradoId}/lines?productId=${taladroId}`);

            expect(res.status).toBe(200);
            const [linea] = lineasConteoSchema.parse(res.body.data).data;
            expect(linea).toMatchObject({ name: "Taladro", expectedQuantity: 2, countedQuantity: 1, difference: -1, adjustment: -1 });
            expect(linea).not.toHaveProperty("unitCost");
            expect(claves(res.body)).toEqual([]);
        });

        it("GET /reports/expiring: lotes, cantidades y fechas; sin valoración", async () => {
            const res = await como(cookies[rol]).get("/reports/expiring?days=30");

            expect(res.status).toBe(200);
            const informe = informeDeCaducidadesSchema.parse(res.body.data);
            expect(informe.data.map((f) => [f.code, f.stock, f.expired])).toEqual([["VENCIDO", 5, true], ["PRONTO", 3, false]]);
            expect(informe.summary).toMatchObject({ expiredCount: 1, expiringCount: 1, expiredUnits: 5, expiringUnits: 3 });
            expect(claves(res.body)).toEqual([]);
        });
    });

    describe("ADMIN", () => {
        it("GET /purchase-orders y /:id traen `unitPrice` en cada línea", async () => {
            const lista = await como(cookieAdmin).get("/purchase-orders");
            const detalle = await como(cookieAdmin).get(`/purchase-orders/${ordenId}`);

            const { data } = paginadoSchema(ordenCompraSchema).parse(lista.body.data);
            expect(data[0]!.items.map((i) => i.unitPrice).sort()).toEqual(["11.11", "37.77"]);
            expect(ordenCompraSchema.parse(detalle.body.data).items.map((i) => i.unitPrice).sort()).toEqual(["11.11", "37.77"]);
        });

        it("GET /purchase-orders/suggestions: el precio propuesto es el coste medio, con su origen", async () => {
            const res = await como(cookieAdmin).get("/purchase-orders/suggestions");

            const taladro = sugerenciasReposicionSchema.parse(res.body.data).data.find((s) => s.productId === taladroId)!;
            expect(taladro).toMatchObject({ proposedUnitPrice: 52.5, priceSource: "COST" });
        });

        it("GET /warehouses/summary: valor a coste (1 × 52,5 + 8 × 4,25 = 86,5) y unidades sin coste", async () => {
            const res = await como(cookieAdmin).get("/warehouses/summary");

            const [almacen] = z.array(almacenConCifrasSchema).parse(res.body.data);
            expect(almacen).toMatchObject({ costValue: 86.5, unitsWithoutCost: 0 });
        });

        it("el conteo cerrado: valoración del resumen y coste de la línea", async () => {
            const conteo = await como(cookieAdmin).get(`/inventory-counts/${conteoCerradoId}`);
            const lineas = await como(cookieAdmin).get(`/inventory-counts/${conteoCerradoId}/lines?productId=${taladroId}`);

            expect(conteoSchema.parse(conteo.body.data).summary).toMatchObject({ valueOver: 0, valueShort: 52.5, linesWithoutCost: 0 });
            expect(lineasConteoSchema.parse(lineas.body.data).data[0]!.unitCost).toBe(52.5);
        });

        it("GET /reports/expiring: valoración por fila y en el resumen", async () => {
            const res = await como(cookieAdmin).get("/reports/expiring?days=30");

            const informe = informeDeCaducidadesSchema.parse(res.body.data);
            expect(informe.data.map((f) => [f.code, f.unitCost, f.costValue])).toEqual([["VENCIDO", 4.25, 21.25], ["PRONTO", 4.25, 12.75]]);
            expect(informe.summary).toMatchObject({ expiredCostValue: 21.25, expiringCostValue: 12.75, unitsWithoutCost: 0 });
        });

        it("las exportaciones de compras siguen siendo suyas, con el precio", async () => {
            const res = await como(cookieAdmin).get("/purchase-orders/export?format=csv");

            expect(res.status).toBe(200);
            expect(res.text).toContain("37.77");
        });
    });

    describe("WAREHOUSE sigue trabajando, y lo que recibe de vuelta no lleva coste", () => {
        it("POST /purchase-orders/:id/receipts: recibe y la orden devuelta no trae `unitPrice`", async () => {
            const orden = await como(cookieAdmin).get(`/purchase-orders/${ordenId}`);
            const linea = orden.body.data.items.find((i: { productName: string }) => i.productName === "Taladro");

            const res = await como(cookies.WAREHOUSE).post(`/purchase-orders/${ordenId}/receipts`, { items: [{ itemId: linea.id, quantity: 1 }] });

            expect(res.status).toBe(201);
            const recibida = ordenCompraSchema.parse(res.body.data);
            expect(recibida.status).toBe("PARTIALLY_RECEIVED");
            expect(recibida.items.find((i) => i.productName === "Taladro")!.receivedQuantity).toBe(1);
            expect(claves(res.body)).toEqual([]);
            // Y la recepción hizo lo suyo: el stock subió y el coste medio se recalculó (dato de ADMIN).
            const producto = await prisma.product.findUniqueOrThrow({ where: { id: taladroId } });
            expect(producto.stock).toBe(2);
        });

        it("abrir, contar y cerrar un conteo: ninguna respuesta del flujo lleva coste", async () => {
            const abierto = await como(cookies.WAREHOUSE).post("/inventory-counts", {});
            expect(abierto.status).toBe(201);
            conteoSchema.parse(abierto.body.data);
            const id = abierto.body.data.id as string;

            const anotado = await como(cookies.WAREHOUSE).patch(`/inventory-counts/${id}/lines`, { items: [{ productId: taladroId, countedQuantity: 5 }] });
            expect(anotado.status).toBe(200);
            expect(anotado.body.data[0]).toMatchObject({ expectedQuantity: 2, countedQuantity: 5, difference: 3 });

            const cerrado = await como(cookies.WAREHOUSE).post(`/inventory-counts/${id}/close`);
            expect(cerrado.status).toBe(200);
            expect(conteoSchema.parse(cerrado.body.data).status).toBe("CLOSED");

            for (const respuesta of [abierto, anotado, cerrado]) expect(claves(respuesta.body)).toEqual([]);
            // El cierre ajustó el stock: 2 → 5.
            expect((await prisma.product.findUniqueOrThrow({ where: { id: taladroId } })).stock).toBe(5);
        });

        it("cancelar un conteo tampoco devuelve importes", async () => {
            const abierto = await como(cookies.WAREHOUSE).post("/inventory-counts", {});
            expect(abierto.status).toBe(201);

            const res = await como(cookies.WAREHOUSE).post(`/inventory-counts/${abierto.body.data.id}/cancel`);

            expect(res.status).toBe(200);
            expect(res.body.data.status).toBe("CANCELLED");
            expect(claves(res.body)).toEqual([]);
        });
    });
});

/**
 * AUD-025 — lo mismo para las **ventas**: cada línea guarda `unitCost`, el coste congelado al
 * enviar, y salía en el JSON de todos los roles aunque el contrato no lo declara. Se quita para
 * **todos**, ADMIN incluido: el margen realizado lo sirve `/reports`, no la orden.
 *
 * `unitPrice` **sí** viaja: es el precio de venta, y «el precio de venta, de todos». Por eso aquí
 * no se barre `unitPrice` y sí el resto de `CLAVES_DE_COSTE`. Y como Zod descarta lo que el
 * contrato no declara, `parse` no atrapa una clave de más: se comparan las claves de la línea
 * con las del esquema, una a una.
 */
const CLAVES_DE_COSTE_EN_VENTAS = CLAVES_DE_COSTE.filter((k) => k !== "unitPrice");
const clavesDeCosteEnVentas = (cuerpo: unknown) => CLAVES_DE_COSTE_EN_VENTAS.filter((k) => JSON.stringify(cuerpo).includes(`"${k}"`));
const CLAVES_DE_LINEA = Object.keys(itemOrdenVentaSchema.shape).sort();
/** El coste del martillo en el escenario: distinto de todo lo demás, para buscarlo en el cuerpo. */
const COSTE_DEL_MARTILLO = "61.23";

describe("Las ventas no devuelven el coste de la línea, a nadie (AUD-025)", () => {
    const ROLES = ["ADMIN", ...ROLES_SIN_COSTE] as const;
    const cookies = {} as Record<(typeof ROLES)[number], string>;
    let martilloId: string;
    let enviadaId: string;
    let pendienteId: string;

    const como = (cookie: string) => ({
        get: (ruta: string) => request(app).get(`${API}${ruta}`).set("Cookie", cookie),
        post: (ruta: string, cuerpo?: object) => request(app).post(`${API}${ruta}`).set("Cookie", cookie).send(cuerpo),
    });

    const pedir = async () => {
        const res = await como(cookies.ADMIN).post("/sale-orders", {
            customerName: "Cliente",
            items: [{ productId: martilloId, productName: "Martillo", quantity: 2, unitPrice: 99.5 }],
        });
        expect(res.status).toBe(201);
        return res.body.data.id as string;
    };

    /** La orden valida contra el contrato y **ninguna** línea tiene más claves que las suyas. */
    const sinCoste = (cuerpo: unknown, orden: unknown) => {
        const { items } = ordenVentaSchema.parse(orden);
        expect(items.length).toBeGreaterThan(0);
        for (const linea of (orden as { items: object[] }).items) {
            expect(linea).not.toHaveProperty("unitCost");
            expect(Object.keys(linea).sort()).toEqual(CLAVES_DE_LINEA);
        }
        expect(clavesDeCosteEnVentas(cuerpo)).toEqual([]);
        expect(JSON.stringify(cuerpo)).not.toContain(COSTE_DEL_MARTILLO);
    };

    beforeAll(async () => {
        await cleanDb();
        for (const rol of ROLES) {
            cookies[rol] = getAuthCookie((await createUser({ email: `aud25_${rol.toLowerCase()}@example.com`, role: rol })).id);
        }
        martilloId = (await crearProducto({ data: { name: "Martillo", sku: "MAR-1", price: 99.5, costPrice: COSTE_DEL_MARTILLO, stock: 50 } })).id;

        // Una enviada (con el coste ya congelado en la base) y otra pendiente.
        enviadaId = await pedir();
        expect((await como(cookies.ADMIN).post(`/sale-orders/${enviadaId}/ship`)).status).toBe(200);
        pendienteId = await pedir();
        const guardada = await prisma.saleOrderItem.findFirstOrThrow({ where: { saleOrderId: enviadaId } });
        // Sin esto el test no probaría nada: el dato tiene que estar en la fila para que pueda fugarse.
        expect(guardada.unitCost?.toString()).toBe(COSTE_DEL_MARTILLO);
    });

    afterAll(async () => {
        await cleanDb();
    });

    describe.each(ROLES)("%s", (rol) => {
        it("GET /sale-orders: valida contra el contrato y ninguna línea trae `unitCost`", async () => {
            const res = await como(cookies[rol]).get("/sale-orders");

            expect(res.status).toBe(200);
            const { data } = paginadoSchema(ordenVentaSchema).parse(res.body.data);
            expect(data.map((o) => o.id).sort()).toEqual([enviadaId, pendienteId].sort());
            for (const orden of res.body.data.data) sinCoste(res.body, orden);
            // El precio de venta sí, para todos.
            expect(data[0]!.items[0]!.unitPrice).toBeDefined();
        });

        it("GET /sale-orders/:id: el detalle de una enviada tampoco", async () => {
            const res = await como(cookies[rol]).get(`/sale-orders/${enviadaId}`);

            expect(res.status).toBe(200);
            sinCoste(res.body, res.body.data);
            expect(res.body.data.items[0]).toMatchObject({ unitPrice: "99.5", quantity: 2, subtotal: "199.00" });
        });
    });

    it.each(["ADMIN", "WAREHOUSE"] as const)("POST /sale-orders/:id/ship como %s: la orden enviada que devuelve no lleva `unitCost`", async (rol) => {
        const id = await pedir();

        const res = await como(cookies[rol]).post(`/sale-orders/${id}/ship`);

        expect(res.status).toBe(200);
        expect(res.body.data.status).toBe("SHIPPED");
        sinCoste(res.body, res.body.data);
        // Y el coste sí se congeló: lo que se quita es de la respuesta, no del dato.
        const guardada = await prisma.saleOrderItem.findFirstOrThrow({ where: { saleOrderId: id } });
        expect(guardada.unitCost?.toString()).toBe(COSTE_DEL_MARTILLO);
    });

    it.each(["ADMIN", "SELLER"] as const)("POST /sale-orders/counter como %s: la venta devuelta no lleva `unitCost`", async (rol) => {
        const res = await como(cookies[rol]).post("/sale-orders/counter", { items: [{ productId: martilloId, quantity: 1 }] });

        expect(res.status).toBe(201);
        expect(res.body.data.status).toBe("SHIPPED");
        sinCoste(res.body, res.body.data);
        const guardada = await prisma.saleOrderItem.findFirstOrThrow({ where: { saleOrderId: res.body.data.id } });
        expect(guardada.unitCost?.toString()).toBe(COSTE_DEL_MARTILLO);
    });

    it("el margen realizado sigue saliendo de `/reports`, para ADMIN", async () => {
        const res = await como(cookies.ADMIN).get("/reports");

        expect(res.status).toBe(200);
        // El coste de las ventas enviadas (61,23 la unidad) sigue en el informe: solo salió de las órdenes.
        expect(res.body.data.margin.cost).toBeGreaterThan(0);
    });
});
