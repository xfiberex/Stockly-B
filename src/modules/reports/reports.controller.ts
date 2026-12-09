import { Request, Response, NextFunction } from "express";
import PDFDocument from "pdfkit";
import { reportsService } from "./reports.service";
import { abcService } from "./reports.abc";
import { caducidadesService } from "./reports.caducidades";
import { renderPeriodReportPdf, renderReportPdf } from "./reports.pdf";
import { enviarExportacion } from "@/shared/lib/exportacion";
import { settingsService } from "@/modules/settings/settings.service";

export const reportsController = {
    async getSummary(req: Request, res: Response, next: NextFunction): Promise<void> {
        try {
            // AUD-009 — los importes, solo para ADMIN; también en el PDF.
            const summary = await reportsService.getSummary({ conImportes: req.userRole === "ADMIN" });
            const format = (req.query.format as string | undefined) ?? "json";

            if (format === "pdf") {
                const generatedAt = new Date().toLocaleString("es-MX", { dateStyle: "long", timeStyle: "short" });
                // Antes de escribir la cabecera: un error después de empezar el PDF ya no
                // puede ser una respuesta JSON.
                const moneda = await settingsService.moneda();

                const doc = new PDFDocument({ margin: 40, size: "A4", bufferPages: true });
                res.setHeader("Content-Type", "application/pdf");
                res.setHeader("Content-Disposition", "attachment; filename=reporte-stockly.pdf");
                doc.pipe(res);

                renderReportPdf(doc, summary, generatedAt, moneda);

                doc.end();
                return;
            }

            res.json({ success: true, message: "Reporte generado exitosamente", data: summary });
        } catch (error) {
            next(error);
        }
    },

    /**
     * T5-09 — ventas y compras de un periodo. `format=csv` exporta el desglose por producto
     * completo; `format=pdf`, el informe como se ve en pantalla.
     */
    async getPeriod(req: Request, res: Response, next: NextFunction): Promise<void> {
        try {
            const format = (req.query.format as string | undefined) ?? "json";
            // AUD-015 — los importes, solo para ADMIN (la regla de AUD-009), en los tres formatos.
            const conImportes = req.userRole === "ADMIN";

            if (format === "csv") {
                const { periodo, filas } = await reportsService.getPeriodProducts(req.query);
                await enviarExportacion(res, {
                    formato: "csv",
                    nombreArchivo: `informe-${periodo.from}-${periodo.to}`,
                    mensaje: "Informe por periodo exportado",
                    total: filas.length,
                    lotes: (async function* () {
                        // Sin importes, las columnas no se ponen vacías: no van.
                        yield filas.map((f) => ({
                            productName: f.name,
                            productSku: f.sku ?? "",
                            category: f.category ?? "",
                            salesUnits: f.salesUnits,
                            ...(conImportes && { salesRevenue: f.salesRevenue }),
                            purchaseUnits: f.purchaseUnits,
                            ...(conImportes && { purchaseAmount: f.purchaseAmount }),
                        }));
                    })(),
                });
                return;
            }

            const informe = await reportsService.getPeriod(req.query, { conImportes });

            if (format === "pdf") {
                const generatedAt = new Date().toLocaleString("es-MX", {
                    dateStyle: "long",
                    timeStyle: "short",
                    timeZone: informe.timezone,
                });
                const moneda = await settingsService.moneda();

                const doc = new PDFDocument({ margin: 40, size: "A4", bufferPages: true });
                res.setHeader("Content-Type", "application/pdf");
                res.setHeader("Content-Disposition", `attachment; filename=informe-${informe.from}-${informe.to}.pdf`);
                doc.pipe(res);

                renderPeriodReportPdf(doc, informe, generatedAt, moneda);

                doc.end();
                return;
            }

            res.json({ success: true, message: "Informe por periodo generado", data: informe });
        } catch (error) {
            next(error);
        }
    },

    /** T5-10 — el periodo de la clasificación ABC y cuántos productos hay en cada clase. */
    async getAbc(_req: Request, res: Response, next: NextFunction): Promise<void> {
        try {
            const resumen = await abcService.resumen();
            res.json({ success: true, message: "Clasificación ABC obtenida", data: resumen });
        } catch (error) {
            next(error);
        }
    },

    /** T5-15 — lo caducado y lo que caduca en los próximos `days` días, con su valor a coste. */
    /** AUD-010 — lo de «Necesita atención» del panel, en una sola petición. */
    async getAttention(_req: Request, res: Response, next: NextFunction): Promise<void> {
        try {
            const atencion = await reportsService.getAttention();
            res.json({ success: true, message: "Lo que necesita atención hoy", data: atencion });
        } catch (error) {
            next(error);
        }
    },

    async getExpiring(req: Request, res: Response, next: NextFunction): Promise<void> {
        try {
            const informe = await caducidadesService.informe(req.query as Record<string, string>, { verCoste: req.userRole === "ADMIN" });
            res.json({ success: true, message: "Informe de caducidades obtenido", data: informe });
        } catch (error) {
            next(error);
        }
    },
};
