import request from "supertest";
import app from "@/app";
import { prisma } from "@/shared/lib/prisma";
import {
    historialCosteDeProductoSchema,
    movimientosDeProductoSchema,
    paginadoSchema,
    productoConDisponibleSchema,
    resumenReporteSchema,
} from "@/contratos/api";
import { cleanDb, createUser, getAuthCookie, crearProducto } from "./helpers";

jest.mock("@/shared/lib/nodemailer", () => ({
    sendVerificationEmail: jest.fn().mockResolvedValue(undefined),
    sendPasswordResetEmail: jest.fn().mockResolvedValue(undefined),
    sendLowStockAlertEmail: jest.fn().mockResolvedValue(undefined),
    transporter: { sendMail: jest.fn() },
}));

/**
 * AUD-023 — «el coste es del ADMIN; el precio de venta, de todos».
 *
 * El coste medio del producto (`costPrice`), su historial y el aviso «N productos sin coste» solo
 * le llegan a ADMIN. Para los demás la clave **no existe**: ni `null`, que se leería como «sin
 * coste conocido», ni cero. Se comprueba contra el contrato —la respuesta tiene que validar— y
 * mirando el JSON entero, porque `costPrice` también viaja anidado (`product` de los movimientos).
 */

const PRODUCTOS = "/api/v1/products";
const ROLES_SIN_COSTE = ["WAREHOUSE", "USER", "SELLER"] as const;

describe("El coste, solo para ADMIN (AUD-023)", () => {
    let productoId: string;
    let cookieAdmin: string;
    const cookies = {} as Record<(typeof ROLES_SIN_COSTE)[number], string>;

    beforeAll(async () => {
        await cleanDb();
        cookieAdmin = getAuthCookie((await createUser({ email: "coste_admin@example.com", role: "ADMIN" })).id);
        for (const rol of ROLES_SIN_COSTE) {
            cookies[rol] = getAuthCookie((await createUser({ email: `coste_${rol.toLowerCase()}@example.com`, role: rol })).id);
        }

        const producto = await crearProducto({
            data: { name: "Taladro", sku: "TAL-1", price: 80, costPrice: "52.5", stock: 10 },
        });
        productoId = producto.id;
        // Un producto con stock y sin coste: el que cuenta el aviso.
        await crearProducto({ data: { name: "Sin coste", sku: "SC-1", price: 5, stock: 3 } });
        await prisma.costHistory.create({ data: { productId: productoId, oldCost: null, newCost: "52.5", source: "MANUAL" } });
    });

    afterAll(async () => {
        await cleanDb();
    });

    /** Si `costPrice` aparece en cualquier punto del cuerpo, sea cual sea su valor. */
    const llevaCoste = (cuerpo: unknown) => JSON.stringify(cuerpo).includes('"costPrice"');

    describe.each(ROLES_SIN_COSTE)("%s", (rol) => {
        it("GET /products: valida contra el contrato y ningún producto trae `costPrice`", async () => {
            const res = await request(app).get(PRODUCTOS).set("Cookie", cookies[rol]);

            expect(res.status).toBe(200);
            const datos = paginadoSchema(productoConDisponibleSchema).parse(res.body.data);
            expect(datos.data).toHaveLength(2);
            for (const p of res.body.data.data) expect(p).not.toHaveProperty("costPrice");
            expect(llevaCoste(res.body)).toBe(false);
        });

        it("GET /products/:id: el precio de venta sí, el coste no", async () => {
            const res = await request(app).get(`${PRODUCTOS}/${productoId}`).set("Cookie", cookies[rol]);

            expect(res.status).toBe(200);
            const p = productoConDisponibleSchema.parse(res.body.data);
            expect(p.price).toBe("80");
            expect(res.body.data).not.toHaveProperty("costPrice");
        });

        it("GET /products/lookup: la búsqueda por código tampoco lo trae", async () => {
            const res = await request(app).get(`${PRODUCTOS}/lookup?code=TAL-1`).set("Cookie", cookies[rol]);

            expect(res.status).toBe(200);
            expect(res.body.data.name).toBe("Taladro");
            expect(llevaCoste(res.body)).toBe(false);
        });

        it("GET /products/:id/movements: el `product` de la cabecera, sin coste", async () => {
            const res = await request(app).get(`${PRODUCTOS}/${productoId}/movements`).set("Cookie", cookies[rol]);

            expect(res.status).toBe(200);
            movimientosDeProductoSchema.parse(res.body.data);
            expect(llevaCoste(res.body)).toBe(false);
        });

        it("GET /products/:id/price-history: el `product` de la cabecera, sin coste", async () => {
            const res = await request(app).get(`${PRODUCTOS}/${productoId}/price-history`).set("Cookie", cookies[rol]);

            expect(res.status).toBe(200);
            // El `product` de esta ruta es la fila cruda, sin categoría ni etiquetas: no es el del contrato.
            expect(res.body.data.product.name).toBe("Taladro");
            expect(llevaCoste(res.body)).toBe(false);
        });

        it("GET /products/:id/cost-history: 403, y el historial no sale", async () => {
            const res = await request(app).get(`${PRODUCTOS}/${productoId}/cost-history`).set("Cookie", cookies[rol]);

            expect(res.status).toBe(403);
            expect(res.body.code).toBe("FORBIDDEN");
            expect(JSON.stringify(res.body)).not.toContain("52.5");
        });

        it("`?withoutCost=true` es del ADMIN: pedirlo no deja descubrir qué productos no tienen coste", async () => {
            const res = await request(app).get(`${PRODUCTOS}?withoutCost=true`).set("Cookie", cookies[rol]);

            expect(res.status).toBe(403);
            expect(res.body.code).toBe("FORBIDDEN");
        });

        it("GET /reports: el aviso «sin coste» no viene, ni a cero", async () => {
            const res = await request(app).get("/api/v1/reports").set("Cookie", cookies[rol]);

            expect(res.status).toBe(200);
            const datos = resumenReporteSchema.parse(res.body.data);
            expect(datos.totals.totalProducts).toBe(2);
            expect(res.body.data.totals).not.toHaveProperty("productsWithoutCost");
        });

        it("GET /products/export: el CSV no lleva columna de coste", async () => {
            const res = await request(app).get(`${PRODUCTOS}/export?format=csv`).set("Cookie", cookies[rol]);

            expect(res.status).toBe(200);
            const cabecera = res.text.replace(/^﻿/, "").split("\n")[0]!;
            expect(cabecera.toLowerCase()).not.toContain("cost");
        });
    });

    it("WAREHOUSE mueve stock y el producto que recibe de vuelta no lleva el coste", async () => {
        const res = await request(app)
            .post(`${PRODUCTOS}/${productoId}/movements`)
            .set("Cookie", cookies.WAREHOUSE)
            .send({ type: "IN", quantity: 1, reason: "Reposición" });

        expect(res.status).toBe(201);
        expect(res.body.data.stock).toBe(11);
        expect(llevaCoste(res.body)).toBe(false);
    });

    describe("ADMIN", () => {
        it("GET /products y /products/:id traen `costPrice`, con su valor y `null` si se desconoce", async () => {
            const lista = await request(app).get(PRODUCTOS).set("Cookie", cookieAdmin);
            const ficha = await request(app).get(`${PRODUCTOS}/${productoId}`).set("Cookie", cookieAdmin);

            expect(lista.status).toBe(200);
            paginadoSchema(productoConDisponibleSchema).parse(lista.body.data);
            const porNombre = Object.fromEntries(lista.body.data.data.map((p: { name: string; costPrice: unknown }) => [p.name, p.costPrice]));
            expect(porNombre).toEqual({ Taladro: "52.5", "Sin coste": null });
            expect(productoConDisponibleSchema.parse(ficha.body.data).costPrice).toBe("52.5");
        });

        it("lookup, movimientos y precios también lo traen", async () => {
            const [lookup, movimientos, precios] = await Promise.all([
                request(app).get(`${PRODUCTOS}/lookup?code=TAL-1`).set("Cookie", cookieAdmin),
                request(app).get(`${PRODUCTOS}/${productoId}/movements`).set("Cookie", cookieAdmin),
                request(app).get(`${PRODUCTOS}/${productoId}/price-history`).set("Cookie", cookieAdmin),
            ]);

            expect(lookup.body.data.costPrice).toBe("52.5");
            expect(movimientosDeProductoSchema.parse(movimientos.body.data).product.costPrice).toBe("52.5");
            expect(precios.body.data.product.costPrice).toBe("52.5");
        });

        it("GET /products/:id/cost-history: 200, con el historial", async () => {
            const res = await request(app).get(`${PRODUCTOS}/${productoId}/cost-history`).set("Cookie", cookieAdmin);

            expect(res.status).toBe(200);
            const datos = historialCosteDeProductoSchema.parse(res.body.data);
            expect(datos.history.map((h) => h.newCost)).toEqual(["52.5"]);
        });

        it("`?withoutCost=true` devuelve solo el producto con stock y sin coste", async () => {
            const res = await request(app).get(`${PRODUCTOS}?withoutCost=true`).set("Cookie", cookieAdmin);

            expect(res.status).toBe(200);
            expect(res.body.data.data.map((p: { name: string }) => p.name)).toEqual(["Sin coste"]);
        });

        it("GET /reports: el aviso «sin coste» sí viene", async () => {
            const res = await request(app).get("/api/v1/reports").set("Cookie", cookieAdmin);

            expect(res.status).toBe(200);
            expect(resumenReporteSchema.parse(res.body.data).totals.productsWithoutCost).toBe(1);
        });

        it("crear y editar siguen devolviendo el coste: el formulario lo necesita", async () => {
            const res = await request(app).put(`${PRODUCTOS}/${productoId}`).set("Cookie", cookieAdmin).send({ costPrice: "60" });

            expect(res.status).toBe(200);
            expect(res.body.data.costPrice).toBe("60");
        });
    });
});
