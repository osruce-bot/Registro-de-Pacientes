import { jsPDF } from "jspdf";
import { PatientReportData, ReportCategoryCount } from "./patientReportEngine";

const MARGIN_X = 14;
const PAGE_W = 297; // A4 Landscape width (mm)
const PAGE_H = 210; // A4 Landscape height (mm)
const CONTENT_W = PAGE_W - MARGIN_X * 2; // 269 mm
const TOP_START_Y = 12;
const MAX_CONTENT_Y = 193; // Leaves clean margin before footer at Y=197..203

const RGB = {
  navy: [15, 23, 42] as [number, number, number],
  slate800: [30, 41, 59] as [number, number, number],
  slate700: [51, 65, 85] as [number, number, number],
  slate500: [100, 116, 139] as [number, number, number],
  slate300: [203, 213, 225] as [number, number, number],
  slate200: [226, 232, 240] as [number, number, number],
  slate100: [241, 245, 249] as [number, number, number],
  slate50: [248, 250, 252] as [number, number, number],
  gold: [238, 183, 9] as [number, number, number],
  emerald: [16, 185, 129] as [number, number, number],
  emeraldDark: [6, 95, 70] as [number, number, number],
  emeraldBg: [236, 253, 245] as [number, number, number],
  amber: [217, 119, 6] as [number, number, number],
  amberDark: [146, 64, 14] as [number, number, number],
  amberBg: [254, 243, 199] as [number, number, number],
  rose: [239, 68, 68] as [number, number, number],
  roseDark: [153, 27, 27] as [number, number, number],
  roseBg: [254, 242, 242] as [number, number, number],
  sky: [14, 165, 233] as [number, number, number],
  formulaText: [3, 105, 161] as [number, number, number],
  formulaBg: [240, 249, 255] as [number, number, number],
  white: [255, 255, 255] as [number, number, number],
};

interface TableColumn<T> {
  header: string;
  width: number;
  align?: "left" | "center" | "right";
  getValue: (row: T) => string;
  getStyle?: (row: T) => {
    bold?: boolean;
    italic?: boolean;
    textColor?: [number, number, number];
    fillColor?: [number, number, number];
  };
}

interface TableOptions<T> {
  sectionTitle?: string;
  columns: TableColumn<T>[];
  rows: T[];
  fontSize?: number;
  headerFontSize?: number;
  lineHeightMm?: number;
  minRowHeightMm?: number;
  isTotalRow?: (row: T, index: number) => "subtotal" | "total" | null;
  sectionHeaderTitle: string;
  sectionHeaderSubtitle: string;
  sectionRightLabel: string;
}

function formatNumber(val: number, decimals = 0): string {
  return val.toLocaleString("es-PE", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

function wrapTextSafe(doc: jsPDF, text: string, maxWidth: number): string[] {
  const clean = String(text ?? "").replace(/\r?\n/g, " ").trim();
  if (!clean) return [""];
  const w = Math.max(4, maxWidth);
  const lines = doc.splitTextToSize(clean, w) as string[];
  const safeLines: string[] = [];
  for (const line of lines) {
    if (doc.getTextWidth(line) <= w + 0.5) {
      safeLines.push(line);
    } else {
      let current = "";
      for (const ch of line) {
        if (doc.getTextWidth(current + ch) > w && current.length > 0) {
          safeLines.push(current);
          current = ch;
        } else {
          current += ch;
        }
      }
      if (current) safeLines.push(current);
    }
  }
  return safeLines.length > 0 ? safeLines : [""];
}

function drawBanner(
  doc: jsPDF,
  title: string,
  subtitle: string,
  rightTop: string,
  rightSub = "Confidencial — Uso Autorizado"
): number {
  const y = TOP_START_Y;
  const h = 15;

  doc.setFillColor(...RGB.navy);
  doc.rect(MARGIN_X, y, CONTENT_W, h, "F");
  doc.setFillColor(...RGB.gold);
  doc.rect(MARGIN_X, y + h, CONTENT_W, 1.2, "F");

  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.setTextColor(...RGB.white);
  doc.text(title, MARGIN_X + 4, y + 6.2);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(7.5);
  doc.setTextColor(203, 213, 225);
  const subLines = wrapTextSafe(doc, subtitle, CONTENT_W - 72);
  doc.text(subLines[0] || "", MARGIN_X + 4, y + 11.6);

  doc.setFont("helvetica", "bold");
  doc.setFontSize(8);
  doc.setTextColor(...RGB.gold);
  doc.text(rightTop, MARGIN_X + CONTENT_W - 4, y + 6.2, { align: "right" });

  doc.setFont("helvetica", "italic");
  doc.setFontSize(7);
  doc.setTextColor(148, 163, 184);
  doc.text(rightSub, MARGIN_X + CONTENT_W - 4, y + 11.6, { align: "right" });

  return y + h + 4;
}

function drawSectionGroupHeader(doc: jsPDF, y: number, title: string, width = CONTENT_W): number {
  doc.setFillColor(...RGB.navy);
  doc.rect(MARGIN_X, y, width, 6.2, "F");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8);
  doc.setTextColor(...RGB.white);
  doc.text(title, MARGIN_X + 2.5, y + 4.3);
  return y + 6.2;
}

function drawPaginatedTable<T>(doc: jsPDF, startY: number, opts: TableOptions<T>): number {
  let y = startY;
  const fontSize = opts.fontSize ?? 7.2;
  const headerFontSize = opts.headerFontSize ?? 6.8;
  const lineHeightMm = opts.lineHeightMm ?? 3.15;
  const minRowH = opts.minRowHeightMm ?? 5.4;
  const totalWidth = opts.columns.reduce((acc, c) => acc + c.width, 0);

  doc.setFont("helvetica", "bold");
  doc.setFontSize(headerFontSize);
  const headerWrappedCols = opts.columns.map((col) => wrapTextSafe(doc, col.header, col.width - 2));
  const maxHeaderLines = Math.max(1, ...headerWrappedCols.map((l) => l.length));
  const colHeaderH = Math.max(6.2, maxHeaderLines * 3.0 + 2.4);

  const renderTableHeaders = (atY: number, includeSectionBar: boolean): number => {
    let curY = atY;
    if (includeSectionBar && opts.sectionTitle) {
      curY = drawSectionGroupHeader(doc, curY, opts.sectionTitle, totalWidth);
    }
    doc.setFillColor(...RGB.slate100);
    doc.setDrawColor(...RGB.slate200);
    doc.rect(MARGIN_X, curY, totalWidth, colHeaderH, "FD");

    doc.setFont("helvetica", "bold");
    doc.setFontSize(headerFontSize);
    doc.setTextColor(...RGB.slate700);

    let x = MARGIN_X;
    opts.columns.forEach((col, ci) => {
      if (ci > 0) {
        doc.setDrawColor(...RGB.slate200);
        doc.line(x, curY, x, curY + colHeaderH);
      }
      const lines = headerWrappedCols[ci];
      const blockH = lines.length * 3.0;
      const baseTextY = curY + (colHeaderH - blockH) / 2 + 2.3;
      lines.forEach((ln, li) => {
        const align = col.align ?? "left";
        const tx = align === "right" ? x + col.width - 1.5 : align === "center" ? x + col.width / 2 : x + 1.5;
        doc.text(ln, tx, baseTextY + li * 3.0, { align });
      });
      x += col.width;
    });
    return curY + colHeaderH;
  };

  const minRequiredForStart = (opts.sectionTitle ? 6.2 : 0) + colHeaderH + minRowH + 2;
  if (y + minRequiredForStart > MAX_CONTENT_Y) {
    doc.addPage();
    y = drawBanner(doc, opts.sectionHeaderTitle, opts.sectionHeaderSubtitle, opts.sectionRightLabel);
  }

  y = renderTableHeaders(y, true);

  opts.rows.forEach((row, rIdx) => {
    const rowRole = opts.isTotalRow ? opts.isTotalRow(row, rIdx) : null;
    doc.setFont("helvetica", rowRole ? "bold" : "normal");
    doc.setFontSize(fontSize);

    const wrappedCells = opts.columns.map((col) => {
      const val = col.getValue(row);
      return wrapTextSafe(doc, val, col.width - 2.2);
    });
    const maxLines = Math.max(1, ...wrappedCells.map((l) => l.length));
    const rowH = Math.max(minRowH, maxLines * lineHeightMm + 2.2);

    if (y + rowH > MAX_CONTENT_Y) {
      doc.addPage();
      y = drawBanner(
        doc,
        opts.sectionHeaderTitle,
        `${opts.sectionHeaderSubtitle} (Continuación)`,
        opts.sectionRightLabel
      );
      y = renderTableHeaders(y, Boolean(opts.sectionTitle));
    }

    const defaultBg =
      rowRole === "total"
        ? RGB.emeraldBg
        : rowRole === "subtotal"
        ? RGB.slate100
        : rIdx % 2 === 1
        ? RGB.slate50
        : RGB.white;

    doc.setFillColor(...defaultBg);
    doc.setDrawColor(...RGB.slate200);
    doc.rect(MARGIN_X, y, totalWidth, rowH, "FD");

    let x = MARGIN_X;
    opts.columns.forEach((col, ci) => {
      const style = col.getStyle ? col.getStyle(row) : undefined;
      if (style?.fillColor) {
        doc.setFillColor(...style.fillColor);
        doc.rect(x, y, col.width, rowH, "FD");
      }
      if (ci > 0) {
        doc.setDrawColor(...RGB.slate200);
        doc.line(x, y, x, y + rowH);
      }

      const fontStyle =
        style?.bold || rowRole ? "bold" : style?.italic ? "italic" : "normal";
      doc.setFont("helvetica", fontStyle);
      doc.setFontSize(fontSize);
      const textColor = style?.textColor ?? (rowRole === "total" ? RGB.navy : RGB.slate800);
      doc.setTextColor(...textColor);

      const lines = wrappedCells[ci];
      const blockH = lines.length * lineHeightMm;
      const baseTextY = y + (rowH - blockH) / 2 + lineHeightMm * 0.78;
      const align = col.align ?? "left";
      const tx = align === "right" ? x + col.width - 1.5 : align === "center" ? x + col.width / 2 : x + 1.5;

      lines.forEach((ln, li) => {
        doc.text(ln, tx, baseTextY + li * lineHeightMm, { align });
      });

      x += col.width;
    });

    if (rowRole === "total") {
      doc.setDrawColor(...RGB.navy);
      doc.setLineWidth(0.35);
      doc.line(MARGIN_X, y, MARGIN_X + totalWidth, y);
      doc.line(MARGIN_X, y + rowH, MARGIN_X + totalWidth, y + rowH);
      doc.setLineWidth(0.2);
    }

    y += rowH;
  });

  return y + 4;
}

function drawPieOrDonutChart(
  doc: jsPDF,
  x: number,
  y: number,
  w: number,
  h: number,
  title: string,
  slices: { label: string; value: number; pct: number; color: [number, number, number] }[]
) {
  doc.setFillColor(...RGB.white);
  doc.setDrawColor(...RGB.slate300);
  doc.rect(x, y, w, h, "FD");

  doc.setFillColor(...RGB.slate50);
  doc.rect(x, y, w, 7, "F");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8);
  doc.setTextColor(...RGB.navy);
  doc.text(title, x + 3, y + 4.8);

  const cx = x + 30;
  const cy = y + 32;
  const radius = 17;
  const total = slices.reduce((acc, s) => acc + s.value, 0);

  if (total <= 0) {
    doc.setDrawColor(...RGB.slate300);
    doc.setFillColor(...RGB.slate100);
    doc.circle(cx, cy, radius, "FD");
    doc.setFont("helvetica", "italic");
    doc.setFontSize(7);
    doc.setTextColor(...RGB.slate500);
    doc.text("Sin datos", cx, cy + 1, { align: "center" });
  } else {
    let startAngle = -Math.PI / 2;
    slices.forEach((s) => {
      if (s.value <= 0) return;
      const sweep = (s.value / total) * Math.PI * 2;
      const steps = Math.max(12, Math.ceil((sweep / (Math.PI * 2)) * 48));
      doc.setFillColor(...s.color);
      doc.setDrawColor(...RGB.white);
      const pts: [number, number][] = [[cx, cy]];
      for (let i = 0; i <= steps; i++) {
        const a = startAngle + (sweep * i) / steps;
        pts.push([cx + Math.cos(a) * radius, cy + Math.sin(a) * radius]);
      }
      for (let i = 1; i < pts.length - 1; i++) {
        doc.triangle(pts[0][0], pts[0][1], pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], "F");
      }
      startAngle += sweep;
    });
    doc.setFillColor(...RGB.white);
    doc.circle(cx, cy, 7.5, "F");
    doc.setFont("helvetica", "bold");
    doc.setFontSize(7.5);
    doc.setTextColor(...RGB.navy);
    doc.text(String(total), cx, cy + 1, { align: "center" });
  }

  let ly = y + 18;
  const lx = x + 56;
  slices.forEach((s) => {
    doc.setFillColor(...s.color);
    doc.rect(lx, ly - 2.6, 3.2, 3.2, "F");
    doc.setFont("helvetica", "bold");
    doc.setFontSize(7.5);
    doc.setTextColor(...RGB.slate800);
    doc.text(s.label, lx + 5, ly);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(7);
    doc.setTextColor(...RGB.slate500);
    doc.text(`${formatNumber(s.value)} pacientes (${s.pct}%)`, lx + 5, ly + 3.8);
    ly += 12;
  });
}

function drawHorizontalBarChart(
  doc: jsPDF,
  x: number,
  y: number,
  w: number,
  h: number,
  title: string,
  items: ReportCategoryCount[],
  barColor: [number, number, number]
) {
  doc.setFillColor(...RGB.white);
  doc.setDrawColor(...RGB.slate300);
  doc.rect(x, y, w, h, "FD");

  doc.setFillColor(...RGB.slate50);
  doc.rect(x, y, w, 7, "F");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8);
  doc.setTextColor(...RGB.navy);
  doc.text(title, x + 3, y + 4.8);

  if (items.length === 0) {
    doc.setFont("helvetica", "italic");
    doc.setFontSize(7.5);
    doc.setTextColor(...RGB.slate500);
    doc.text("Sin registros disponibles para graficar.", x + w / 2, y + h / 2, { align: "center" });
    return;
  }

  const list = items.slice(0, 10);
  const maxVal = Math.max(1, ...list.map((i) => i.count));
  const labelW = 42;
  const valW = 16;
  const barAreaW = w - labelW - valW - 8;
  const rowStep = (h - 11) / Math.max(list.length, 1);
  const barH = Math.min(3.4, rowStep * 0.62);

  list.forEach((item, idx) => {
    const ry = y + 9.5 + idx * rowStep;
    doc.setFont("helvetica", "normal");
    doc.setFontSize(6.4);
    doc.setTextColor(...RGB.slate800);
    const labelLines = wrapTextSafe(doc, item.name, labelW - 2);
    doc.text(labelLines[0], x + 3, ry + barH * 0.75);

    const bw = Math.max(1, (item.count / maxVal) * barAreaW);
    doc.setFillColor(...RGB.slate100);
    doc.rect(x + labelW + 2, ry, barAreaW, barH, "F");
    doc.setFillColor(...barColor);
    doc.rect(x + labelW + 2, ry, bw, barH, "F");

    doc.setFont("helvetica", "bold");
    doc.setFontSize(6.5);
    doc.setTextColor(...RGB.navy);
    doc.text(`${item.count} (${item.pct}%)`, x + w - 3, ry + barH * 0.78, { align: "right" });
  });
}

function drawVerticalColumnChart(
  doc: jsPDF,
  x: number,
  y: number,
  w: number,
  h: number,
  title: string,
  items: { name: string; count: number; pct: number }[],
  barColor: [number, number, number]
) {
  doc.setFillColor(...RGB.white);
  doc.setDrawColor(...RGB.slate300);
  doc.rect(x, y, w, h, "FD");

  doc.setFillColor(...RGB.slate50);
  doc.rect(x, y, w, 7, "F");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8);
  doc.setTextColor(...RGB.navy);
  doc.text(title, x + 3, y + 4.8);

  const plotX = x + 12;
  const plotY = y + 12;
  const plotW = w - 18;
  const plotH = h - 24;
  const maxVal = Math.max(1, ...items.map((i) => i.count));

  doc.setDrawColor(...RGB.slate200);
  for (let g = 0; g <= 3; g++) {
    const gy = plotY + (plotH * g) / 3;
    doc.line(plotX, gy, plotX + plotW, gy);
  }

  const slotW = plotW / Math.max(1, items.length);
  const colW = Math.min(18, slotW * 0.55);

  items.forEach((item, idx) => {
    const cx = plotX + idx * slotW + (slotW - colW) / 2;
    const bh = item.count > 0 ? Math.max(1.5, (item.count / maxVal) * plotH) : 0;
    const by = plotY + plotH - bh;

    if (bh > 0) {
      doc.setFillColor(...barColor);
      doc.rect(cx, by, colW, bh, "F");
    }

    doc.setFont("helvetica", "bold");
    doc.setFontSize(6.8);
    doc.setTextColor(...RGB.navy);
    doc.text(`${item.count} (${item.pct}%)`, cx + colW / 2, Math.max(plotY - 1, by - 1.5), { align: "center" });

    doc.setFont("helvetica", "normal");
    doc.setFontSize(6.4);
    doc.setTextColor(...RGB.slate700);
    const lblLines = wrapTextSafe(doc, item.name, slotW - 2);
    lblLines.slice(0, 2).forEach((ln, li) => {
      doc.text(ln, cx + colW / 2, plotY + plotH + 3.8 + li * 2.8, { align: "center" });
    });
  });
}

function drawLineEvolutionChart(
  doc: jsPDF,
  x: number,
  y: number,
  w: number,
  h: number,
  title: string,
  points: PatientReportData["evolucionMensual"]
) {
  doc.setFillColor(...RGB.white);
  doc.setDrawColor(...RGB.slate300);
  doc.rect(x, y, w, h, "FD");

  doc.setFillColor(...RGB.slate50);
  doc.rect(x, y, w, 7, "F");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8);
  doc.setTextColor(...RGB.navy);
  doc.text(title, x + 3, y + 4.8);

  // Legend top-right of chart
  doc.setFillColor(...RGB.emerald);
  doc.rect(x + w - 58, y + 2.2, 3, 2.5, "F");
  doc.setFont("helvetica", "normal");
  doc.setFontSize(6.2);
  doc.setTextColor(...RGB.slate700);
  doc.text("Registros", x + w - 54, y + 4.5);

  doc.setFillColor(...RGB.navy);
  doc.rect(x + w - 34, y + 2.2, 3, 2.5, "F");
  doc.text("Acumulado", x + w - 30, y + 4.5);

  if (points.length === 0) {
    doc.setFont("helvetica", "italic");
    doc.setFontSize(7.5);
    doc.setTextColor(...RGB.slate500);
    doc.text("Sin fechas suficientes para el estado seleccionado.", x + w / 2, y + h / 2, { align: "center" });
    return;
  }

  const plotX = x + 12;
  const plotY = y + 12;
  const plotW = w - 18;
  const plotH = h - 24;
  const maxVal = Math.max(1, ...points.map((p) => Math.max(p.registros, p.acumulado)));

  doc.setDrawColor(...RGB.slate200);
  for (let g = 0; g <= 3; g++) {
    const gy = plotY + (plotH * g) / 3;
    doc.line(plotX, gy, plotX + plotW, gy);
  }

  const getCoord = (idx: number, val: number): [number, number] => {
    const px = points.length === 1 ? plotX + plotW / 2 : plotX + (idx / (points.length - 1)) * plotW;
    const py = plotY + plotH - (val / maxVal) * plotH;
    return [px, py];
  };

  // Draw Acumulado line (navy)
  doc.setDrawColor(...RGB.navy);
  doc.setLineWidth(0.5);
  for (let i = 0; i < points.length - 1; i++) {
    const [x1, y1] = getCoord(i, points[i].acumulado);
    const [x2, y2] = getCoord(i + 1, points[i + 1].acumulado);
    doc.line(x1, y1, x2, y2);
  }
  points.forEach((pt, idx) => {
    const [px, py] = getCoord(idx, pt.acumulado);
    doc.setFillColor(...RGB.navy);
    doc.circle(px, py, 0.9, "F");
  });

  // Draw Registros line (emerald)
  doc.setDrawColor(...RGB.emerald);
  doc.setLineWidth(0.55);
  for (let i = 0; i < points.length - 1; i++) {
    const [x1, y1] = getCoord(i, points[i].registros);
    const [x2, y2] = getCoord(i + 1, points[i + 1].registros);
    doc.line(x1, y1, x2, y2);
  }

  const labelEvery = Math.max(1, Math.ceil(points.length / 8));
  points.forEach((pt, idx) => {
    const [px, py] = getCoord(idx, pt.registros);
    doc.setFillColor(...RGB.emerald);
    doc.circle(px, py, 1, "F");

    if (idx % labelEvery === 0 || idx === points.length - 1) {
      doc.setFont("helvetica", "normal");
      doc.setFontSize(5.8);
      doc.setTextColor(...RGB.slate700);
      doc.text(pt.label, px, plotY + plotH + 4.5, { align: "center" });

      if (points.length <= 14) {
        doc.setFont("helvetica", "bold");
        doc.setFontSize(5.8);
        doc.setTextColor(...RGB.emeraldDark);
        doc.text(String(pt.registros), px, py - 1.8, { align: "center" });
      }
    }
  });
  doc.setLineWidth(0.2);
}

/**
 * Generates an executive, multi-page A4 Landscape PDF report matching 100% of the
 * structure, metrics, 3 states, 3 independent dates, filters, and anonymized rows of the Excel workbook.
 */
export function generatePatientPdfReport(
  data: PatientReportData,
  opts: { download?: boolean } = {}
): Uint8Array {
  const doc = new jsPDF({
    orientation: "landscape",
    unit: "mm",
    format: "a4",
  });

  const rightStat = `Registros: ${formatNumber(data.total)}`;
  const rightDate = `Generado: ${data.generatedDateTimeLabel}`;

  // =========================================================================
  // SECCIÓN 1 – RESUMEN EJECUTIVO (Matches Excel Hoja 1)
  // =========================================================================
  let y = drawBanner(
    doc,
    "RESUMEN EJECUTIVO — ANÁLISIS DE PACIENTES",
    data.organization,
    rightDate
  );

  // Metadata 2-column strip
  doc.setFillColor(...RGB.slate50);
  doc.setDrawColor(...RGB.slate200);
  doc.rect(MARGIN_X, y, CONTENT_W, 13, "FD");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(7.5);
  doc.setTextColor(...RGB.slate700);
  doc.text("Aplicación:", MARGIN_X + 3, y + 4.8);
  doc.text("Período analizado:", MARGIN_X + 3, y + 10.2);
  doc.text("Fecha y hora de generación:", MARGIN_X + 140, y + 4.8);
  doc.text("Filtro de estado:", MARGIN_X + 140, y + 10.2);

  doc.setFont("helvetica", "normal");
  doc.setTextColor(...RGB.slate800);
  doc.text(`${data.appName} — Consola Médica`, MARGIN_X + 36, y + 4.8);
  doc.text(wrapTextSafe(doc, data.periodLabel, 96)[0], MARGIN_X + 36, y + 10.2);
  doc.text(data.generatedDateTimeLabel, MARGIN_X + 185, y + 4.8);
  doc.setFont("helvetica", "bold");
  doc.text(data.statusFilterLabel, MARGIN_X + 185, y + 10.2);
  y += 16;

  // 4 Visual KPI Cards covering all 3 states + Total
  const kpiCards = [
    {
      title: "PACIENTES ACTIVOS",
      val: formatNumber(data.activos),
      pct: `${data.rateActivos}%`,
      sub: "Estado Activo",
      bg: RGB.emeraldBg,
      border: RGB.emerald,
      color: RGB.emeraldDark,
    },
    {
      title: "PACIENTES GENERADOS",
      val: formatNumber(data.generados),
      pct: `${data.rateGenerados}%`,
      sub: "Estado Generado",
      bg: RGB.amberBg,
      border: RGB.amber,
      color: RGB.amberDark,
    },
    {
      title: "PACIENTES DE BAJA",
      val: formatNumber(data.bajas),
      pct: `${data.rateBajas}%`,
      sub: "Estado De baja",
      bg: RGB.roseBg,
      border: RGB.rose,
      color: RGB.roseDark,
    },
    {
      title: "TOTAL ANALIZADOS",
      val: formatNumber(data.total),
      pct: data.total > 0 ? "100%" : "0%",
      sub: "Base filtrada evaluada",
      bg: RGB.slate50,
      border: RGB.navy,
      color: RGB.navy,
    },
  ];

  const cardGap = 4;
  const cardW = (CONTENT_W - cardGap * 3) / 4;
  const cardH = 18;
  kpiCards.forEach((c, idx) => {
    const cx = MARGIN_X + idx * (cardW + cardGap);
    doc.setFillColor(...c.bg);
    doc.setDrawColor(...c.border);
    doc.rect(cx, y, cardW, cardH, "FD");
    doc.setFillColor(...c.border);
    doc.rect(cx, y, cardW, 1.1, "F");

    doc.setFont("helvetica", "bold");
    doc.setFontSize(7);
    doc.setTextColor(...RGB.slate500);
    doc.text(c.title, cx + cardW / 2, y + 5, { align: "center" });

    doc.setFont("helvetica", "bold");
    doc.setFontSize(12);
    doc.setTextColor(...c.color);
    doc.text(`${c.val}   (${c.pct})`, cx + cardW / 2, y + 11.2, { align: "center" });

    doc.setFont("helvetica", "italic");
    doc.setFontSize(6.8);
    doc.setTextColor(...RGB.slate500);
    doc.text(c.sub, cx + cardW / 2, y + 15.6, { align: "center" });
  });
  y += cardH + 4;

  // Applied Filters (two paired columns matching Excel Hoja 1)
  const halfFilters = Math.ceil(data.appliedFiltersList.length / 2);
  const filterPairs = Array.from({ length: halfFilters }, (_, i) => ({
    lLabel: data.appliedFiltersList[i]?.label || "",
    lVal: data.appliedFiltersList[i]?.value || "",
    rLabel: data.appliedFiltersList[i + halfFilters]?.label || "",
    rVal: data.appliedFiltersList[i + halfFilters]?.value || "",
  }));

  y = drawPaginatedTable(doc, y, {
    sectionTitle: "FILTROS APLICADOS EN EL ANÁLISIS",
    sectionHeaderTitle: "RESUMEN EJECUTIVO — ANÁLISIS DE PACIENTES",
    sectionHeaderSubtitle: data.organization,
    sectionRightLabel: rightDate,
    rows: filterPairs,
    fontSize: 7,
    headerFontSize: 6.8,
    minRowHeightMm: 5.2,
    columns: [
      { header: "Criterio", width: 42, getValue: (r) => r.lLabel, getStyle: () => ({ bold: true, textColor: RGB.slate700 }) },
      { header: "Valor aplicado", width: 92.5, getValue: (r) => r.lVal },
      { header: "Criterio", width: 42, getValue: (r) => r.rLabel, getStyle: () => ({ bold: true, textColor: RGB.slate700 }) },
      { header: "Valor aplicado", width: 92.5, getValue: (r) => r.rVal },
    ],
  });

  // Executive Summary of Results (same 9 rows as Excel Hoja 1)
  const summaryHighlights = [
    { label: "Registros totales analizados", value: formatNumber(data.total) },
    { label: "Permanencia promedio (meses según estado)", value: `${formatNumber(data.avgMonths, 1)} meses` },
    { label: "Sector Público (cantidad)", value: formatNumber(data.publicoCount) },
    { label: "Sector Privado (cantidad)", value: formatNumber(data.privadoCount) },
    { label: "Pacientes en 1era Línea", value: formatNumber(data.l1Count) },
    {
      label: "Sede / Ciudad líder",
      value: data.topCiudades[0]
        ? `${data.topCiudades[0].name} (${data.topCiudades[0].count} pac. / ${data.topCiudades[0].pct}%)`
        : "No registrada",
    },
    {
      label: "Aseguradora principal",
      value: data.topAseguradoras[0]
        ? `${data.topAseguradoras[0].name} (${data.topAseguradoras[0].count} pac. / ${data.topAseguradoras[0].pct}%)`
        : "No registrada",
    },
    {
      label: "Médico tratante con mayor cobertura",
      value: data.topMedicos[0]
        ? `${data.topMedicos[0].name} (${data.topMedicos[0].count} pac.)`
        : "No registrado",
    },
    {
      label: "Indicación clínica predominante",
      value: data.topIndicaciones[0]
        ? `${data.topIndicaciones[0].name} (${data.topIndicaciones[0].count} casos / ${data.topIndicaciones[0].pct}%)`
        : "No registrada",
    },
  ];

  y = drawPaginatedTable(doc, y, {
    sectionTitle: "RESUMEN EJECUTIVO DE RESULTADOS",
    sectionHeaderTitle: "RESUMEN EJECUTIVO — ANÁLISIS DE PACIENTES",
    sectionHeaderSubtitle: data.organization,
    sectionRightLabel: rightDate,
    rows: summaryHighlights,
    fontSize: 7.2,
    minRowHeightMm: 5.2,
    columns: [
      { header: "Indicador / Dimensión", width: 85, getValue: (r) => r.label, getStyle: () => ({ bold: true, textColor: RGB.slate700 }) },
      { header: "Resultado consolidado", width: 184, getValue: (r) => r.value },
    ],
  });

  // Síntesis Ejecutiva
  y = drawPaginatedTable(doc, y, {
    sectionTitle: "SÍNTESIS EJECUTIVA",
    sectionHeaderTitle: "RESUMEN EJECUTIVO — ANÁLISIS DE PACIENTES",
    sectionHeaderSubtitle: data.organization,
    sectionRightLabel: rightDate,
    rows: data.conclusiones.map((c) => ({ text: `• ${c}` })),
    fontSize: 7.2,
    minRowHeightMm: 5.4,
    columns: [{ header: "Conclusión clave", width: CONTENT_W, getValue: (r) => r.text }],
  });

  // =========================================================================
  // SECCIÓN 2 – DASHBOARD (Matches Excel Hoja 2)
  // =========================================================================
  doc.addPage();
  y = drawBanner(
    doc,
    "DASHBOARD ANALÍTICO — INDICADORES Y GRÁFICOS",
    `${data.organization}  |  Período: ${data.periodLabel}`,
    `Estado: ${data.statusFilterLabel}`
  );

  const dashCards = [
    { label: "TOTAL REGISTROS", val: formatNumber(data.total), sub: "Base filtrada", bg: RGB.slate50, border: RGB.navy, color: RGB.navy },
    { label: "ACTIVOS", val: formatNumber(data.activos), sub: `${data.rateActivos}% del total`, bg: RGB.emeraldBg, border: RGB.emerald, color: RGB.emeraldDark },
    { label: "GENERADOS", val: formatNumber(data.generados), sub: `${data.rateGenerados}% del total`, bg: RGB.amberBg, border: RGB.amber, color: RGB.amberDark },
    { label: "DE BAJA", val: formatNumber(data.bajas), sub: `${data.rateBajas}% del total`, bg: RGB.roseBg, border: RGB.rose, color: RGB.roseDark },
    { label: "% SECTOR PÚBLICO", val: `${data.pubRate}%`, sub: `${data.publicoCount} pacientes`, bg: RGB.formulaBg, border: RGB.sky, color: RGB.formulaText },
    { label: "PERMANENCIA MEDIA", val: formatNumber(data.avgMonths, 1), sub: "Meses promedio", bg: RGB.formulaBg, border: RGB.sky, color: RGB.formulaText },
  ];

  const dGap = 3;
  const dCardW = (CONTENT_W - dGap * 5) / 6;
  dashCards.forEach((dc, idx) => {
    const cx = MARGIN_X + idx * (dCardW + dGap);
    doc.setFillColor(...dc.bg);
    doc.setDrawColor(...dc.border);
    doc.rect(cx, y, dCardW, 15.5, "FD");
    doc.setFillColor(...dc.border);
    doc.rect(cx, y, dCardW, 1, "F");

    doc.setFont("helvetica", "bold");
    doc.setFontSize(6.3);
    doc.setTextColor(...RGB.slate500);
    doc.text(dc.label, cx + dCardW / 2, y + 4.4, { align: "center" });

    doc.setFont("helvetica", "bold");
    doc.setFontSize(10.5);
    doc.setTextColor(...dc.color);
    doc.text(dc.val, cx + dCardW / 2, y + 9.8, { align: "center" });

    doc.setFont("helvetica", "italic");
    doc.setFontSize(6.2);
    doc.setTextColor(...RGB.slate500);
    doc.text(dc.sub, cx + dCardW / 2, y + 13.7, { align: "center" });
  });
  y += 19;

  // 2x2 Charts Grid
  const chartW = (CONTENT_W - 5) / 2;
  const chartH = 58;
  drawPieOrDonutChart(doc, MARGIN_X, y, chartW, chartH, "Distribución Porcentual por Sector", [
    { label: "Sector Público", value: data.publicoCount, pct: data.pubRate, color: RGB.emerald },
    { label: "Sector Privado", value: data.privadoCount, pct: data.privRate, color: RGB.sky },
  ]);
  drawHorizontalBarChart(
    doc,
    MARGIN_X + chartW + 5,
    y,
    chartW,
    chartH,
    "Top 10 Sedes / Ciudades",
    data.topCiudades,
    RGB.navy
  );
  y += chartH + 4;

  drawVerticalColumnChart(
    doc,
    MARGIN_X,
    y,
    chartW,
    chartH,
    "Distribución por Línea de Tratamiento",
    data.lineaBreakdown,
    RGB.sky
  );
  drawLineEvolutionChart(
    doc,
    MARGIN_X + chartW + 5,
    y,
    chartW,
    chartH,
    "Evolución Temporal por Fecha de Estado (Mensual)",
    data.evolucionMensual
  );
  y += chartH + 4;

  y = drawPaginatedTable(doc, y, {
    sectionTitle: "PRINCIPALES TENDENCIAS Y REFERENCIAS COMPARATIVAS",
    sectionHeaderTitle: "DASHBOARD ANALÍTICO — INDICADORES Y GRÁFICOS",
    sectionHeaderSubtitle: `${data.organization}  |  Período: ${data.periodLabel}`,
    sectionRightLabel: `Estado: ${data.statusFilterLabel}`,
    rows: data.tendencias.map((t) => ({ text: `• ${t}` })),
    fontSize: 7,
    minRowHeightMm: 5.2,
    columns: [{ header: "Tendencia identificada", width: CONTENT_W, getValue: (r) => r.text }],
  });

  // =========================================================================
  // SECCIÓN 3 – INDICADORES KPI (Matches Excel Hoja 3 - 14 KPIs)
  // =========================================================================
  doc.addPage();
  y = drawBanner(
    doc,
    "INDICADORES CLAVE DE DESEMPEÑO (KPI)",
    `${data.organization}  |  Período: ${data.periodLabel}`,
    rightStat
  );

  y = drawPaginatedTable(doc, y, {
    sectionHeaderTitle: "INDICADORES CLAVE DE DESEMPEÑO (KPI)",
    sectionHeaderSubtitle: `${data.organization}  |  Período: ${data.periodLabel}`,
    sectionRightLabel: rightStat,
    rows: data.kpis,
    fontSize: 7.2,
    headerFontSize: 7,
    minRowHeightMm: 6.4,
    columns: [
      { header: "Código", width: 18, align: "center", getValue: (k) => k.codigo, getStyle: () => ({ bold: true, textColor: RGB.navy }) },
      { header: "Nombre del Indicador", width: 44, getValue: (k) => k.nombre, getStyle: () => ({ bold: true }) },
      { header: "Descripción", width: 62, getValue: (k) => k.descripcion, getStyle: () => ({ textColor: RGB.slate700 }) },
      {
        header: "Resultado",
        width: 22,
        align: "right",
        getValue: (k) => (k.codigo === "KPI-10" ? formatNumber(k.resultado, 1) : formatNumber(k.resultado)),
        getStyle: () => ({ bold: true, textColor: RGB.formulaText, fillColor: RGB.formulaBg }),
      },
      { header: "Unidad de Medida", width: 24, align: "center", getValue: (k) => k.unidad, getStyle: () => ({ textColor: RGB.slate500 }) },
      {
        header: "Porcentaje",
        width: 22,
        align: "right",
        getValue: (k) => (k.porcentajeRatio !== null ? `${Math.round(k.porcentajeRatio * 100)}%` : "N/A"),
        getStyle: (k) =>
          k.porcentajeRatio !== null
            ? { bold: true, textColor: RGB.formulaText, fillColor: RGB.formulaBg }
            : { italic: true, textColor: RGB.slate500 },
      },
      { header: "Fórmula o Metodología de Cálculo", width: 77, getValue: (k) => k.metodologia, getStyle: () => ({ textColor: RGB.slate500 }) },
    ],
  });

  // =========================================================================
  // SECCIÓN 4 – ANÁLISIS ESTADÍSTICO CONSOLIDADO (All 10 Excel Tables)
  // =========================================================================
  doc.addPage();
  const estSubtitle = `${data.organization}  |  Alcance: ${data.analysisScopeLabel}  |  Período: ${data.periodLabel}`;
  y = drawBanner(doc, "ANÁLISIS ESTADÍSTICO CONSOLIDADO", estSubtitle, rightDate);

  interface StatRow {
    label: string;
    col2: string;
    col3: string;
    col4?: string;
    col5?: string;
    col6?: string;
    role?: "subtotal" | "total" | null;
    labelColor?: [number, number, number];
  }

  // Table 1: Distribución por Estado (3 states)
  const t1Rows: StatRow[] = [
    { label: "Activo", col2: formatNumber(data.activos), col3: `${Math.round(data.rateActivosRatio * 100)}%`, labelColor: RGB.emeraldDark },
    { label: "Generado", col2: formatNumber(data.generados), col3: `${Math.round(data.rateGeneradosRatio * 100)}%`, labelColor: RGB.amberDark },
    { label: "De baja", col2: formatNumber(data.bajas), col3: `${Math.round(data.rateBajasRatio * 100)}%`, labelColor: RGB.roseDark },
    { label: "Total General", col2: formatNumber(data.total), col3: data.total > 0 ? "100%" : "0%", role: "total" },
  ];
  y = drawPaginatedTable(doc, y, {
    sectionTitle: "1. DISTRIBUCIÓN POR ESTADO DEL PACIENTE",
    sectionHeaderTitle: "ANÁLISIS ESTADÍSTICO CONSOLIDADO",
    sectionHeaderSubtitle: estSubtitle,
    sectionRightLabel: rightDate,
    rows: t1Rows,
    isTotalRow: (r) => r.role ?? null,
    columns: [
      { header: "ESTADO", width: 129, getValue: (r) => r.label, getStyle: (r) => ({ bold: true, textColor: r.labelColor ?? RGB.navy }) },
      { header: "CANTIDAD", width: 70, align: "right", getValue: (r) => r.col2 },
      { header: "% DEL TOTAL", width: 70, align: "right", getValue: (r) => r.col3 },
    ],
  });

  // Table 2: Distribución por Sector
  const pubActivos = data.analyzedRows.filter((r) => r.sector === "Público" && r.estado === "Activo").length;
  const privActivos = data.analyzedRows.filter((r) => r.sector === "Privado" && r.estado === "Activo").length;
  const t2Rows: StatRow[] = [
    { label: "Público", col2: formatNumber(data.publicoCount), col3: `${Math.round(data.pubRatio * 100)}%`, col4: formatNumber(pubActivos) },
    { label: "Privado", col2: formatNumber(data.privadoCount), col3: `${Math.round(data.privRatio * 100)}%`, col4: formatNumber(privActivos) },
    { label: "Total General", col2: formatNumber(data.total), col3: data.total > 0 ? "100%" : "0%", col4: formatNumber(data.activos), role: "total" },
  ];
  y = drawPaginatedTable(doc, y, {
    sectionTitle: "2. DISTRIBUCIÓN POR SECTOR DE COBERTURA",
    sectionHeaderTitle: "ANÁLISIS ESTADÍSTICO CONSOLIDADO",
    sectionHeaderSubtitle: estSubtitle,
    sectionRightLabel: rightDate,
    rows: t2Rows,
    isTotalRow: (r) => r.role ?? null,
    columns: [
      { header: "SECTOR", width: 109, getValue: (r) => r.label, getStyle: () => ({ bold: true }) },
      { header: "PACIENTES", width: 52, align: "right", getValue: (r) => r.col2 },
      { header: "% DEL TOTAL", width: 52, align: "right", getValue: (r) => r.col3 },
      { header: "ACTIVOS EN SECTOR", width: 56, align: "right", getValue: (r) => r.col4 || "0" },
    ],
  });

  // Table 3: Líneas de Tratamiento
  const l1Pub = data.analyzedRows.filter((r) => r.lineaTratamiento.toLowerCase().includes("1") && r.sector === "Público").length;
  const l2Pub = data.analyzedRows.filter((r) => !r.lineaTratamiento.toLowerCase().includes("1") && r.lineaTratamiento.toLowerCase().includes("2") && r.sector === "Público").length;
  const l3Pub = data.analyzedRows.filter((r) => !r.lineaTratamiento.toLowerCase().includes("1") && !r.lineaTratamiento.toLowerCase().includes("2") && r.lineaTratamiento.toLowerCase().includes("3") && r.sector === "Público").length;
  const lOthPub = data.analyzedRows.filter((r) => !r.lineaTratamiento.toLowerCase().includes("1") && !r.lineaTratamiento.toLowerCase().includes("2") && !r.lineaTratamiento.toLowerCase().includes("3") && r.sector === "Público").length;
  const baseDenom = data.analysisBaseCount;
  const t3Rows: StatRow[] = [
    { label: "1era Línea", col2: formatNumber(data.l1Count), col3: `${baseDenom > 0 ? Math.round((data.l1Count / baseDenom) * 100) : 0}%`, col4: formatNumber(l1Pub) },
    { label: "2da Línea", col2: formatNumber(data.l2Count), col3: `${baseDenom > 0 ? Math.round((data.l2Count / baseDenom) * 100) : 0}%`, col4: formatNumber(l2Pub) },
    { label: "3era Línea", col2: formatNumber(data.l3Count), col3: `${baseDenom > 0 ? Math.round((data.l3Count / baseDenom) * 100) : 0}%`, col4: formatNumber(l3Pub) },
    { label: "Otras / Subsiguientes", col2: formatNumber(data.lOthersCount), col3: `${baseDenom > 0 ? Math.round((data.lOthersCount / baseDenom) * 100) : 0}%`, col4: formatNumber(lOthPub) },
    { label: "Total General", col2: formatNumber(data.total), col3: data.total > 0 ? "100%" : "0%", col4: formatNumber(data.publicoCount), role: "total" },
  ];
  y = drawPaginatedTable(doc, y, {
    sectionTitle: "3. DISTRIBUCIÓN POR LÍNEA DE TRATAMIENTO",
    sectionHeaderTitle: "ANÁLISIS ESTADÍSTICO CONSOLIDADO",
    sectionHeaderSubtitle: estSubtitle,
    sectionRightLabel: rightDate,
    rows: t3Rows,
    isTotalRow: (r) => r.role ?? null,
    columns: [
      { header: "LÍNEA TERAPÉUTICA", width: 109, getValue: (r) => r.label },
      { header: "PACIENTES", width: 52, align: "right", getValue: (r) => r.col2 },
      { header: "% DEL TOTAL", width: 52, align: "right", getValue: (r) => r.col3 },
      { header: "SECTOR PÚBLICO", width: 56, align: "right", getValue: (r) => r.col4 || "0" },
    ],
  });

  // Helper for Tables 4..9 matching renderCategoryTable in Excel
  const drawStatCategoryTable = (
    title: string,
    colHeader: string,
    items: ReportCategoryCount[],
    includeSectorCols: boolean
  ) => {
    const list = items.length > 0 ? items : [{ name: "Sin registros", count: 0, pct: 0, exactRatio: 0, publico: 0, privado: 0 }];
    const topSum = list.reduce((a, b) => a + b.count, 0);
    const topPub = list.reduce((a, b) => a + b.publico, 0);
    const topPriv = list.reduce((a, b) => a + b.privado, 0);
    const othersCount = Math.max(0, data.analysisBaseCount - topSum);
    const othersPub = Math.max(0, data.publicoCount - topPub);
    const othersPriv = Math.max(0, data.privadoCount - topPriv);

    const rows: StatRow[] = [
      ...list.map((it) => ({
        label: it.name,
        col2: formatNumber(it.count),
        col3: `${Math.round(it.exactRatio * 100)}%`,
        col4: includeSectorCols ? formatNumber(it.publico) : undefined,
        col5: includeSectorCols ? formatNumber(it.privado) : undefined,
      })),
      {
        label: `Subtotal Top ${list.length}`,
        col2: formatNumber(topSum),
        col3: `${data.analysisBaseCount > 0 ? Math.round((topSum / data.analysisBaseCount) * 100) : 0}%`,
        col4: includeSectorCols ? formatNumber(topPub) : undefined,
        col5: includeSectorCols ? formatNumber(topPriv) : undefined,
        role: "subtotal",
      },
      {
        label: "Resto de categorías",
        col2: formatNumber(othersCount),
        col3: `${data.analysisBaseCount > 0 ? Math.round((othersCount / data.analysisBaseCount) * 100) : 0}%`,
        col4: includeSectorCols ? formatNumber(othersPub) : undefined,
        col5: includeSectorCols ? formatNumber(othersPriv) : undefined,
        labelColor: RGB.slate500,
      },
      {
        label: "Total General",
        col2: formatNumber(data.analysisBaseCount),
        col3: data.analysisBaseCount > 0 ? "100%" : "0%",
        col4: includeSectorCols ? formatNumber(data.publicoCount) : undefined,
        col5: includeSectorCols ? formatNumber(data.privadoCount) : undefined,
        role: "total",
      },
    ];

    const columns: TableColumn<StatRow>[] = includeSectorCols
      ? [
          { header: colHeader, width: 109, getValue: (r) => r.label, getStyle: (r) => (r.labelColor ? { italic: true, textColor: r.labelColor } : {}) },
          { header: "PACIENTES", width: 40, align: "right", getValue: (r) => r.col2 },
          { header: "% DEL TOTAL", width: 40, align: "right", getValue: (r) => r.col3 },
          { header: "PÚBLICO", width: 40, align: "right", getValue: (r) => r.col4 || "0" },
          { header: "PRIVADO", width: 40, align: "right", getValue: (r) => r.col5 || "0" },
        ]
      : [
          { header: colHeader, width: 149, getValue: (r) => r.label, getStyle: (r) => (r.labelColor ? { italic: true, textColor: r.labelColor } : {}) },
          { header: "PACIENTES", width: 60, align: "right", getValue: (r) => r.col2 },
          { header: "% DEL TOTAL", width: 60, align: "right", getValue: (r) => r.col3 },
        ];

    y = drawPaginatedTable(doc, y, {
      sectionTitle: title,
      sectionHeaderTitle: "ANÁLISIS ESTADÍSTICO CONSOLIDADO",
      sectionHeaderSubtitle: estSubtitle,
      sectionRightLabel: rightDate,
      rows,
      isTotalRow: (r) => r.role ?? null,
      columns,
    });
  };

  drawStatCategoryTable("4. TOP 10 SEDES / CIUDADES", "CIUDAD / SEDE", data.topCiudades, true);
  drawStatCategoryTable("5. TOP 10 COBERTURA DE ASEGURADORAS", "ASEGURADORA", data.topAseguradoras, true);
  drawStatCategoryTable("6. TOP 10 MÉDICOS TRATANTES", "MÉDICO TRATANTE", data.topMedicos, false);
  drawStatCategoryTable("7. TOP 10 INDICACIONES CLÍNICAS", "INDICACIÓN CLÍNICA", data.topIndicaciones, false);
  drawStatCategoryTable("8. CANALES DE DISPENSACIÓN", "CANAL DE DISPENSACIÓN", data.allDispensaciones.slice(0, 10), false);
  drawStatCategoryTable("9. DISTRIBUIDORES DE ABASTECIMIENTO", "DISTRIBUIDOR", data.allDistribuidores.slice(0, 10), false);

  // Table 10: Evolución temporal mensual por fecha de estado
  const tempPoints =
    data.evolucionMensual.length > 0
      ? data.evolucionMensual
      : [
          {
            ym: `${data.generatedAt.getFullYear()}-${String(data.generatedAt.getMonth() + 1).padStart(2, "0")}`,
            year: data.generatedAt.getFullYear(),
            month: data.generatedAt.getMonth() + 1,
            label: `${String(data.generatedAt.getMonth() + 1).padStart(2, "0")}/${data.generatedAt.getFullYear()}`,
            registros: 0,
            generados: 0,
            bajas: 0,
            acumulado: 0,
            pct: 0,
          },
        ];
  const totalDatedReg = tempPoints.reduce((a, p) => a + p.registros, 0);
  const totalDatedGen = tempPoints.reduce((a, p) => a + p.generados, 0);
  const totalDatedBajas = tempPoints.reduce((a, p) => a + p.bajas, 0);
  const t10Rows: StatRow[] = [
    ...tempPoints.map((pt) => ({
      label: pt.label,
      col2: formatNumber(pt.registros),
      col3: `${data.total > 0 ? Math.round((pt.registros / data.total) * 100) : 0}%`,
      col4: formatNumber(pt.acumulado),
      col5: formatNumber(pt.generados),
      col6: formatNumber(pt.bajas),
    })),
    {
      label: "Total Período",
      col2: formatNumber(totalDatedReg),
      col3: totalDatedReg > 0 ? "100%" : "0%",
      col4: formatNumber(totalDatedReg),
      col5: formatNumber(totalDatedGen),
      col6: formatNumber(totalDatedBajas),
      role: "total",
    },
  ];
  y = drawPaginatedTable(doc, y, {
    sectionTitle: "10. EVOLUCIÓN TEMPORAL POR FECHA DE ESTADO (POR MES)",
    sectionHeaderTitle: "ANÁLISIS ESTADÍSTICO CONSOLIDADO",
    sectionHeaderSubtitle: estSubtitle,
    sectionRightLabel: rightDate,
    rows: t10Rows,
    isTotalRow: (r) => r.role ?? null,
    columns: [
      { header: "PERÍODO (MM/AAAA)", width: 64, align: "center", getValue: (r) => r.label, getStyle: () => ({ bold: true }) },
      { header: "REGISTROS DEL MES", width: 41, align: "right", getValue: (r) => r.col2 },
      { header: "% DEL TOTAL", width: 41, align: "right", getValue: (r) => r.col3 },
      { header: "ACUMULADO", width: 41, align: "right", getValue: (r) => r.col4 || "0" },
      { header: "GENERADOS DEL MES", width: 41, align: "right", getValue: (r) => r.col5 || "0" },
      { header: "BAJAS DEL MES", width: 41, align: "right", getValue: (r) => r.col6 || "0" },
    ],
  });

  // =========================================================================
  // SECCIÓN 5 – DATOS ANALIZADOS (Exact 17 columns & rows as Excel Hoja 5)
  // =========================================================================
  doc.addPage();
  const datosSub = `${data.organization}  |  Estado: ${data.statusFilterLabel}  |  Información anonimizada`;
  y = drawBanner(doc, "DATOS ANALIZADOS — REGISTROS DE PACIENTES FILTRADOS", datosSub, rightStat);

  doc.setFillColor(...RGB.slate50);
  doc.setDrawColor(...RGB.slate200);
  doc.rect(MARGIN_X, y, CONTENT_W, 6.2, "FD");
  doc.setFont("helvetica", "italic");
  doc.setFontSize(6.6);
  doc.setTextColor(...RGB.slate700);
  doc.text(
    "Nota de confidencialidad: Los datos personales identificables y las notas clínicas cifradas han sido excluidos. Se muestran las tres fechas independientes (Activo, Generado, De baja).",
    MARGIN_X + 2.5,
    y + 4.1
  );
  y += 8.2;

  const analyzedDisplayRows =
    data.analyzedRows.length > 0
      ? data.analyzedRows
      : [
          {
            codigoAnonimizado: "Sin registros",
            estado: "Activo" as const,
            pjs: "",
            ciudad: "",
            medico: "",
            aseguradora: "",
            sector: "Privado" as const,
            institucion: "",
            dispensacion: "",
            distribuidor: "",
            indicacion: "",
            dosis: "",
            lineaTratamiento: "",
            fechaActivoYMD: null,
            fechaActivoDMY: "",
            fechaGeneradoYMD: null,
            fechaGeneradoDMY: "",
            fechaBajaYMD: null,
            fechaBajaDMY: "",
            fechaEstadoYMD: null,
            sinFechaEstado: false,
            mesesPermanencia: 0,
          },
        ];

  y = drawPaginatedTable(doc, y, {
    sectionHeaderTitle: "DATOS ANALIZADOS — REGISTROS DE PACIENTES FILTRADOS",
    sectionHeaderSubtitle: datosSub,
    sectionRightLabel: rightStat,
    rows: analyzedDisplayRows,
    fontSize: 5.9,
    headerFontSize: 5.7,
    lineHeightMm: 2.65,
    minRowHeightMm: 5.0,
    columns: [
      {
        header: "Código Anon.",
        width: 15,
        align: "center",
        getValue: (r) => r.codigoAnonimizado,
        getStyle: () => ({ bold: true }),
      },
      {
        header: "Estado",
        width: 14,
        align: "center",
        getValue: (r) => (r.codigoAnonimizado === "Sin registros" ? "" : r.estado),
        getStyle: (r) => ({
          bold: true,
          textColor:
            r.estado === "Activo"
              ? RGB.emeraldDark
              : r.estado === "Generado"
              ? RGB.amberDark
              : RGB.roseDark,
        }),
      },
      { header: "PJS", width: 17, getValue: (r) => r.pjs },
      { header: "Ciudad / Sede", width: 15, getValue: (r) => r.ciudad },
      { header: "Médico", width: 20, getValue: (r) => r.medico },
      { header: "Aseguradora", width: 19, getValue: (r) => r.aseguradora },
      {
        header: "Sector",
        width: 11,
        align: "center",
        getValue: (r) => (r.codigoAnonimizado === "Sin registros" ? "" : r.sector),
      },
      { header: "Institución", width: 20, getValue: (r) => r.institucion },
      { header: "Dispensación", width: 16, getValue: (r) => r.dispensacion },
      { header: "Distribuidor", width: 16, getValue: (r) => r.distribuidor },
      { header: "Indicación", width: 18, getValue: (r) => r.indicacion },
      { header: "Dosis", width: 12, getValue: (r) => r.dosis },
      { header: "Línea Trat.", width: 16, getValue: (r) => r.lineaTratamiento },
      {
        header: "Fecha Activo",
        width: 15,
        align: "center",
        getValue: (r) => r.fechaActivoDMY,
        getStyle: (r) =>
          r.fechaActivoDMY === "Sin fecha disponible"
            ? { italic: true, textColor: RGB.amberDark, fillColor: RGB.amberBg }
            : {},
      },
      {
        header: "Fecha Generado",
        width: 15,
        align: "center",
        getValue: (r) => r.fechaGeneradoDMY,
        getStyle: (r) =>
          r.fechaGeneradoDMY === "Sin fecha disponible"
            ? { italic: true, textColor: RGB.amberDark, fillColor: RGB.amberBg }
            : {},
      },
      {
        header: "Fecha Baja",
        width: 15,
        align: "center",
        getValue: (r) => r.fechaBajaDMY,
        getStyle: (r) =>
          r.fechaBajaDMY === "Sin fecha disponible"
            ? { italic: true, textColor: RGB.amberDark, fillColor: RGB.amberBg }
            : {},
      },
      {
        header: "Meses Perm.",
        width: 15,
        align: "right",
        getValue: (r) => formatNumber(r.mesesPermanencia),
        getStyle: () => ({ textColor: RGB.formulaText, fillColor: RGB.formulaBg }),
      },
    ],
  });

  // =========================================================================
  // SECCIÓN 6 – CONCLUSIONES Y RECOMENDACIONES (Matches Excel Hoja 6)
  // =========================================================================
  doc.addPage();
  const conSubtitle = `${data.organization}  |  Período: ${data.periodLabel}`;
  y = drawBanner(doc, "CONCLUSIONES Y RECOMENDACIONES", conSubtitle, rightStat);

  const sections: { title: string; items: string[] }[] = [
    { title: "1. PRINCIPALES HALLAZGOS", items: data.hallazgos },
    { title: "2. TENDENCIAS IDENTIFICADAS", items: data.tendencias },
    { title: "3. INTERPRETACIÓN DE RESULTADOS", items: data.interpretacion },
    { title: "4. OPORTUNIDADES DE MEJORA", items: data.oportunidadesMejora },
    { title: "5. CONCLUSIONES", items: data.conclusiones },
    { title: "6. RECOMENDACIONES", items: data.recomendaciones },
    { title: "7. LIMITACIONES DE LA INFORMACIÓN ANALIZADA", items: data.limitaciones },
  ];

  sections.forEach((sec) => {
    y = drawPaginatedTable(doc, y, {
      sectionTitle: sec.title,
      sectionHeaderTitle: "CONCLUSIONES Y RECOMENDACIONES",
      sectionHeaderSubtitle: conSubtitle,
      sectionRightLabel: rightStat,
      rows: sec.items.map((item) => ({ text: `• ${item}` })),
      fontSize: 7.4,
      minRowHeightMm: 5.4,
      columns: [{ header: "Detalle analítico", width: CONTENT_W, getValue: (r) => r.text }],
    });
  });

  // =========================================================================
  // FINAL PASS – CONSISTENT PAGE HEADERS/FOOTERS ON ALL PAGES
  // =========================================================================
  const totalPages = doc.getNumberOfPages();
  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p);
    doc.setDrawColor(...RGB.slate200);
    doc.line(MARGIN_X, PAGE_H - 11, MARGIN_X + CONTENT_W, PAGE_H - 11);

    doc.setFont("helvetica", "bold");
    doc.setFontSize(7);
    doc.setTextColor(...RGB.slate500);
    doc.text(
      "Generado por: Auditoría Médica AstraZeneca — Confidencial — Prohibida su reproducción no autorizada",
      MARGIN_X,
      PAGE_H - 6.8
    );

    doc.setFont("helvetica", "bold");
    doc.text(`Página ${p} de ${totalPages}`, MARGIN_X + CONTENT_W, PAGE_H - 6.8, { align: "right" });
  }

  if (opts.download !== false) {
    doc.save(data.pdfFileName);
  }
  return new Uint8Array(doc.output("arraybuffer"));
}
