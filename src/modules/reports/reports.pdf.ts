import type { PeriodReport, ReportSummary } from "./reports.service";
import { formatearImporte } from "@/shared/lib/moneda";
// T6-07 — la paleta, los márgenes y el recorte de texto son de todos los PDF en A4.
import { ACCENT, BODY, CONTENT_W, CRIT, FAINT, INK, LINE, MARGIN, MUTED, bottom, fitText, hairline, type Doc } from "@/shared/lib/pdf";

// ─── Formato ──────────────────────────────────────────────────────────────
/**
 * T6-03 — los dos formatos de importe de un informe, con la moneda del negocio ya puesta. Se
 * crean una vez por documento: el símbolo es un ajuste, no una constante del módulo.
 */
function formatosDeImporte(moneda: string) {
    return {
        money: (n: number) => formatearImporte(n, moneda),
        /** Sin céntimos, para un KPI. */
        moneyShort: (n: number) => formatearImporte(n, moneda, { decimales: 0 }),
    };
}
const int = (n: number) => n.toLocaleString("es-MX");
/** T5-02 — sin ventas no hay porcentaje: se dice «—», no «0.0%». */
const pct = (n: number | null) => (n === null ? "—" : `${n.toFixed(1)}%`);

// ─── Modelo de celda / tabla ────────────────────────────────────────────────
interface Cell {
    text: string;
    sub?: string; // segunda línea atenuada (p.ej. el SKU)
    color?: string;
    bold?: boolean;
    mono?: boolean;
    align?: "left" | "right";
}
type RawCell = string | Cell;
interface Column {
    header: string;
    width: number;
    align?: "left" | "right";
}
interface Row {
    cells: RawCell[];
    topRule?: boolean; // línea superior más marcada (fila de totales)
}

const cell = (c: RawCell): Cell => (typeof c === "string" ? { text: c } : c);

function ensureSpace(doc: Doc, y: number, needed: number): number {
    if (y + needed > bottom(doc)) {
        doc.addPage();
        return MARGIN;
    }
    return y;
}

// ─── Cabecera ────────────────────────────────────────────────────────────────
function drawHeader(
    doc: Doc,
    generatedAt: string,
    titulo = "Reporte de Inventario",
    subtitulo = "Análisis completo del inventario",
): number {
    const x = MARGIN;
    const top = MARGIN;

    doc.font("Helvetica-Bold").fontSize(14).fillColor(ACCENT).text("Stockly", x, top, { lineBreak: false });
    doc.font("Helvetica").fontSize(8.5).fillColor(FAINT)
        .text(`Generado el ${generatedAt}`, x, top + 2, { width: CONTENT_W, align: "right", lineBreak: false });

    const titleY = top + 26;
    doc.font("Helvetica-Bold").fontSize(19).fillColor(INK).text(titulo, x, titleY, { lineBreak: false });
    doc.font("Helvetica").fontSize(9.5).fillColor(MUTED).text(subtitulo, x, titleY + 24, { lineBreak: false });

    const ruleY = titleY + 40;
    hairline(doc, ruleY);
    return ruleY + 20;
}

// ─── Título de sección ─────────────────────────────────────────────────────
function sectionHeading(doc: Doc, text: string, y: number, sub?: string): number {
    doc.font("Helvetica-Bold").fontSize(12).fillColor(INK).text(text, MARGIN, y, { lineBreak: false });
    let yy = y + 17;
    if (sub) {
        doc.font("Helvetica").fontSize(8).fillColor(MUTED).text(sub, MARGIN, yy, { lineBreak: false });
        yy += 12;
    }
    hairline(doc, yy);
    return yy + 12;
}

// ─── KPIs: fila plana, sin tarjetas ─────────────────────────────────────────
interface Kpi {
    label: string;
    value: string;
}
function drawKpis(doc: Doc, cards: Kpi[], y: number): number {
    const colW = CONTENT_W / cards.length;
    cards.forEach((c, i) => {
        const cx = MARGIN + i * colW;
        const w = colW - 12;
        doc.font("Helvetica").fontSize(7).fillColor(MUTED);
        doc.text(fitText(doc, c.label.toUpperCase(), w), cx, y, { width: w, characterSpacing: 0.4, lineBreak: false });
        doc.font("Helvetica-Bold").fontSize(16).fillColor(INK);
        doc.text(fitText(doc, c.value, w), cx, y + 12, { width: w, lineBreak: false });
    });
    return y + 34;
}

// ─── Celda ───────────────────────────────────────────────────────────────────
function drawCell(doc: Doc, c: Cell, x: number, y: number, w: number, rowH: number, defaultAlign: "left" | "right") {
    const align = c.align ?? defaultAlign;
    const innerX = x + 8;
    const innerW = w - 16;
    const hasSub = !!c.sub;
    const mainY = hasSub ? y + 5 : y + (rowH - 9) / 2;

    doc.font(c.bold ? "Helvetica-Bold" : c.mono ? "Courier" : "Helvetica").fontSize(9).fillColor(c.color ?? BODY);
    doc.text(fitText(doc, c.text, innerW), innerX, mainY, { width: innerW, align, lineBreak: false });
    if (hasSub) {
        doc.font("Courier").fontSize(7).fillColor(MUTED);
        doc.text(fitText(doc, c.sub as string, innerW), innerX, mainY + 10.5, { width: innerW, align, lineBreak: false });
    }
}

// ─── Tabla: encabezado subrayado, sin relleno ni cebra ──────────────────────
function drawTable(doc: Doc, columns: Column[], rows: Row[], y: number, rowH: number): number {
    const x = MARGIN;
    const totalW = columns.reduce((s, c) => s + c.width, 0);

    const drawTableHeader = (yy: number): number => {
        let cx = x;
        for (const col of columns) {
            const cw = col.width - 16;
            doc.font("Helvetica-Bold").fontSize(7).fillColor(MUTED);
            doc.text(fitText(doc, col.header.toUpperCase(), cw), cx + 8, yy + 2, {
                width: cw,
                align: col.align ?? "left",
                characterSpacing: 0.3,
                lineBreak: false,
            });
            cx += col.width;
        }
        const ry = yy + 15;
        doc.moveTo(x, ry).lineTo(x + totalW, ry).lineWidth(0.75).strokeColor(LINE).stroke();
        return ry + 6;
    };

    y = drawTableHeader(y);

    rows.forEach((row) => {
        if (y + rowH > bottom(doc)) {
            doc.addPage();
            y = MARGIN;
            y = drawTableHeader(y);
        }
        if (row.topRule) {
            doc.moveTo(x, y).lineTo(x + totalW, y).lineWidth(0.75).strokeColor(LINE).stroke();
            y += 6;
        }
        let cx = x;
        for (let ci = 0; ci < columns.length; ci++) {
            drawCell(doc, cell(row.cells[ci] ?? ""), cx, y, columns[ci].width, rowH, columns[ci].align ?? "left");
            cx += columns[ci].width;
        }
        y += rowH;
    });

    return y;
}

// ─── Pie con numeración ─────────────────────────────────────────────────────
function drawFooters(doc: Doc, pie = "Stockly · Reporte de Inventario") {
    const range = doc.bufferedPageRange();
    for (let i = range.start; i < range.start + range.count; i++) {
        doc.switchToPage(i);
        // El pie va en la zona de margen inferior; sin esto pdfkit añade una
        // página en blanco por cada pie al creer que el texto no cabe.
        const savedBottom = doc.page.margins.bottom;
        doc.page.margins.bottom = 0;

        const fy = doc.page.height - 32;
        hairline(doc, fy - 7);
        doc.font("Helvetica").fontSize(8).fillColor(FAINT)
            .text(pie, MARGIN, fy, { lineBreak: false });
        doc.font("Helvetica").fontSize(8).fillColor(FAINT)
            .text(`Página ${i - range.start + 1} de ${range.count}`, MARGIN, fy, { width: CONTENT_W, align: "right", lineBreak: false });

        doc.page.margins.bottom = savedBottom;
    }
}

// ─── Punto de entrada ───────────────────────────────────────────────────────
export function renderReportPdf(doc: Doc, summary: ReportSummary, generatedAt: string, moneda: string) {
    const { money, moneyShort } = formatosDeImporte(moneda);
    let y = drawHeader(doc, generatedAt);

    // AUD-009 — los importes solo vienen para ADMIN: sin ellos, el PDF es el de las unidades.
    const { totals, margin } = summary;
    const importes =
        totals.inventoryValue !== undefined && totals.inventoryCostValue !== undefined && totals.potentialMargin !== undefined && margin
            ? { inventoryValue: totals.inventoryValue, inventoryCostValue: totals.inventoryCostValue, potentialMargin: totals.potentialMargin, margin }
            : null;

    // Resumen general
    y = sectionHeading(doc, "Resumen general", y);
    y = drawKpis(
        doc,
        [
            { label: "Total productos", value: int(totals.totalProducts) },
            { label: "Productos activos", value: int(totals.activeProducts) },
            { label: "Bajo stock", value: int(totals.lowStockCount) },
            // T5-02 — «a precio de venta», con su nombre: sin él se leía como lo invertido.
            importes
                ? { label: "Valor a precio de venta", value: moneyShort(importes.inventoryValue) }
                : { label: "Categorías", value: int(totals.categoryCount) },
        ],
        y,
    );
    y += 10;
    if (importes) {
        y = drawKpis(
            doc,
            [
                { label: "Valor a coste", value: moneyShort(importes.inventoryCostValue) },
                { label: "Margen potencial", value: moneyShort(importes.potentialMargin) },
                { label: `Margen ${importes.margin.days} días`, value: moneyShort(importes.margin.margin) },
                { label: "% margen realizado", value: pct(importes.margin.marginPercent) },
            ],
            y,
        );
    }
    if (importes && (totals.productsWithoutCost ?? 0) > 0) {
        doc.font("Helvetica").fontSize(8).fillColor(MUTED).text(
            `${int(totals.productsWithoutCost ?? 0)} productos con stock no tienen coste: no suman ni al valor a coste ni al margen potencial.`,
            MARGIN, y, { width: CONTENT_W, lineBreak: false },
        );
        y += 12;
    }
    y += 10;

    // Stock por categoría
    if (summary.stockByCategory.length > 0) {
        y = ensureSpace(doc, y, 90);
        y = sectionHeading(doc, "Stock por categoría", y);
        // Con importes, por valor y con su parte del valor; sin ellos, por unidades y su parte.
        const medida = (c: { stock: number; value?: number }) => (importes ? Number(c.value ?? 0) : c.stock);
        const cats = [...summary.stockByCategory].sort((a, b) => medida(b) - medida(a));
        const totalMedida = cats.reduce((s, c) => s + medida(c), 0);
        const totalUnits = cats.reduce((s, c) => s + c.stock, 0);
        const parte = (c: { stock: number; value?: number }) =>
            totalMedida > 0 ? `${((medida(c) / totalMedida) * 100).toFixed(1)}%` : "—";
        const rows: Row[] = cats.map((c) => ({
            cells: [
                c.name,
                { text: int(c.stock), align: "right", color: importes ? MUTED : INK },
                ...(importes ? [{ text: money(Number(c.value ?? 0)), align: "right" as const, color: INK }] : []),
                { text: parte(c), align: "right", color: MUTED },
            ],
        }));
        rows.push({
            topRule: true,
            cells: [
                { text: "Total", bold: true, color: INK },
                { text: int(totalUnits), align: "right", bold: true, color: INK },
                ...(importes ? [{ text: money(totalMedida), align: "right" as const, bold: true, color: INK }] : []),
                { text: "100.0%", align: "right", bold: true, color: MUTED },
            ],
        });
        y = drawTable(
            doc,
            importes
                ? [
                      { header: "Categoría", width: 205 },
                      { header: "Unidades", width: 90, align: "right" },
                      { header: "Valor", width: 115, align: "right" },
                      { header: "% del valor", width: 105, align: "right" },
                  ]
                : [
                      { header: "Categoría", width: 295 },
                      { header: "Unidades", width: 115, align: "right" },
                      { header: "% de las unidades", width: 105, align: "right" },
                  ],
            rows,
            y,
            22,
        );
        y += 22;
    }

    // Top 10 productos por valor
    if (summary.topByValue && summary.topByValue.length > 0) {
        y = ensureSpace(doc, y, 90);
        y = sectionHeading(doc, "Top 10 productos por valor", y);
        const rows: Row[] = summary.topByValue.map((p, i) => ({
            cells: [
                { text: String(i + 1), color: MUTED },
                { text: p.name, color: INK },
                { text: p.sku ?? "—", mono: true, color: MUTED },
                { text: money(p.price), align: "right", color: MUTED },
                { text: int(p.stock), align: "right" },
                { text: money(p.totalValue), align: "right", bold: true, color: INK },
            ],
        }));
        y = drawTable(
            doc,
            [
                { header: "#", width: 24 },
                { header: "Producto", width: 172 },
                { header: "SKU", width: 92 },
                { header: "Precio", width: 70, align: "right" },
                { header: "Stock", width: 47, align: "right" },
                { header: "Valor total", width: 110, align: "right" },
            ],
            rows,
            y,
            22,
        );
        y += 22;
    }

    // T5-02 — margen realizado de las ventas enviadas en la ventana
    const margen = summary.margin;
    if (margen && (margen.byCategory.length > 0 || margen.revenueWithoutCost > 0)) {
        y = ensureSpace(doc, y, 110);
        const sinCoste = margen.revenueWithoutCost > 0
            ? `Fuera del cálculo, por no tener coste al enviarse: ${money(margen.revenueWithoutCost)} en ventas`
            : "Solo ventas enviadas con coste conocido al enviarse";
        y = sectionHeading(doc, `Margen realizado — últimos ${margen.days} días`, y, sinCoste);

        const filaDeMargen = (nombre: Cell, m: { revenue: number; cost: number; margin: number; marginPercent: number | null }, total = false): Row => ({
            topRule: total,
            cells: [
                nombre,
                { text: money(m.revenue), align: "right", color: total ? INK : MUTED, bold: total },
                { text: money(m.cost), align: "right", color: total ? INK : MUTED, bold: total },
                { text: money(m.margin), align: "right", color: m.margin < 0 ? CRIT : INK, bold: true },
                { text: pct(m.marginPercent), align: "right", color: m.margin < 0 ? CRIT : MUTED, bold: total },
            ],
        });

        if (margen.byCategory.length > 0) {
            const rows: Row[] = margen.byCategory.map((c) => filaDeMargen({ text: c.name ?? "Sin categoría", color: c.name ? INK : MUTED }, c));
            rows.push(filaDeMargen({ text: "Total", bold: true, color: INK }, margen, true));
            y = drawTable(
                doc,
                [
                    { header: "Categoría", width: 175 },
                    { header: "Ventas", width: 95, align: "right" },
                    { header: "Coste", width: 95, align: "right" },
                    { header: "Margen", width: 95, align: "right" },
                    { header: "%", width: 55, align: "right" },
                ],
                rows,
                y,
                22,
            );
            y += 16;
        }

        if (margen.topProducts.length > 0) {
            y = ensureSpace(doc, y, 90);
            y = sectionHeading(doc, "Top 10 productos por margen", y);
            const rows: Row[] = margen.topProducts.map((p) => filaDeMargen({ text: p.name, sub: `${int(p.units)} uds.`, color: INK }, p));
            y = drawTable(
                doc,
                [
                    { header: "Producto", width: 175 },
                    { header: "Ventas", width: 95, align: "right" },
                    { header: "Coste", width: 95, align: "right" },
                    { header: "Margen", width: 95, align: "right" },
                    { header: "%", width: 55, align: "right" },
                ],
                rows,
                y,
                30,
            );
        }
        y += 22;
    }

    // Alertas de bajo stock
    if (summary.lowStockProducts.length > 0) {
        y = ensureSpace(doc, y, 90);
        y = sectionHeading(doc, `Alertas de bajo stock (${summary.lowStockProducts.length})`, y);
        const rows: Row[] = summary.lowStockProducts.map((p) => {
            const agotado = p.stock === 0;
            return {
                cells: [
                    { text: p.name, color: INK },
                    { text: p.sku ?? "—", mono: true, color: MUTED },
                    { text: p.category ?? "—", color: MUTED },
                    { text: int(p.stock), align: "right", bold: true, color: agotado ? CRIT : INK },
                    { text: int(p.minStock), align: "right", color: MUTED },
                    { text: agotado ? "Agotado" : "Bajo", color: agotado ? CRIT : MUTED, bold: agotado },
                ],
            };
        });
        y = drawTable(
            doc,
            [
                { header: "Producto", width: 165 },
                { header: "SKU", width: 92 },
                { header: "Categoría", width: 88 },
                { header: "Stock", width: 52, align: "right" },
                { header: "Mínimo", width: 52, align: "right" },
                { header: "Estado", width: 66 },
            ],
            rows,
            y,
            22,
        );
        y += 22;
    }

    // Rotación de stock
    const withMovements = summary.stockMetrics.filter((m) => m.totalOutLast30Days > 0);
    if (withMovements.length > 0) {
        y = ensureSpace(doc, y, 96);
        y = sectionHeading(doc, "Rotación de stock — últimos 30 días", y, "Solo productos con movimientos de salida");
        const rows: Row[] = withMovements.map((m) => {
            const urgent = m.daysToStockout !== null && m.daysToStockout <= 7;
            const dias = m.daysToStockout !== null ? `${m.daysToStockout} días` : "—";
            return {
                cells: [
                    { text: m.productName, sub: m.sku ?? undefined, color: INK },
                    { text: int(m.totalOutLast30Days), align: "right", color: MUTED },
                    { text: `${m.dailyVelocity.toFixed(2)}/día`, align: "right", color: MUTED },
                    // T5-03 — el disponible, que es sobre lo que se cuentan los días restantes.
                    { text: int(m.availableStock), align: "right", color: INK },
                    { text: dias, align: "right", color: urgent ? CRIT : BODY, bold: m.daysToStockout !== null && m.daysToStockout <= 14 },
                ],
            };
        });
        y = drawTable(
            doc,
            [
                { header: "Producto", width: 190 },
                { header: "Salidas 30d", width: 80, align: "right" },
                { header: "Vel./día", width: 75, align: "right" },
                { header: "Disponible", width: 65, align: "right" },
                { header: "Días rest.", width: 105, align: "right" },
            ],
            rows,
            y,
            30,
        );
    }

    drawFooters(doc);
}

// ─── T5-09 — informe por periodo ────────────────────────────────────────────

const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];

/** `2026-03-05` → «5 de marzo de 2026». Sin `Date`: es un día de calendario, no un instante. */
function fechaLarga(texto: string): string {
    const [y, m, d] = texto.split("-").map(Number);
    return `${d} de ${MESES[m - 1]} de ${y}`;
}

/** `2026-03` → «Marzo 2026». */
function mesLargo(texto: string): string {
    const [y, m] = texto.split("-").map(Number);
    const nombre = MESES[m - 1];
    return `${nombre.charAt(0).toUpperCase()}${nombre.slice(1)} ${y}`;
}

// AUD-015 — los importes solo vienen para ADMIN: sin ellos, el PDF es el de las unidades.
type FilaDePeriodo = { salesUnits: number; salesRevenue?: number; purchaseUnits: number; purchaseAmount?: number };

const COLUMNAS_CON_IMPORTES: Column[] = [
    { header: "Uds. vendidas", width: 80, align: "right" },
    { header: "Ventas", width: 95, align: "right" },
    { header: "Uds. compradas", width: 85, align: "right" },
    { header: "Compras", width: 95, align: "right" },
];

const COLUMNAS_DE_UNIDADES: Column[] = [
    { header: "Uds. vendidas", width: 177, align: "right" },
    { header: "Uds. compradas", width: 178, align: "right" },
];

function celdasDeCifras(f: FilaDePeriodo, money: (n: number) => string, conImportes: boolean, total = false): Cell[] {
    const vendidas: Cell = { text: int(f.salesUnits), align: "right", color: total || !conImportes ? INK : MUTED, bold: total };
    const compradas: Cell = { text: int(f.purchaseUnits), align: "right", color: total || !conImportes ? INK : MUTED, bold: total };
    if (!conImportes) return [vendidas, compradas];
    return [
        vendidas,
        { text: money(f.salesRevenue ?? 0), align: "right", color: INK, bold: total },
        compradas,
        { text: money(f.purchaseAmount ?? 0), align: "right", color: INK, bold: total },
    ];
}

export function renderPeriodReportPdf(doc: Doc, informe: PeriodReport, generatedAt: string, moneda: string) {
    const { money, moneyShort } = formatosDeImporte(moneda);
    const rango = `Del ${fechaLarga(informe.from)} al ${fechaLarga(informe.to)}`;
    let y = drawHeader(doc, generatedAt, "Ventas y compras por periodo", `${rango} · zona horaria ${informe.timezone}`);

    const { totals } = informe;
    const conImportes = totals.salesRevenue !== undefined && totals.purchaseAmount !== undefined;
    const columnas = conImportes ? COLUMNAS_CON_IMPORTES : COLUMNAS_DE_UNIDADES;
    y = sectionHeading(doc, "Resumen del periodo", y, "Ventas enviadas y compras recibidas en el periodo");
    y = drawKpis(
        doc,
        [
            ...(conImportes ? [{ label: "Ventas", value: moneyShort(totals.salesRevenue ?? 0) }] : []),
            { label: "Unidades vendidas", value: int(totals.salesUnits) },
            { label: "Órdenes enviadas", value: int(totals.salesOrders) },
        ],
        y,
    );
    y += 10;
    y = drawKpis(
        doc,
        [
            ...(conImportes ? [{ label: "Compras", value: moneyShort(totals.purchaseAmount ?? 0) }] : []),
            { label: "Unidades compradas", value: int(totals.purchaseUnits) },
            { label: "Órdenes con recepción", value: int(totals.purchaseOrders) },
        ],
        y,
    );
    y += 20;

    // Por mes. Una fila por mes también sin actividad: un hueco se leería como un mes que falta.
    y = ensureSpace(doc, y, 90);
    y = sectionHeading(doc, "Por mes", y);
    const filasDeMes: Row[] = informe.byMonth.map((m) => ({ cells: [{ text: mesLargo(m.month), color: INK }, ...celdasDeCifras(m, money, conImportes)] }));
    filasDeMes.push({
        topRule: true,
        cells: [
            { text: "Total", bold: true, color: INK },
            ...celdasDeCifras(
                { salesUnits: totals.salesUnits, salesRevenue: totals.salesRevenue, purchaseUnits: totals.purchaseUnits, purchaseAmount: totals.purchaseAmount },
                money,
                conImportes,
                true,
            ),
        ],
    });
    y = drawTable(doc, [{ header: "Mes", width: 160 }, ...columnas], filasDeMes, y, 22);
    y += 22;

    if (informe.byCategory.length > 0) {
        y = ensureSpace(doc, y, 90);
        y = sectionHeading(doc, "Por categoría", y, "Por la categoría actual de cada producto");
        const filas: Row[] = informe.byCategory.map((c) => ({
            cells: [{ text: c.name ?? "Sin categoría", color: c.name ? INK : MUTED }, ...celdasDeCifras(c, money, conImportes)],
        }));
        y = drawTable(doc, [{ header: "Categoría", width: 160 }, ...columnas], filas, y, 22);
        y += 22;
    }

    if (informe.byProduct.length > 0) {
        y = ensureSpace(doc, y, 96);
        const sub = informe.moreProducts
            ? `Los ${informe.byProduct.length} primeros por ventas; el CSV los trae todos`
            : "Ordenados por ventas";
        y = sectionHeading(doc, "Por producto", y, sub);
        const filas: Row[] = informe.byProduct.map((p) => ({
            cells: [{ text: p.name, sub: p.sku ?? undefined, color: INK }, ...celdasDeCifras(p, money, conImportes)],
        }));
        drawTable(doc, [{ header: "Producto", width: 160 }, ...columnas], filas, y, 30);
    }

    drawFooters(doc, "Stockly · Ventas y compras por periodo");
}
