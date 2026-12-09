import { prisma } from "@/shared/lib/prisma";
import { Prisma } from "@/generated/prisma/client";
import { HttpError } from "@/shared/lib/httpError";
import { parsePagination } from "@/shared/lib/pagination";
import { almacenDelFiltro } from "@/shared/lib/almacenes";
import { aDia, diasDeAvisoDeCaducidad, diasHasta, hoyDelNegocio } from "@/shared/lib/lotes";
import { DIAS_DE_AVISO_DE_CADUCIDAD_MAXIMOS, type Caducidad, type InformeDeCaducidades } from "@/contratos/api";

/**
 * T5-15 — el informe de caducidades: lo que **ya ha caducado** y sigue en el almacén, y lo que
 * caduca de hoy a dentro de `days` días, con su valor a coste.
 *
 * Una fila es lo que hay de un lote **en un almacén**: quien va a retirarlo necesita saber a qué
 * estantería ir. Los días se cuentan en la zona del negocio, como todo lo de los lotes, y los
 * dos extremos entran: con `days=7`, lo que vence hoy y lo que vence dentro de siete días.
 *
 * Paginado en la base (T4-15), con los totales calculados aparte sobre **todo** lo que cumple el
 * filtro: sumar la página que se ve daría una cifra que cambia al pasar de página.
 */

/** `days`, si viene: un entero entre 0 y el tope. Uno ilegible se rechaza, no se ignora. */
function diasDelFiltro(valor: unknown): number | undefined {
    if (valor === undefined || valor === "") return undefined;
    const dias = typeof valor === "string" && /^\d+$/.test(valor) ? Number(valor) : Number.NaN;
    if (!Number.isInteger(dias) || dias > DIAS_DE_AVISO_DE_CADUCIDAD_MAXIMOS) {
        const validos = `un entero entre 0 y ${DIAS_DE_AVISO_DE_CADUCIDAD_MAXIMOS}`;
        throw new HttpError(
            400,
            `El filtro «days» no admite el valor «${String(valor)}». Valores válidos: ${validos}.`,
            "INVALID_FILTER_VALUE",
            { campo: "days", valor: String(valor), validos },
        );
    }
    return dias;
}

/**
 * AUD-019 — `expired`, si viene: solo `true` (lo ya caducado). Cualquier otro valor se rechaza: un
 * `expired=false` ignorado parecería filtrar lo no caducado y enseñaría todo.
 */
function soloCaducadoDelFiltro(valor: unknown): boolean {
    if (valor === undefined || valor === "") return false;
    if (valor === "true") return true;
    throw new HttpError(
        400,
        `El filtro «expired» no admite el valor «${String(valor)}». Valores válidos: true.`,
        "INVALID_FILTER_VALUE",
        { campo: "expired", valor: String(valor), validos: "true" },
    );
}

interface Fila {
    lotId: string;
    code: string;
    expiresAt: Date;
    productId: string;
    productName: string;
    sku: string | null;
    warehouseId: string;
    warehouseName: string;
    stock: number;
    unitCost: number | null;
}

export const caducidadesService = {
    /**
     * AUD-024 — la valoración (`unitCost`, `costValue` y los importes del resumen) es coste, y
     * «el coste es del ADMIN». Sin `verCoste` esas claves **no existen** —ni `null`, ni cero— y
     * quedan lotes, cantidades y fechas. Lo decide el controlador, por el rol, y por defecto no se ve.
     */
    async informe(
        query: { days?: unknown; warehouseId?: unknown; expired?: unknown; page?: string; limit?: string },
        { verCoste = false }: { verCoste?: boolean } = {},
    ): Promise<InformeDeCaducidades> {
        const days = diasDelFiltro(query.days) ?? (await diasDeAvisoDeCaducidad());
        const soloCaducado = soloCaducadoDelFiltro(query.expired);
        const warehouseId = await almacenDelFiltro(query.warehouseId);
        const { page, limit, skip } = parsePagination(query, { defaultLimit: 50 });
        const hoy = await hoyDelNegocio();

        // Solo lo que hay: un lote agotado no deja fila en `stock_levels`. Y de todos los
        // productos, también los descatalogados: lo que caduca en la estantería caduca igual.
        const desde = Prisma.sql`
            FROM stock_levels sl
            JOIN lots l ON l.id = sl."lotId"
            JOIN products p ON p.id = sl."productId"
            JOIN warehouses w ON w.id = sl."warehouseId"
            WHERE sl.stock > 0 AND l."expiresAt" <= ${hoy}::date + ${days}::int
              ${warehouseId ? Prisma.sql`AND sl."warehouseId" = ${warehouseId}` : Prisma.empty}`;
        const caducado = Prisma.sql`l."expiresAt" < ${hoy}::date`;
        // AUD-019 — el filtro recorta la lista y su `meta`, no el resumen (ver el contrato).
        const deLaLista = soloCaducado ? Prisma.sql`AND ${caducado}` : Prisma.empty;

        const [filas, [totales]] = await Promise.all([
            prisma.$queryRaw<Fila[]>`
                SELECT l.id AS "lotId", l.code, l."expiresAt", p.id AS "productId", p.name AS "productName", p.sku,
                       w.id AS "warehouseId", w.name AS "warehouseName", sl.stock, p."costPrice"::float8 AS "unitCost"
                ${desde} ${deLaLista}
                ORDER BY l."expiresAt", p.name, l.code, w.name, sl.id
                LIMIT ${limit} OFFSET ${skip}`,
            prisma.$queryRaw<Array<{ total: number } & InformeDeCaducidades["summary"]>>`
                SELECT COUNT(*) FILTER (WHERE TRUE ${deLaLista})::int AS total,
                       COUNT(*) FILTER (WHERE ${caducado})::int AS "expiredCount",
                       COUNT(*) FILTER (WHERE NOT ${caducado})::int AS "expiringCount",
                       COALESCE(SUM(sl.stock) FILTER (WHERE ${caducado}), 0)::int AS "expiredUnits",
                       COALESCE(SUM(sl.stock * p."costPrice") FILTER (WHERE ${caducado}), 0)::float8 AS "expiredCostValue",
                       COALESCE(SUM(sl.stock) FILTER (WHERE NOT ${caducado}), 0)::int AS "expiringUnits",
                       COALESCE(SUM(sl.stock * p."costPrice") FILTER (WHERE NOT ${caducado}), 0)::float8 AS "expiringCostValue",
                       COALESCE(SUM(sl.stock) FILTER (WHERE p."costPrice" IS NULL), 0)::int AS "unitsWithoutCost"
                ${desde}`,
        ]);
        const { total, ...summary } = totales!;

        const data: Caducidad[] = filas.map(({ unitCost, ...f }) => {
            const expiresAt = aDia(f.expiresAt);
            const daysLeft = diasHasta(expiresAt, hoy);
            return {
                ...f,
                expiresAt,
                daysLeft,
                expired: daysLeft < 0,
                ...(verCoste && {
                    unitCost,
                    // Redondeado a céntimos: es un importe que se lee, no uno con el que se sigue operando.
                    costValue: unitCost === null ? null : Math.round(f.stock * unitCost * 100) / 100,
                }),
            };
        });

        const { expiredCostValue, expiringCostValue, unitsWithoutCost, ...cifras } = summary;

        return {
            today: hoy,
            days,
            summary: {
                ...cifras,
                ...(verCoste && {
                    expiredCostValue: Math.round(expiredCostValue! * 100) / 100,
                    expiringCostValue: Math.round(expiringCostValue! * 100) / 100,
                    unitsWithoutCost,
                }),
            },
            data,
            meta: { total, page, limit, totalPages: Math.ceil(total / limit) },
        };
    },
};
