import ExcelJS from "exceljs";
import { PatientReportData } from "./patientReportEngine";
import { NativeChartSpec, finalizeWorkbookWithChartsAndPlayFont } from "./excelChartsInjector";

const FONT_NAME = "Play";
const FONT_SIZE = 14;

// Palette matching the PDF executive report
const PALETTE = {
  navy: "0F172A",
  slate800: "1E293B",
  slate700: "334155",
  slate500: "64748B",
  slate200: "E2E8F0",
  slate100: "F1F5F9",
  slate50: "F8FAFC",
  gold: "EEB709",
  emerald: "10B981",
  emeraldDark: "065F46",
  emeraldBg: "ECFDF5",
  amber: "D97706",
  amberDark: "92400E",
  amberBg: "FEF3C7",
  rose: "EF4444",
  roseDark: "991B1B",
  roseBg: "FEF2F2",
  sky: "0EA5E9",
  formulaText: "0369A1",
  formulaBg: "F0F9FF",
  white: "FFFFFF",
};

function thinBorder(color = PALETTE.slate200): Partial<ExcelJS.Borders> {
  return {
    top: { style: "thin", color: { argb: color } },
    left: { style: "thin", color: { argb: color } },
    bottom: { style: "thin", color: { argb: color } },
    right: { style: "thin", color: { argb: color } },
  };
}

function totalRowBorder(): Partial<ExcelJS.Borders> {
  return {
    top: { style: "thin", color: { argb: PALETTE.navy } },
    bottom: { style: "double", color: { argb: PALETTE.navy } },
    left: { style: "thin", color: { argb: PALETTE.slate200 } },
    right: { style: "thin", color: { argb: PALETTE.slate200 } },
  };
}

function toUtcExcelDate(ymd: string | null): Date | string {
  if (!ymd) return "";
  const [y, m, d] = ymd.split("-").map((n) => parseInt(n, 10));
  if (!y || !m || !d) return "";
  return new Date(Date.UTC(y, m - 1, d));
}

async function renderAstraZenecaLogoPngBase64(): Promise<string | null> {
  if (typeof document === "undefined" || typeof Image === "undefined") return null;
  try {
    const svgMarkup = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128" width="160" height="160">
      <path d="M59.32 15.5c-4.47 0-9.21 2.21-12.72 5.34-5.59 5.01-8.52 12.39-8.52 19.34 0 5.4 1.83 10.74 5.32 14.88 4.7 5.56 11.23 8.35 17.84 10.15 4.88 1.33 9.76 2.37 13.06 4.3 3.65 2.14 6.64 5.48 7.37 10.18 1.01 6.54-2.62 13.07-8.1 17.51L81 83.2c11.08-9.01 16.03-21.84 12.18-35.15-2.02-6.99-6.3-12.63-12.32-15.86-5.46-2.92-11.45-3.8-17.75-5.51-4.14-1.12-8.31-2.58-11.45-5.36-2.88-2.55-4.47-5.91-4.47-9.58 0-6.73 5.4-12.24 12.13-12.24 3.7 0 7.35 1.58 9.94 4.09l6.57-7.25c-4.12-4.04-10-6.34-15.8-6.34zm-22.1 43.1L12 91h15l14-25.2 6.5-11.7-6.78 4.5zM71 78.5s-4.3 3.9-9.8 4.4c-9.5.8-18.4-5.1-21.4-14.3-1.6-4.9-1.2-10 1.1-14.5l-12.7-7.6c-4.66 8.33-5.26 18.23-1.5 27 5.25 12.2 18.15 19.8 31.4 18.4 10.9-1.1 19.7-7.8 23.4-16.7l-10.5-6.7z" fill="#EEB709"/>
    </svg>`;
    const blob = new Blob([svgMarkup], { type: "image/svg+xml;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    return await new Promise<string | null>((resolve) => {
      const img = new Image();
      const timer = window.setTimeout(() => {
        URL.revokeObjectURL(url);
        resolve(null);
      }, 1500);

      img.onload = () => {
        window.clearTimeout(timer);
        try {
          const canvas = document.createElement("canvas");
          canvas.width = 160;
          canvas.height = 160;
          const ctx = canvas.getContext("2d");
          if (!ctx) {
            URL.revokeObjectURL(url);
            resolve(null);
            return;
          }
          ctx.drawImage(img, 0, 0, 160, 160);
          const dataUrl = canvas.toDataURL("image/png");
          URL.revokeObjectURL(url);
          resolve(dataUrl.split(",")[1] || null);
        } catch {
          URL.revokeObjectURL(url);
          resolve(null);
        }
      };
      img.onerror = () => {
        window.clearTimeout(timer);
        URL.revokeObjectURL(url);
        resolve(null);
      };
      img.src = url;
    });
  } catch {
    return null;
  }
}

function applyBanner(
  ws: ExcelJS.Worksheet,
  lastColIdx: number,
  title: string,
  subtitle: string,
  rightText: string,
  leaveLogoSpace = false
) {
  ws.getRow(1).height = 30;
  ws.getRow(2).height = 26;
  ws.getRow(3).height = 6;

  const startCol = leaveLogoSpace ? 2 : 1;

  for (let r = 1; r <= 2; r++) {
    for (let c = 1; c <= lastColIdx; c++) {
      const cell = ws.getCell(r, c);
      cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: PALETTE.navy } };
      cell.font = { name: FONT_NAME, size: FONT_SIZE, bold: r === 1, color: { argb: PALETTE.white } };
    }
  }

  for (let c = 1; c <= lastColIdx; c++) {
    ws.getCell(3, c).fill = { type: "pattern", pattern: "solid", fgColor: { argb: PALETTE.gold } };
  }

  const rightStartCol = Math.max(startCol + 1, lastColIdx - 1);
  ws.mergeCells(1, startCol, 1, rightStartCol - 1);
  ws.mergeCells(2, startCol, 2, rightStartCol - 1);
  ws.mergeCells(1, rightStartCol, 1, lastColIdx);
  ws.mergeCells(2, rightStartCol, 2, lastColIdx);

  const titleCell = ws.getCell(1, startCol);
  titleCell.value = title;
  titleCell.font = { name: FONT_NAME, size: FONT_SIZE, bold: true, color: { argb: PALETTE.white } };
  titleCell.alignment = { vertical: "middle", horizontal: "left", indent: 1, wrapText: true };

  const subCell = ws.getCell(2, startCol);
  subCell.value = subtitle;
  subCell.font = { name: FONT_NAME, size: FONT_SIZE, bold: false, color: { argb: "CBD5E1" } };
  subCell.alignment = { vertical: "middle", horizontal: "left", indent: 1, wrapText: true };

  const rightTop = ws.getCell(1, rightStartCol);
  rightTop.value = rightText;
  rightTop.font = { name: FONT_NAME, size: FONT_SIZE, bold: true, color: { argb: PALETTE.gold } };
  rightTop.alignment = { vertical: "middle", horizontal: "right", wrapText: true };

  const rightSub = ws.getCell(2, rightStartCol);
  rightSub.value = "Confidencial — Uso Autorizado";
  rightSub.font = { name: FONT_NAME, size: FONT_SIZE, italic: true, color: { argb: "94A3B8" } };
  rightSub.alignment = { vertical: "middle", horizontal: "right", wrapText: true };
}

function configurePrintSetup(
  ws: ExcelJS.Worksheet,
  opts: {
    orientation: "portrait" | "landscape";
    printArea: string;
    fitToHeight?: number;
    printTitlesRow?: string;
    generatedLabel: string;
  }
) {
  ws.pageSetup = {
    paperSize: 9, // A4
    orientation: opts.orientation,
    fitToPage: true,
    fitToWidth: 1,
    fitToHeight: opts.fitToHeight ?? 0,
    horizontalCentered: true,
    margins: {
      left: 0.6, // 15.24 mm (>= 15 mm)
      right: 0.6,
      top: 0.7,
      bottom: 0.7,
      header: 0.3,
      footer: 0.3,
    },
    printArea: opts.printArea,
    printTitlesRow: opts.printTitlesRow,
  };

  ws.headerFooter = {
    oddHeader: `&L&"Play,Bold"&14AstraZeneca Perú&R&"Play,Regular"&14Generado: ${opts.generatedLabel}`,
    oddFooter: `&L&"Play,Regular"&14Confidencial&R&"Play,Regular"&14Página &P de &N`,
  };
}

function estimateWrappedLineHeight(text: string, approxCharsPerLine: number, minHeight = 28): number {
  if (!text) return minHeight;
  const paragraphs = text.split("\n");
  let lines = 0;
  paragraphs.forEach((p) => {
    lines += Math.max(1, Math.ceil(p.length / Math.max(12, approxCharsPerLine)));
  });
  return Math.max(minHeight, lines * 21 + 10);
}

function styleHeaderCell(cell: ExcelJS.Cell, text: string, align: "left" | "center" | "right" = "left") {
  cell.value = text;
  cell.font = { name: FONT_NAME, size: FONT_SIZE, bold: true, color: { argb: PALETTE.white } };
  cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: PALETTE.navy } };
  cell.alignment = { vertical: "middle", horizontal: align, wrapText: true };
  cell.border = thinBorder(PALETTE.navy);
}

function styleSubHeaderCell(cell: ExcelJS.Cell, text: string, align: "left" | "center" | "right" = "left") {
  cell.value = text;
  cell.font = { name: FONT_NAME, size: FONT_SIZE, bold: true, color: { argb: PALETTE.slate700 } };
  cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: PALETTE.slate100 } };
  cell.alignment = { vertical: "middle", horizontal: align, wrapText: true };
  cell.border = thinBorder(PALETTE.slate200);
}

export async function generatePatientExcelReport(data: PatientReportData): Promise<Uint8Array> {
  const wb = new ExcelJS.Workbook();
  wb.creator = "Consola Médica AstraZeneca";
  wb.lastModifiedBy = "Auditoría Médica AstraZeneca";
  wb.created = data.generatedAt;
  wb.modified = data.generatedAt;
  wb.calcProperties.fullCalcOnLoad = true;

  // Create the 6 worksheets in exact order
  const wsResumen = wb.addWorksheet("Resumen ejecutivo", {
    views: [{ showGridLines: false }],
  });
  const wsDashboard = wb.addWorksheet("Dashboard", {
    views: [{ showGridLines: false }],
  });
  const wsKpi = wb.addWorksheet("Indicadores KPI", {
    views: [{ showGridLines: false, state: "frozen", ySplit: 5 }],
  });
  const wsEstadistico = wb.addWorksheet("Análisis estadístico", {
    views: [{ showGridLines: false }],
  });
  const wsDatos = wb.addWorksheet("Datos analizados", {
    views: [{ showGridLines: true, state: "frozen", ySplit: 5 }],
  });
  const wsConclusiones = wb.addWorksheet("Conclusiones y recomendaciones", {
    views: [{ showGridLines: false }],
  });

  // ---------------------------------------------------------------------------
  // HOJA 5 – DATOS ANALIZADOS (17 columns A..Q with independent state dates)
  // ---------------------------------------------------------------------------
  const dataHeaders = [
    "Código Anonimizado",
    "Estado",
    "PJS",
    "Ciudad / Sede",
    "Médico",
    "Aseguradora",
    "Sector",
    "Institución",
    "Dispensación",
    "Distribuidor",
    "Indicación",
    "Dosis",
    "Línea de Tratamiento",
    "Fecha de Activo",
    "Fecha de Generado",
    "Fecha de Baja",
    "Meses Permanencia",
  ];

  applyBanner(
    wsDatos,
    dataHeaders.length,
    "DATOS ANALIZADOS — REGISTROS DE PACIENTES FILTRADOS",
    `${data.organization}  |  Estado: ${data.statusFilterLabel}  |  Información anonimizada`,
    `Registros: ${data.total}`
  );

  wsDatos.getRow(4).height = 42;
  wsDatos.mergeCells(4, 1, 4, dataHeaders.length);
  const privacyNotice = wsDatos.getCell(4, 1);
  privacyNotice.value =
    "Nota de confidencialidad: Los datos personales identificables y las notas clínicas cifradas han sido excluidos/anonimizados. Se conservan las tres fechas independientes (Activo, Generado, De baja); cuando falta la fecha del estado actual se indica 'Sin fecha disponible'.";
  privacyNotice.font = { name: FONT_NAME, size: FONT_SIZE, italic: true, color: { argb: PALETTE.slate700 } };
  privacyNotice.fill = { type: "pattern", pattern: "solid", fgColor: { argb: PALETTE.slate50 } };
  privacyNotice.alignment = { vertical: "middle", horizontal: "left", indent: 1, wrapText: true };

  const dataHeaderRow = 5;
  const dataStartRow = 6;
  const hasRealRows = data.analyzedRows.length > 0;
  const dataEndRow = hasRealRows ? dataStartRow + data.analyzedRows.length - 1 : dataStartRow;

  const tableRows: (string | number | Date | ExcelJS.CellFormulaValue)[][] = hasRealRows
    ? data.analyzedRows.map((r, idx) => {
        const excelRowNum = dataStartRow + idx;
        const activoVal = r.fechaActivoYMD
          ? toUtcExcelDate(r.fechaActivoYMD)
          : r.estado === "Activo"
          ? "Sin fecha disponible"
          : "";
        const generadoVal = r.fechaGeneradoYMD
          ? toUtcExcelDate(r.fechaGeneradoYMD)
          : r.estado === "Generado"
          ? "Sin fecha disponible"
          : "";
        const bajaVal = r.fechaBajaYMD
          ? toUtcExcelDate(r.fechaBajaYMD)
          : r.estado === "De baja"
          ? "Sin fecha disponible"
          : "";

        const stateDateColLetter =
          r.estado === "Generado" ? "O" : r.estado === "De baja" ? "P" : "N";
        const mesesVal: number | ExcelJS.CellFormulaValue =
          !r.sinFechaEstado && r.fechaEstadoYMD
            ? {
                formula: `IF(ISNUMBER(${stateDateColLetter}${excelRowNum}),MAX(0,(YEAR(TODAY())-YEAR(${stateDateColLetter}${excelRowNum}))*12+MONTH(TODAY())-MONTH(${stateDateColLetter}${excelRowNum})-IF(DAY(TODAY())<DAY(${stateDateColLetter}${excelRowNum}),1,0)),${r.mesesPermanencia})`,
                result: r.mesesPermanencia,
              }
            : 0;

        return [
          r.codigoAnonimizado,
          r.estado,
          r.pjs,
          r.ciudad,
          r.medico,
          r.aseguradora,
          r.sector,
          r.institucion,
          r.dispensacion,
          r.distribuidor,
          r.indicacion,
          r.dosis,
          r.lineaTratamiento,
          activoVal,
          generadoVal,
          bajaVal,
          mesesVal,
        ];
      })
    : [["Sin registros", "", "", "", "", "", "", "", "", "", "", "", "", "", "", "", 0]];

  wsDatos.addTable({
    name: "TablaPacientes",
    ref: `A${dataHeaderRow}`,
    headerRow: true,
    totalsRow: false,
    style: {
      theme: "TableStyleMedium2",
      showRowStripes: true,
    },
    columns: dataHeaders.map((h) => ({ name: h, filterButton: true })),
    rows: tableRows,
  });

  // Auto-fit column widths on Hoja 5 for 14pt Play font so text & filter arrows are never clipped
  const datosColMaxWidths = dataHeaders.map((h, i) => {
    let maxLen = h.length + 5;
    data.analyzedRows.forEach((r) => {
      const vals = [
        r.codigoAnonimizado,
        r.estado,
        r.pjs,
        r.ciudad,
        r.medico,
        r.aseguradora,
        r.sector,
        r.institucion,
        r.dispensacion,
        r.distribuidor,
        r.indicacion,
        r.dosis,
        r.lineaTratamiento,
        r.fechaActivoYMD ? "00/00/0000" : r.estado === "Activo" ? "Sin fecha disponible" : "",
        r.fechaGeneradoYMD ? "00/00/0000" : r.estado === "Generado" ? "Sin fecha disponible" : "",
        r.fechaBajaYMD ? "00/00/0000" : r.estado === "De baja" ? "Sin fecha disponible" : "",
        "9999",
      ];
      maxLen = Math.max(maxLen, String(vals[i] || "").length + 3);
    });
    return Math.min(54, Math.max(20, Math.ceil(maxLen * 1.45) + 4));
  });
  datosColMaxWidths.forEach((w, idx) => {
    wsDatos.getColumn(idx + 1).width = w;
  });

  // Explicitly style header row & data cells with Play 14pt font and wrapped row heights
  wsDatos.getRow(dataHeaderRow).height = 38;
  for (let c = 1; c <= dataHeaders.length; c++) {
    styleHeaderCell(wsDatos.getCell(dataHeaderRow, c), dataHeaders[c - 1], c >= 14 ? "center" : "left");
  }

  for (let r = dataStartRow; r <= dataEndRow; r++) {
    const rowObj = wsDatos.getRow(r);
    const isAlt = (r - dataStartRow) % 2 === 1;
    const rowBg = isAlt ? PALETTE.slate50 : PALETTE.white;
    let maxRowHeight = 26;
    const analyzedRow = hasRealRows ? data.analyzedRows[r - dataStartRow] : null;

    for (let c = 1; c <= dataHeaders.length; c++) {
      const cell = rowObj.getCell(c);
      const isFormulaCol = c === 17 && Boolean(analyzedRow && !analyzedRow.sinFechaEstado);
      const isMissingDateNotice =
        (c === 14 || c === 15 || c === 16) && cell.value === "Sin fecha disponible";

      cell.font = {
        name: FONT_NAME,
        size: FONT_SIZE,
        bold: c === 1 || c === 2,
        italic: isMissingDateNotice,
        color: {
          argb:
            c === 2 && cell.value === "Activo"
              ? PALETTE.emeraldDark
              : c === 2 && cell.value === "Generado"
              ? PALETTE.amberDark
              : c === 2 && cell.value === "De baja"
              ? PALETTE.roseDark
              : isMissingDateNotice
              ? PALETTE.amberDark
              : isFormulaCol
              ? PALETTE.formulaText
              : PALETTE.slate800,
        },
      };
      cell.fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: {
          argb: isMissingDateNotice
            ? PALETTE.amberBg
            : isFormulaCol
            ? PALETTE.formulaBg
            : rowBg,
        },
      };
      cell.border = thinBorder(PALETTE.slate200);

      if (c === 14 || c === 15 || c === 16) {
        if (!isMissingDateNotice) {
          cell.numFmt = "dd/mm/yyyy";
        }
        cell.alignment = { vertical: "middle", horizontal: "center", wrapText: true };
      } else if (c === 17) {
        cell.numFmt = "#,##0";
        cell.alignment = { vertical: "middle", horizontal: "right", wrapText: true };
      } else if (c === 1 || c === 2 || c === 7) {
        cell.alignment = { vertical: "middle", horizontal: "center", wrapText: true };
      } else {
        cell.alignment = { vertical: "middle", horizontal: "left", wrapText: true };
      }

      if (typeof cell.value === "string" && cell.value.length > 0) {
        const approxChars = Math.max(10, Math.floor(datosColMaxWidths[c - 1] * 0.68));
        maxRowHeight = Math.max(maxRowHeight, estimateWrappedLineHeight(cell.value, approxChars, 26));
      }
    }
    rowObj.height = maxRowHeight;
  }

  configurePrintSetup(wsDatos, {
    orientation: "landscape",
    printArea: `A1:Q${dataEndRow}`,
    fitToHeight: 0,
    printTitlesRow: "1:5",
    generatedLabel: data.generatedDateTimeLabel,
  });

  // ---------------------------------------------------------------------------
  // HOJA 4 – ANÁLISIS ESTADÍSTICO (with live Excel formulas -> Datos analizados)
  // ---------------------------------------------------------------------------
  applyBanner(
    wsEstadistico,
    8,
    "ANÁLISIS ESTADÍSTICO CONSOLIDADO",
    `${data.organization}  |  Alcance: ${data.analysisScopeLabel}  |  Período: ${data.periodLabel}`,
    `Fecha: ${data.generatedDateTimeLabel}`
  );

  wsEstadistico.getRow(4).height = 42;
  wsEstadistico.mergeCells("A4:H4");
  const estLegend = wsEstadistico.getCell("A4");
  estLegend.value =
    "Guía visual:  [Texto oscuro = Categoría / Dato]   |   [Texto azul sobre fondo celeste = Fórmula dinámica]   |   [Negrita con doble borde = Subtotal / Total]";
  estLegend.font = { name: FONT_NAME, size: FONT_SIZE, italic: true, color: { argb: PALETTE.slate700 } };
  estLegend.fill = { type: "pattern", pattern: "solid", fgColor: { argb: PALETTE.slate50 } };
  estLegend.alignment = { vertical: "middle", horizontal: "left", indent: 1, wrapText: true };

  const rngEstado = `'Datos analizados'!$B$${dataStartRow}:$B$${dataEndRow}`;
  const rngCiudad = `'Datos analizados'!$D$${dataStartRow}:$D$${dataEndRow}`;
  const rngMedico = `'Datos analizados'!$E$${dataStartRow}:$E$${dataEndRow}`;
  const rngAseg = `'Datos analizados'!$F$${dataStartRow}:$F$${dataEndRow}`;
  const rngSector = `'Datos analizados'!$G$${dataStartRow}:$G$${dataEndRow}`;
  const rngDisp = `'Datos analizados'!$I$${dataStartRow}:$I$${dataEndRow}`;
  const rngDist = `'Datos analizados'!$J$${dataStartRow}:$J$${dataEndRow}`;
  const rngInd = `'Datos analizados'!$K$${dataStartRow}:$K$${dataEndRow}`;
  const rngLinea = `'Datos analizados'!$M$${dataStartRow}:$M$${dataEndRow}`;
  const rngFechaAct = `'Datos analizados'!$N$${dataStartRow}:$N$${dataEndRow}`;
  const rngFechaGen = `'Datos analizados'!$O$${dataStartRow}:$O$${dataEndRow}`;
  const rngFechaBaja = `'Datos analizados'!$P$${dataStartRow}:$P$${dataEndRow}`;
  const rngMeses = `'Datos analizados'!$Q$${dataStartRow}:$Q$${dataEndRow}`;

  const writeFormulaCount = (cell: ExcelJS.Cell, formula: string, result: number) => {
    cell.value = hasRealRows ? { formula, result } : result;
    cell.font = { name: FONT_NAME, size: FONT_SIZE, color: { argb: PALETTE.formulaText } };
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: PALETTE.formulaBg } };
    cell.numFmt = "#,##0";
    cell.alignment = { vertical: "middle", horizontal: "right" };
    cell.border = thinBorder(PALETTE.slate200);
  };

  const writeFormulaPct = (cell: ExcelJS.Cell, formula: string, result: number) => {
    cell.value = hasRealRows ? { formula, result } : result;
    cell.font = { name: FONT_NAME, size: FONT_SIZE, color: { argb: PALETTE.formulaText } };
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: PALETTE.formulaBg } };
    cell.numFmt = "0%";
    cell.alignment = { vertical: "middle", horizontal: "right" };
    cell.border = thinBorder(PALETTE.slate200);
  };

  const writeTotalCell = (cell: ExcelJS.Cell, formula: string, result: number, numFmt: string) => {
    cell.value = hasRealRows ? { formula, result } : result;
    cell.font = { name: FONT_NAME, size: FONT_SIZE, bold: true, color: { argb: PALETTE.navy } };
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: PALETTE.emeraldBg } };
    cell.numFmt = numFmt;
    cell.alignment = { vertical: "middle", horizontal: "right" };
    cell.border = totalRowBorder();
  };

  let estRow = 6;

  // --- TABLE 1: DISTRIBUCIÓN POR ESTADO (Rows 6..11, 3 states) ---
  const estadoHeaderRow = estRow;
  wsEstadistico.getRow(estRow).height = 30;
  wsEstadistico.mergeCells(estRow, 1, estRow, 3);
  styleHeaderCell(wsEstadistico.getCell(estRow, 1), "1. DISTRIBUCIÓN POR ESTADO DEL PACIENTE");
  styleHeaderCell(wsEstadistico.getCell(estRow, 2), "");
  styleHeaderCell(wsEstadistico.getCell(estRow, 3), "");
  estRow++;

  wsEstadistico.getRow(estRow).height = 32;
  styleSubHeaderCell(wsEstadistico.getCell(estRow, 1), "ESTADO", "left");
  styleSubHeaderCell(wsEstadistico.getCell(estRow, 2), "CANTIDAD", "right");
  styleSubHeaderCell(wsEstadistico.getCell(estRow, 3), "% DEL TOTAL", "right");
  estRow++;

  const estadoDataStart = estRow; // 8
  const estadoItems = [
    { label: "Activo", count: data.activos, ratio: data.rateActivosRatio, color: PALETTE.emeraldDark },
    { label: "Generado", count: data.generados, ratio: data.rateGeneradosRatio, color: PALETTE.amberDark },
    { label: "De baja", count: data.bajas, ratio: data.rateBajasRatio, color: PALETTE.roseDark },
  ];
  const estadoTotalRow = estadoDataStart + estadoItems.length; // 11

  estadoItems.forEach((item, idx) => {
    wsEstadistico.getRow(estRow).height = 26;
    const cLabel = wsEstadistico.getCell(estRow, 1);
    cLabel.value = item.label;
    cLabel.font = { name: FONT_NAME, size: FONT_SIZE, bold: true, color: { argb: item.color } };
    cLabel.fill = { type: "pattern", pattern: "solid", fgColor: { argb: idx % 2 === 1 ? PALETTE.slate50 : PALETTE.white } };
    cLabel.alignment = { vertical: "middle", horizontal: "left", wrapText: true };
    cLabel.border = thinBorder(PALETTE.slate200);

    writeFormulaCount(wsEstadistico.getCell(estRow, 2), `COUNTIF(${rngEstado},A${estRow})`, item.count);
    writeFormulaPct(wsEstadistico.getCell(estRow, 3), `IFERROR(B${estRow}/$B$${estadoTotalRow},0)`, item.ratio);
    estRow++;
  });
  wsEstadistico.getRow(estRow).height = 28;
  const estTotLabel = wsEstadistico.getCell(estRow, 1);
  estTotLabel.value = "Total General";
  estTotLabel.font = { name: FONT_NAME, size: FONT_SIZE, bold: true, color: { argb: PALETTE.navy } };
  estTotLabel.fill = { type: "pattern", pattern: "solid", fgColor: { argb: PALETTE.emeraldBg } };
  estTotLabel.alignment = { vertical: "middle", horizontal: "left", wrapText: true };
  estTotLabel.border = totalRowBorder();
  writeTotalCell(wsEstadistico.getCell(estRow, 2), `SUM(B${estadoDataStart}:B${estRow - 1})`, data.total, "#,##0");
  writeTotalCell(wsEstadistico.getCell(estRow, 3), `IFERROR(B${estRow}/B${estRow},0)`, data.total > 0 ? 1 : 0, "0%");

  // --- TABLE 2: DISTRIBUCIÓN POR SECTOR (Right side, Cols E..H, Rows 6..10) ---
  let secRow = estadoHeaderRow;
  wsEstadistico.mergeCells(secRow, 5, secRow, 8);
  styleHeaderCell(wsEstadistico.getCell(secRow, 5), "2. DISTRIBUCIÓN POR SECTOR DE COBERTURA");
  secRow++;
  styleSubHeaderCell(wsEstadistico.getCell(secRow, 5), "SECTOR", "left");
  styleSubHeaderCell(wsEstadistico.getCell(secRow, 6), "PACIENTES", "right");
  styleSubHeaderCell(wsEstadistico.getCell(secRow, 7), "% DEL TOTAL", "right");
  styleSubHeaderCell(wsEstadistico.getCell(secRow, 8), "ACTIVOS EN SECTOR", "right");
  secRow++;

  const sectorDataStart = secRow; // 8
  const sectorTotalRow = sectorDataStart + 2; // 10
  const sectorItems = [
    {
      label: "Público",
      count: data.publicoCount,
      ratio: data.pubRatio,
      activosSector: data.analyzedRows.filter((r) => r.sector === "Público" && r.estado === "Activo").length,
    },
    {
      label: "Privado",
      count: data.privadoCount,
      ratio: data.privRatio,
      activosSector: data.analyzedRows.filter((r) => r.sector === "Privado" && r.estado === "Activo").length,
    },
  ];
  sectorItems.forEach((item, idx) => {
    const cLabel = wsEstadistico.getCell(secRow, 5);
    cLabel.value = item.label;
    cLabel.font = { name: FONT_NAME, size: FONT_SIZE, bold: true, color: { argb: PALETTE.slate800 } };
    cLabel.fill = { type: "pattern", pattern: "solid", fgColor: { argb: idx % 2 === 1 ? PALETTE.slate50 : PALETTE.white } };
    cLabel.alignment = { vertical: "middle", horizontal: "left", wrapText: true };
    cLabel.border = thinBorder(PALETTE.slate200);

    writeFormulaCount(wsEstadistico.getCell(secRow, 6), `COUNTIF(${rngSector},E${secRow})`, item.count);
    writeFormulaPct(wsEstadistico.getCell(secRow, 7), `IFERROR(F${secRow}/$F$${sectorTotalRow},0)`, item.ratio);
    writeFormulaCount(
      wsEstadistico.getCell(secRow, 8),
      `COUNTIFS(${rngSector},E${secRow},${rngEstado},"Activo")`,
      item.activosSector
    );
    secRow++;
  });
  const secTotLabel = wsEstadistico.getCell(secRow, 5);
  secTotLabel.value = "Total General";
  secTotLabel.font = { name: FONT_NAME, size: FONT_SIZE, bold: true, color: { argb: PALETTE.navy } };
  secTotLabel.fill = { type: "pattern", pattern: "solid", fgColor: { argb: PALETTE.emeraldBg } };
  secTotLabel.alignment = { vertical: "middle", horizontal: "left", wrapText: true };
  secTotLabel.border = totalRowBorder();
  writeTotalCell(wsEstadistico.getCell(secRow, 6), `SUM(F${sectorDataStart}:F${secRow - 1})`, data.total, "#,##0");
  writeTotalCell(wsEstadistico.getCell(secRow, 7), `IFERROR(F${secRow}/F${secRow},0)`, data.total > 0 ? 1 : 0, "0%");
  writeTotalCell(wsEstadistico.getCell(secRow, 8), `SUM(H${sectorDataStart}:H${secRow - 1})`, data.activos, "#,##0");

  estRow = Math.max(estRow, secRow) + 2;

  // --- TABLE 3: LÍNEAS DE TRATAMIENTO ---
  wsEstadistico.getRow(estRow).height = 30;
  wsEstadistico.mergeCells(estRow, 1, estRow, 4);
  styleHeaderCell(wsEstadistico.getCell(estRow, 1), "3. DISTRIBUCIÓN POR LÍNEA DE TRATAMIENTO");
  estRow++;

  wsEstadistico.getRow(estRow).height = 32;
  styleSubHeaderCell(wsEstadistico.getCell(estRow, 1), "LÍNEA TERAPÉUTICA", "left");
  styleSubHeaderCell(wsEstadistico.getCell(estRow, 2), "PACIENTES", "right");
  styleSubHeaderCell(wsEstadistico.getCell(estRow, 3), "% DEL TOTAL", "right");
  styleSubHeaderCell(wsEstadistico.getCell(estRow, 4), "SECTOR PÚBLICO", "right");
  estRow++;

  const lineaDataStart = estRow;
  const lineaTotalRow = lineaDataStart + 4;
  const lineaDefs = [
    {
      label: "1era Línea",
      count: data.l1Count,
      ratio: data.analysisBaseCount > 0 ? data.l1Count / data.analysisBaseCount : 0,
      pub: data.analyzedRows.filter((r) => r.lineaTratamiento.toLowerCase().includes("1") && r.sector === "Público").length,
      formula: `COUNTIF(${rngLinea},"*1*")`,
      pubFormula: `COUNTIFS(${rngLinea},"*1*",${rngSector},"Público")`,
    },
    {
      label: "2da Línea",
      count: data.l2Count,
      ratio: data.analysisBaseCount > 0 ? data.l2Count / data.analysisBaseCount : 0,
      pub: data.analyzedRows.filter((r) => !r.lineaTratamiento.toLowerCase().includes("1") && r.lineaTratamiento.toLowerCase().includes("2") && r.sector === "Público").length,
      formula: `COUNTIF(${rngLinea},"*2*")`,
      pubFormula: `COUNTIFS(${rngLinea},"*2*",${rngSector},"Público")`,
    },
    {
      label: "3era Línea",
      count: data.l3Count,
      ratio: data.analysisBaseCount > 0 ? data.l3Count / data.analysisBaseCount : 0,
      pub: data.analyzedRows.filter((r) => !r.lineaTratamiento.toLowerCase().includes("1") && !r.lineaTratamiento.toLowerCase().includes("2") && r.lineaTratamiento.toLowerCase().includes("3") && r.sector === "Público").length,
      formula: `COUNTIF(${rngLinea},"*3*")`,
      pubFormula: `COUNTIFS(${rngLinea},"*3*",${rngSector},"Público")`,
    },
    {
      label: "Otras / Subsiguientes",
      count: data.lOthersCount,
      ratio: data.analysisBaseCount > 0 ? data.lOthersCount / data.analysisBaseCount : 0,
      pub: data.analyzedRows.filter((r) => !r.lineaTratamiento.toLowerCase().includes("1") && !r.lineaTratamiento.toLowerCase().includes("2") && !r.lineaTratamiento.toLowerCase().includes("3") && r.sector === "Público").length,
      formula: `MAX(0,$B$${estadoTotalRow}-SUM(B${lineaDataStart}:B${lineaDataStart + 2}))`,
      pubFormula: `MAX(0,$F$${sectorDataStart}-SUM(D${lineaDataStart}:D${lineaDataStart + 2}))`,
    },
  ];

  lineaDefs.forEach((ld, idx) => {
    wsEstadistico.getRow(estRow).height = 26;
    const cLabel = wsEstadistico.getCell(estRow, 1);
    cLabel.value = ld.label;
    cLabel.font = { name: FONT_NAME, size: FONT_SIZE, color: { argb: PALETTE.slate800 } };
    cLabel.fill = { type: "pattern", pattern: "solid", fgColor: { argb: idx % 2 === 1 ? PALETTE.slate50 : PALETTE.white } };
    cLabel.alignment = { vertical: "middle", horizontal: "left", wrapText: true };
    cLabel.border = thinBorder(PALETTE.slate200);

    writeFormulaCount(wsEstadistico.getCell(estRow, 2), ld.formula, ld.count);
    writeFormulaPct(wsEstadistico.getCell(estRow, 3), `IFERROR(B${estRow}/$B$${lineaTotalRow},0)`, ld.ratio);
    writeFormulaCount(wsEstadistico.getCell(estRow, 4), ld.pubFormula, ld.pub);
    estRow++;
  });
  wsEstadistico.getRow(estRow).height = 28;
  const linTotCell = wsEstadistico.getCell(estRow, 1);
  linTotCell.value = "Total General";
  linTotCell.font = { name: FONT_NAME, size: FONT_SIZE, bold: true, color: { argb: PALETTE.navy } };
  linTotCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: PALETTE.emeraldBg } };
  linTotCell.alignment = { vertical: "middle", horizontal: "left", wrapText: true };
  linTotCell.border = totalRowBorder();
  writeTotalCell(wsEstadistico.getCell(estRow, 2), `SUM(B${lineaDataStart}:B${estRow - 1})`, data.total, "#,##0");
  writeTotalCell(wsEstadistico.getCell(estRow, 3), `IFERROR(B${estRow}/B${estRow},0)`, data.total > 0 ? 1 : 0, "0%");
  writeTotalCell(wsEstadistico.getCell(estRow, 4), `SUM(D${lineaDataStart}:D${estRow - 1})`, data.publicoCount, "#,##0");

  // --- Helper to render Top 10 / Category table with Subtotals & Total General ---
  const renderCategoryTable = (opts: {
    startRow: number;
    title: string;
    colHeader: string;
    items: typeof data.topCiudades;
    allItemsCountSum: number;
    rangeRef: string;
    includeSectorCols?: boolean;
  }) => {
    let r = opts.startRow;
    const totalCols = opts.includeSectorCols ? 5 : 3;
    wsEstadistico.getRow(r).height = 30;
    wsEstadistico.mergeCells(r, 1, r, totalCols);
    styleHeaderCell(wsEstadistico.getCell(r, 1), opts.title);
    r++;

    wsEstadistico.getRow(r).height = 32;
    styleSubHeaderCell(wsEstadistico.getCell(r, 1), opts.colHeader, "left");
    styleSubHeaderCell(wsEstadistico.getCell(r, 2), "PACIENTES", "right");
    styleSubHeaderCell(wsEstadistico.getCell(r, 3), "% DEL TOTAL", "right");
    if (opts.includeSectorCols) {
      styleSubHeaderCell(wsEstadistico.getCell(r, 4), "PÚBLICO", "right");
      styleSubHeaderCell(wsEstadistico.getCell(r, 5), "PRIVADO", "right");
    }
    r++;

    const rowsList = opts.items.length > 0 ? opts.items : [{ name: "Sin registros", count: 0, pct: 0, exactRatio: 0, publico: 0, privado: 0 }];
    const dStart = r;
    const subtotalRow = dStart + rowsList.length;
    const otrosRow = subtotalRow + 1;
    const totGenRow = otrosRow + 1;

    rowsList.forEach((item, idx) => {
      wsEstadistico.getRow(r).height = estimateWrappedLineHeight(item.name, 34, 26);
      const cName = wsEstadistico.getCell(r, 1);
      cName.value = item.name;
      cName.font = { name: FONT_NAME, size: FONT_SIZE, color: { argb: PALETTE.slate800 } };
      cName.fill = { type: "pattern", pattern: "solid", fgColor: { argb: idx % 2 === 1 ? PALETTE.slate50 : PALETTE.white } };
      cName.alignment = { vertical: "middle", horizontal: "left", wrapText: true };
      cName.border = thinBorder(PALETTE.slate200);

      writeFormulaCount(wsEstadistico.getCell(r, 2), `COUNTIF(${opts.rangeRef},A${r})`, item.count);
      writeFormulaPct(wsEstadistico.getCell(r, 3), `IFERROR(B${r}/$B$${totGenRow},0)`, item.exactRatio);
      if (opts.includeSectorCols) {
        writeFormulaCount(wsEstadistico.getCell(r, 4), `COUNTIFS(${opts.rangeRef},A${r},${rngSector},"Público")`, item.publico);
        writeFormulaCount(wsEstadistico.getCell(r, 5), `COUNTIFS(${opts.rangeRef},A${r},${rngSector},"Privado")`, item.privado);
      }
      r++;
    });

    const topSum = rowsList.reduce((acc, it) => acc + it.count, 0);
    const topPubSum = rowsList.reduce((acc, it) => acc + it.publico, 0);
    const topPrivSum = rowsList.reduce((acc, it) => acc + it.privado, 0);
    const othersCount = Math.max(0, opts.allItemsCountSum - topSum);
    const othersPub = Math.max(0, data.publicoCount - topPubSum);
    const othersPriv = Math.max(0, data.privadoCount - topPrivSum);

    // Subtotal Top
    wsEstadistico.getRow(r).height = 26;
    const subLabel = wsEstadistico.getCell(r, 1);
    subLabel.value = `Subtotal Top ${rowsList.length}`;
    subLabel.font = { name: FONT_NAME, size: FONT_SIZE, bold: true, color: { argb: PALETTE.slate700 } };
    subLabel.fill = { type: "pattern", pattern: "solid", fgColor: { argb: PALETTE.slate100 } };
    subLabel.alignment = { vertical: "middle", horizontal: "left", wrapText: true };
    subLabel.border = thinBorder(PALETTE.slate200);
    writeFormulaCount(wsEstadistico.getCell(r, 2), `SUM(B${dStart}:B${r - 1})`, topSum);
    writeFormulaPct(wsEstadistico.getCell(r, 3), `IFERROR(B${r}/$B$${totGenRow},0)`, opts.allItemsCountSum > 0 ? topSum / opts.allItemsCountSum : 0);
    if (opts.includeSectorCols) {
      writeFormulaCount(wsEstadistico.getCell(r, 4), `SUM(D${dStart}:D${r - 1})`, topPubSum);
      writeFormulaCount(wsEstadistico.getCell(r, 5), `SUM(E${dStart}:E${r - 1})`, topPrivSum);
    }
    r++;

    // Resto de categorías
    wsEstadistico.getRow(r).height = 26;
    const othLabel = wsEstadistico.getCell(r, 1);
    othLabel.value = "Resto de categorías";
    othLabel.font = { name: FONT_NAME, size: FONT_SIZE, italic: true, color: { argb: PALETTE.slate500 } };
    othLabel.fill = { type: "pattern", pattern: "solid", fgColor: { argb: PALETTE.white } };
    othLabel.alignment = { vertical: "middle", horizontal: "left", wrapText: true };
    othLabel.border = thinBorder(PALETTE.slate200);
    writeFormulaCount(wsEstadistico.getCell(r, 2), `MAX(0,$B$${estadoTotalRow}-B${subtotalRow})`, othersCount);
    writeFormulaPct(wsEstadistico.getCell(r, 3), `IFERROR(B${r}/$B$${totGenRow},0)`, opts.allItemsCountSum > 0 ? othersCount / opts.allItemsCountSum : 0);
    if (opts.includeSectorCols) {
      writeFormulaCount(wsEstadistico.getCell(r, 4), `MAX(0,$F$${sectorDataStart}-D${subtotalRow})`, othersPub);
      writeFormulaCount(wsEstadistico.getCell(r, 5), `MAX(0,$F$${sectorDataStart + 1}-E${subtotalRow})`, othersPriv);
    }
    r++;

    // Total General
    wsEstadistico.getRow(r).height = 28;
    const totLabel = wsEstadistico.getCell(r, 1);
    totLabel.value = "Total General";
    totLabel.font = { name: FONT_NAME, size: FONT_SIZE, bold: true, color: { argb: PALETTE.navy } };
    totLabel.fill = { type: "pattern", pattern: "solid", fgColor: { argb: PALETTE.emeraldBg } };
    totLabel.alignment = { vertical: "middle", horizontal: "left", wrapText: true };
    totLabel.border = totalRowBorder();
    writeTotalCell(wsEstadistico.getCell(r, 2), `B${subtotalRow}+B${otrosRow}`, opts.allItemsCountSum, "#,##0");
    writeTotalCell(wsEstadistico.getCell(r, 3), `IFERROR(B${r}/B${r},0)`, opts.allItemsCountSum > 0 ? 1 : 0, "0%");
    if (opts.includeSectorCols) {
      writeTotalCell(wsEstadistico.getCell(r, 4), `D${subtotalRow}+D${otrosRow}`, data.publicoCount, "#,##0");
      writeTotalCell(wsEstadistico.getCell(r, 5), `E${subtotalRow}+E${otrosRow}`, data.privadoCount, "#,##0");
    }

    return { dStart, dEnd: dStart + rowsList.length - 1, nextRow: r + 2 };
  };

  estRow += 2;

  // --- TABLE 4: TOP 10 CIUDADES ---
  const ciudadesRangeInfo = renderCategoryTable({
    startRow: estRow,
    title: "4. TOP 10 SEDES / CIUDADES",
    colHeader: "CIUDAD / SEDE",
    items: data.topCiudades,
    allItemsCountSum: data.analysisBaseCount,
    rangeRef: rngCiudad,
    includeSectorCols: true,
  });
  estRow = ciudadesRangeInfo.nextRow;

  // --- TABLE 5: TOP 10 ASEGURADORAS ---
  const asegRangeInfo = renderCategoryTable({
    startRow: estRow,
    title: "5. TOP 10 COBERTURA DE ASEGURADORAS",
    colHeader: "ASEGURADORA",
    items: data.topAseguradoras,
    allItemsCountSum: data.analysisBaseCount,
    rangeRef: rngAseg,
    includeSectorCols: true,
  });
  estRow = asegRangeInfo.nextRow;

  // --- TABLE 6: TOP 10 MÉDICOS ---
  const medicosRangeInfo = renderCategoryTable({
    startRow: estRow,
    title: "6. TOP 10 MÉDICOS TRATANTES",
    colHeader: "MÉDICO TRATANTE",
    items: data.topMedicos,
    allItemsCountSum: data.analysisBaseCount,
    rangeRef: rngMedico,
    includeSectorCols: false,
  });
  estRow = medicosRangeInfo.nextRow;

  // --- TABLE 7: TOP 10 INDICACIONES ---
  const indRangeInfo = renderCategoryTable({
    startRow: estRow,
    title: "7. TOP 10 INDICACIONES CLÍNICAS",
    colHeader: "INDICACIÓN CLÍNICA",
    items: data.topIndicaciones,
    allItemsCountSum: data.analysisBaseCount,
    rangeRef: rngInd,
    includeSectorCols: false,
  });
  estRow = indRangeInfo.nextRow;

  // --- TABLE 8: CANALES DE DISPENSACIÓN ---
  const dispRangeInfo = renderCategoryTable({
    startRow: estRow,
    title: "8. CANALES DE DISPENSACIÓN",
    colHeader: "CANAL DE DISPENSACIÓN",
    items: data.allDispensaciones.slice(0, 10),
    allItemsCountSum: data.analysisBaseCount,
    rangeRef: rngDisp,
    includeSectorCols: false,
  });
  estRow = dispRangeInfo.nextRow;

  // --- TABLE 9: DISTRIBUIDORES ---
  const distRangeInfo = renderCategoryTable({
    startRow: estRow,
    title: "9. DISTRIBUIDORES DE ABASTECIMIENTO",
    colHeader: "DISTRIBUIDOR",
    items: data.allDistribuidores.slice(0, 10),
    allItemsCountSum: data.analysisBaseCount,
    rangeRef: rngDist,
    includeSectorCols: false,
  });
  estRow = distRangeInfo.nextRow;

  // --- TABLE 10: EVOLUCIÓN TEMPORAL POR FECHA DE ESTADO (POR MES) ---
  wsEstadistico.getRow(estRow).height = 30;
  wsEstadistico.mergeCells(estRow, 1, estRow, 6);
  styleHeaderCell(wsEstadistico.getCell(estRow, 1), "10. EVOLUCIÓN TEMPORAL POR FECHA DE ESTADO (POR MES)");
  estRow++;

  wsEstadistico.getRow(estRow).height = 32;
  styleSubHeaderCell(wsEstadistico.getCell(estRow, 1), "PERÍODO (MM/AAAA)", "center");
  styleSubHeaderCell(wsEstadistico.getCell(estRow, 2), "REGISTROS DEL MES", "right");
  styleSubHeaderCell(wsEstadistico.getCell(estRow, 3), "% DEL TOTAL", "right");
  styleSubHeaderCell(wsEstadistico.getCell(estRow, 4), "ACUMULADO", "right");
  styleSubHeaderCell(wsEstadistico.getCell(estRow, 5), "GENERADOS DEL MES", "right");
  styleSubHeaderCell(wsEstadistico.getCell(estRow, 6), "BAJAS DEL MES", "right");
  estRow++;

  const tempDataStart = estRow;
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
  const tempTotalRow = tempDataStart + tempPoints.length;

  tempPoints.forEach((pt, idx) => {
    wsEstadistico.getRow(estRow).height = 26;
    const cLabel = wsEstadistico.getCell(estRow, 1);
    cLabel.value = pt.label;
    cLabel.font = { name: FONT_NAME, size: FONT_SIZE, bold: true, color: { argb: PALETTE.slate800 } };
    cLabel.fill = { type: "pattern", pattern: "solid", fgColor: { argb: idx % 2 === 1 ? PALETTE.slate50 : PALETTE.white } };
    cLabel.alignment = { vertical: "middle", horizontal: "center" };
    cLabel.border = thinBorder(PALETTE.slate200);

    const stateDateFormula = [
      `COUNTIFS(${rngEstado},"Activo",${rngFechaAct},">="&DATE(${pt.year},${pt.month},1),${rngFechaAct},"<="&EOMONTH(DATE(${pt.year},${pt.month},1),0))`,
      `COUNTIFS(${rngEstado},"Generado",${rngFechaGen},">="&DATE(${pt.year},${pt.month},1),${rngFechaGen},"<="&EOMONTH(DATE(${pt.year},${pt.month},1),0))`,
      `COUNTIFS(${rngEstado},"De baja",${rngFechaBaja},">="&DATE(${pt.year},${pt.month},1),${rngFechaBaja},"<="&EOMONTH(DATE(${pt.year},${pt.month},1),0))`,
    ].join("+");

    writeFormulaCount(wsEstadistico.getCell(estRow, 2), stateDateFormula, pt.registros);
    writeFormulaPct(wsEstadistico.getCell(estRow, 3), `IFERROR(B${estRow}/$B$${tempTotalRow},0)`, data.total > 0 ? pt.registros / data.total : 0);
    writeFormulaCount(wsEstadistico.getCell(estRow, 4), `SUM($B$${tempDataStart}:B${estRow})`, pt.acumulado);

    const genFormula = `COUNTIFS(${rngFechaGen},">="&DATE(${pt.year},${pt.month},1),${rngFechaGen},"<="&EOMONTH(DATE(${pt.year},${pt.month},1),0))`;
    writeFormulaCount(wsEstadistico.getCell(estRow, 5), genFormula, pt.generados);

    const bajaFormula = `COUNTIFS(${rngFechaBaja},">="&DATE(${pt.year},${pt.month},1),${rngFechaBaja},"<="&EOMONTH(DATE(${pt.year},${pt.month},1),0))`;
    writeFormulaCount(wsEstadistico.getCell(estRow, 6), bajaFormula, pt.bajas);
    estRow++;
  });

  wsEstadistico.getRow(estRow).height = 28;
  const tTotLabel = wsEstadistico.getCell(estRow, 1);
  tTotLabel.value = "Total Período";
  tTotLabel.font = { name: FONT_NAME, size: FONT_SIZE, bold: true, color: { argb: PALETTE.navy } };
  tTotLabel.fill = { type: "pattern", pattern: "solid", fgColor: { argb: PALETTE.emeraldBg } };
  tTotLabel.alignment = { vertical: "middle", horizontal: "center", wrapText: true };
  tTotLabel.border = totalRowBorder();

  const totalDatedReg = tempPoints.reduce((acc, p) => acc + p.registros, 0);
  const totalDatedGen = tempPoints.reduce((acc, p) => acc + p.generados, 0);
  const totalDatedBajas = tempPoints.reduce((acc, p) => acc + p.bajas, 0);
  writeTotalCell(wsEstadistico.getCell(estRow, 2), `SUM(B${tempDataStart}:B${estRow - 1})`, totalDatedReg, "#,##0");
  writeTotalCell(wsEstadistico.getCell(estRow, 3), `IFERROR(B${estRow}/B${estRow},0)`, totalDatedReg > 0 ? 1 : 0, "0%");
  writeTotalCell(wsEstadistico.getCell(estRow, 4), `MAX(D${tempDataStart}:D${estRow - 1})`, totalDatedReg, "#,##0");
  writeTotalCell(wsEstadistico.getCell(estRow, 5), `SUM(E${tempDataStart}:E${estRow - 1})`, totalDatedGen, "#,##0");
  writeTotalCell(wsEstadistico.getCell(estRow, 6), `SUM(F${tempDataStart}:F${estRow - 1})`, totalDatedBajas, "#,##0");
  const tempDataEnd = estRow - 1;
  estRow++;

  // Conditional formatting on Hoja 4 (% columns)
  wsEstadistico.addConditionalFormatting({
    ref: `C${ciudadesRangeInfo.dStart}:C${ciudadesRangeInfo.dEnd}`,
    rules: [
      {
        type: "dataBar",
        priority: 1,
        cfvo: [{ type: "min" }, { type: "max" }],
        color: { argb: "FF10B981" },
      } as any,
    ],
  });
  wsEstadistico.addConditionalFormatting({
    ref: `C${asegRangeInfo.dStart}:C${asegRangeInfo.dEnd}`,
    rules: [
      {
        type: "dataBar",
        priority: 2,
        cfvo: [{ type: "min" }, { type: "max" }],
        color: { argb: "FF0EA5E9" },
      } as any,
    ],
  });

  const maxEstColALen = Math.max(
    30,
    ...data.topCiudades.map((c) => c.name.length),
    ...data.topAseguradoras.map((c) => c.name.length),
    ...data.topMedicos.map((c) => c.name.length),
    ...data.topIndicaciones.map((c) => c.name.length),
    ...data.allDispensaciones.slice(0, 10).map((c) => c.name.length),
    ...data.allDistribuidores.slice(0, 10).map((c) => c.name.length)
  );
  wsEstadistico.getColumn(1).width = Math.min(54, Math.max(42, Math.ceil(maxEstColALen * 1.35) + 4));
  wsEstadistico.getColumn(2).width = 24;
  wsEstadistico.getColumn(3).width = 22;
  wsEstadistico.getColumn(4).width = 24;
  wsEstadistico.getColumn(5).width = 34;
  wsEstadistico.getColumn(6).width = 24;
  wsEstadistico.getColumn(7).width = 22;
  wsEstadistico.getColumn(8).width = 26;

  configurePrintSetup(wsEstadistico, {
    orientation: "landscape",
    printArea: `A1:H${estRow}`,
    fitToHeight: 0,
    printTitlesRow: "1:4",
    generatedLabel: data.generatedDateTimeLabel,
  });

  // ---------------------------------------------------------------------------
  // HOJA 3 – INDICADORES KPI (14 KPIs, rows 6..19)
  // ---------------------------------------------------------------------------
  applyBanner(
    wsKpi,
    7,
    "INDICADORES CLAVE DE DESEMPEÑO (KPI)",
    `${data.organization}  |  Período: ${data.periodLabel}`,
    `Registros: ${data.total}`
  );

  wsKpi.getRow(4).height = 42;
  wsKpi.mergeCells("A4:G4");
  const kpiLegend = wsKpi.getCell("A4");
  kpiLegend.value =
    "Diferenciación visual:   [Texto oscuro = Definición]   |   [Texto azul sobre celeste = Fórmula vinculada]   |   [Formato condicional en Porcentaje]";
  kpiLegend.font = { name: FONT_NAME, size: FONT_SIZE, italic: true, color: { argb: PALETTE.slate700 } };
  kpiLegend.fill = { type: "pattern", pattern: "solid", fgColor: { argb: PALETTE.slate50 } };
  kpiLegend.alignment = { vertical: "middle", horizontal: "left", indent: 1, wrapText: true };

  const kpiHeaders = [
    "Código",
    "Nombre del Indicador",
    "Descripción",
    "Resultado",
    "Unidad de Medida",
    "Porcentaje",
    "Fórmula o Metodología de Cálculo",
  ];
  wsKpi.getRow(5).height = 38;
  kpiHeaders.forEach((h, i) => {
    styleHeaderCell(wsKpi.getCell(5, i + 1), h, i === 3 || i === 5 ? "right" : i === 0 || i === 4 ? "center" : "left");
  });

  // Formulas for each KPI row (rows 6..19)
  const kpiFormulas: { resFormula: string; pctFormula: string | null; numFmt: string }[] = [
    { resFormula: `COUNTA('Datos analizados'!$A$${dataStartRow}:$A$${dataEndRow})`, pctFormula: `IF(D6>0,1,0)`, numFmt: "#,##0" }, // KPI-01 Total (row 6)
    { resFormula: `COUNTIF(${rngEstado},"Activo")`, pctFormula: `IFERROR(D7/$D$6,0)`, numFmt: "#,##0" }, // KPI-02 Activos (row 7)
    { resFormula: `COUNTIF(${rngEstado},"Generado")`, pctFormula: `IFERROR(D8/$D$6,0)`, numFmt: "#,##0" }, // KPI-03 Generados (row 8)
    { resFormula: `COUNTIF(${rngEstado},"De baja")`, pctFormula: `IFERROR(D9/$D$6,0)`, numFmt: "#,##0" }, // KPI-04 De baja (row 9)
    { resFormula: `COUNTIF(${rngSector},"Público")`, pctFormula: `IFERROR(D10/$D$6,0)`, numFmt: "#,##0" }, // KPI-05 Público (row 10)
    { resFormula: `COUNTIF(${rngSector},"Privado")`, pctFormula: `IFERROR(D11/$D$6,0)`, numFmt: "#,##0" }, // KPI-06 Privado (row 11)
    { resFormula: `'Análisis estadístico'!B${lineaDataStart}`, pctFormula: `IFERROR(D12/$D$6,0)`, numFmt: "#,##0" }, // KPI-07 L1 (row 12)
    { resFormula: `'Análisis estadístico'!B${lineaDataStart + 1}`, pctFormula: `IFERROR(D13/$D$6,0)`, numFmt: "#,##0" }, // KPI-08 L2 (row 13)
    { resFormula: `'Análisis estadístico'!B${lineaDataStart + 2}+'Análisis estadístico'!B${lineaDataStart + 3}`, pctFormula: `IFERROR(D14/$D$6,0)`, numFmt: "#,##0" }, // KPI-09 L3+ (row 14)
    { resFormula: `IFERROR(AVERAGE(${rngMeses}),0)`, pctFormula: null, numFmt: "#,##0.0" }, // KPI-10 Avg months (row 15)
    { resFormula: `IFERROR(MAX(${rngMeses}),0)`, pctFormula: null, numFmt: "#,##0" }, // KPI-11 Max months (row 16)
    { resFormula: `IFERROR(MIN(${rngMeses}),0)`, pctFormula: null, numFmt: "#,##0" }, // KPI-12 Min months (row 17)
    { resFormula: `COUNTIF('Análisis estadístico'!$B$${ciudadesRangeInfo.dStart}:$B$${ciudadesRangeInfo.dEnd},">0")`, pctFormula: null, numFmt: "#,##0" }, // KPI-13 Cities (row 18)
    { resFormula: `COUNTIF('Análisis estadístico'!$B$${asegRangeInfo.dStart}:$B$${asegRangeInfo.dEnd},">0")`, pctFormula: null, numFmt: "#,##0" }, // KPI-14 Insurers (row 19)
  ];

  const kpiStartRow = 6;
  data.kpis.forEach((k, idx) => {
    const r = kpiStartRow + idx;
    const fInfo = kpiFormulas[idx];
    const rowBg = idx % 2 === 1 ? PALETTE.slate50 : PALETTE.white;

    const neededHeight = Math.max(
      42,
      estimateWrappedLineHeight(k.nombre, 28, 34),
      estimateWrappedLineHeight(k.descripcion, 40, 34),
      estimateWrappedLineHeight(k.metodologia, 42, 34)
    );
    wsKpi.getRow(r).height = neededHeight;

    const cCode = wsKpi.getCell(r, 1);
    cCode.value = k.codigo;
    cCode.font = { name: FONT_NAME, size: FONT_SIZE, bold: true, color: { argb: PALETTE.navy } };
    cCode.fill = { type: "pattern", pattern: "solid", fgColor: { argb: rowBg } };
    cCode.alignment = { vertical: "middle", horizontal: "center", wrapText: true };
    cCode.border = thinBorder(PALETTE.slate200);

    const cName = wsKpi.getCell(r, 2);
    cName.value = k.nombre;
    cName.font = { name: FONT_NAME, size: FONT_SIZE, bold: true, color: { argb: PALETTE.slate800 } };
    cName.fill = { type: "pattern", pattern: "solid", fgColor: { argb: rowBg } };
    cName.alignment = { vertical: "middle", horizontal: "left", wrapText: true };
    cName.border = thinBorder(PALETTE.slate200);

    const cDesc = wsKpi.getCell(r, 3);
    cDesc.value = k.descripcion;
    cDesc.font = { name: FONT_NAME, size: FONT_SIZE, color: { argb: PALETTE.slate700 } };
    cDesc.fill = { type: "pattern", pattern: "solid", fgColor: { argb: rowBg } };
    cDesc.alignment = { vertical: "middle", horizontal: "left", wrapText: true };
    cDesc.border = thinBorder(PALETTE.slate200);

    const cRes = wsKpi.getCell(r, 4);
    cRes.value = hasRealRows ? { formula: fInfo.resFormula, result: k.resultado } : k.resultado;
    cRes.font = { name: FONT_NAME, size: FONT_SIZE, bold: true, color: { argb: PALETTE.formulaText } };
    cRes.fill = { type: "pattern", pattern: "solid", fgColor: { argb: PALETTE.formulaBg } };
    cRes.numFmt = fInfo.numFmt;
    cRes.alignment = { vertical: "middle", horizontal: "right" };
    cRes.border = thinBorder(PALETTE.slate200);

    const cUnit = wsKpi.getCell(r, 5);
    cUnit.value = k.unidad;
    cUnit.font = { name: FONT_NAME, size: FONT_SIZE, color: { argb: PALETTE.slate500 } };
    cUnit.fill = { type: "pattern", pattern: "solid", fgColor: { argb: rowBg } };
    cUnit.alignment = { vertical: "middle", horizontal: "center", wrapText: true };
    cUnit.border = thinBorder(PALETTE.slate200);

    const cPct = wsKpi.getCell(r, 6);
    if (fInfo.pctFormula !== null && k.porcentajeRatio !== null) {
      cPct.value = hasRealRows ? { formula: fInfo.pctFormula, result: k.porcentajeRatio } : k.porcentajeRatio;
      cPct.numFmt = "0%";
      cPct.font = { name: FONT_NAME, size: FONT_SIZE, bold: true, color: { argb: PALETTE.formulaText } };
      cPct.fill = { type: "pattern", pattern: "solid", fgColor: { argb: PALETTE.formulaBg } };
      cPct.alignment = { vertical: "middle", horizontal: "right" };
    } else {
      cPct.value = "N/A";
      cPct.font = { name: FONT_NAME, size: FONT_SIZE, italic: true, color: { argb: PALETTE.slate500 } };
      cPct.fill = { type: "pattern", pattern: "solid", fgColor: { argb: rowBg } };
      cPct.alignment = { vertical: "middle", horizontal: "center" };
    }
    cPct.border = thinBorder(PALETTE.slate200);

    const cMet = wsKpi.getCell(r, 7);
    cMet.value = k.metodologia;
    cMet.font = { name: FONT_NAME, size: FONT_SIZE, color: { argb: PALETTE.slate500 } };
    cMet.fill = { type: "pattern", pattern: "solid", fgColor: { argb: rowBg } };
    cMet.alignment = { vertical: "middle", horizontal: "left", wrapText: true };
    cMet.border = thinBorder(PALETTE.slate200);
  });

  const kpiEndRow = kpiStartRow + data.kpis.length - 1;

  // Conditional formatting on KPI % column
  wsKpi.addConditionalFormatting({
    ref: "F7:F7",
    rules: [
      {
        type: "cellIs",
        operator: "greaterThan",
        formulae: [0.499],
        priority: 1,
        style: {
          fill: { type: "pattern", pattern: "solid", bgColor: { argb: `FF${PALETTE.emeraldBg}` } },
          font: { name: FONT_NAME, size: FONT_SIZE, bold: true, color: { argb: `FF${PALETTE.emeraldDark}` } },
        },
      },
    ],
  });
  wsKpi.addConditionalFormatting({
    ref: "F8:F8",
    rules: [
      {
        type: "cellIs",
        operator: "greaterThan",
        formulae: [0.199],
        priority: 2,
        style: {
          fill: { type: "pattern", pattern: "solid", bgColor: { argb: `FF${PALETTE.amberBg}` } },
          font: { name: FONT_NAME, size: FONT_SIZE, bold: true, color: { argb: `FF${PALETTE.amberDark}` } },
        },
      },
    ],
  });
  wsKpi.addConditionalFormatting({
    ref: "F9:F9",
    rules: [
      {
        type: "cellIs",
        operator: "greaterThan",
        formulae: [0.199],
        priority: 3,
        style: {
          fill: { type: "pattern", pattern: "solid", bgColor: { argb: `FF${PALETTE.roseBg}` } },
          font: { name: FONT_NAME, size: FONT_SIZE, bold: true, color: { argb: `FF${PALETTE.roseDark}` } },
        },
      },
    ],
  });
  wsKpi.addConditionalFormatting({
    ref: "F10:F14",
    rules: [
      {
        type: "cellIs",
        operator: "greaterThan",
        formulae: [0.499],
        priority: 4,
        style: {
          fill: { type: "pattern", pattern: "solid", bgColor: { argb: `FF${PALETTE.emeraldBg}` } },
          font: { name: FONT_NAME, size: FONT_SIZE, bold: true, color: { argb: `FF${PALETTE.emeraldDark}` } },
        },
      },
    ],
  });

  wsKpi.getColumn(1).width = 18;
  wsKpi.getColumn(2).width = 42;
  wsKpi.getColumn(3).width = 58;
  wsKpi.getColumn(4).width = 20;
  wsKpi.getColumn(5).width = 24;
  wsKpi.getColumn(6).width = 20;
  wsKpi.getColumn(7).width = 60;

  configurePrintSetup(wsKpi, {
    orientation: "landscape",
    printArea: `A1:G${kpiEndRow}`,
    fitToHeight: 1,
    printTitlesRow: "1:5",
    generatedLabel: data.generatedDateTimeLabel,
  });

  // ---------------------------------------------------------------------------
  // HOJA 1 – RESUMEN EJECUTIVO (linked via formulas to Indicadores KPI)
  // ---------------------------------------------------------------------------
  const logoBase64 = await renderAstraZenecaLogoPngBase64();
  applyBanner(
    wsResumen,
    8,
    "RESUMEN EJECUTIVO — ANÁLISIS DE PACIENTES",
    data.organization,
    `Fecha: ${data.generatedDateTimeLabel}`,
    Boolean(logoBase64)
  );

  if (logoBase64) {
    const logoId = wb.addImage({ base64: logoBase64, extension: "png" });
    wsResumen.addImage(logoId, {
      tl: { col: 0.15, row: 0.1 },
      ext: { width: 46, height: 46 },
    });
  }

  // Metadata block (rows 5..6)
  wsResumen.getRow(4).height = 10;
  const metaPairs = [
    ["Aplicación:", `${data.appName} — Consola Médica`, "Fecha y hora:", data.generatedDateTimeLabel],
    ["Período analizado:", data.periodLabel, "Filtro de estado:", data.statusFilterLabel],
  ];
  metaPairs.forEach((mp, idx) => {
    const r = 5 + idx;
    wsResumen.getRow(r).height = Math.max(
      28,
      estimateWrappedLineHeight(mp[1], 45, 28),
      estimateWrappedLineHeight(mp[3], 45, 28)
    );
    wsResumen.mergeCells(r, 2, r, 4);
    wsResumen.mergeCells(r, 6, r, 8);

    const k1 = wsResumen.getCell(r, 1);
    k1.value = mp[0];
    k1.font = { name: FONT_NAME, size: FONT_SIZE, bold: true, color: { argb: PALETTE.slate700 } };
    k1.fill = { type: "pattern", pattern: "solid", fgColor: { argb: PALETTE.slate100 } };
    k1.alignment = { vertical: "middle", horizontal: "left", wrapText: true };
    k1.border = thinBorder(PALETTE.slate200);

    const v1 = wsResumen.getCell(r, 2);
    v1.value = mp[1];
    v1.font = { name: FONT_NAME, size: FONT_SIZE, color: { argb: PALETTE.slate800 } };
    v1.fill = { type: "pattern", pattern: "solid", fgColor: { argb: PALETTE.white } };
    v1.alignment = { vertical: "middle", horizontal: "left", wrapText: true };
    v1.border = thinBorder(PALETTE.slate200);

    const k2 = wsResumen.getCell(r, 5);
    k2.value = mp[2];
    k2.font = { name: FONT_NAME, size: FONT_SIZE, bold: true, color: { argb: PALETTE.slate700 } };
    k2.fill = { type: "pattern", pattern: "solid", fgColor: { argb: PALETTE.slate100 } };
    k2.alignment = { vertical: "middle", horizontal: "left", wrapText: true };
    k2.border = thinBorder(PALETTE.slate200);

    const v2 = wsResumen.getCell(r, 6);
    v2.value = mp[3];
    v2.font = { name: FONT_NAME, size: FONT_SIZE, bold: idx === 1, color: { argb: PALETTE.slate800 } };
    v2.fill = { type: "pattern", pattern: "solid", fgColor: { argb: PALETTE.white } };
    v2.alignment = { vertical: "middle", horizontal: "left", wrapText: true };
    v2.border = thinBorder(PALETTE.slate200);
  });

  // Visual KPI Cards (rows 8..10) covering all 3 states + Total
  wsResumen.getRow(7).height = 12;
  const kpiCards = [
    {
      colStart: 1,
      colEnd: 2,
      title: "PACIENTES ACTIVOS",
      valFormula: `'Indicadores KPI'!D7`,
      valResult: data.activos,
      pctFormula: `'Indicadores KPI'!F7`,
      pctResult: data.rateActivosRatio,
      pctFmt: "0%",
      sub: "Estado Activo",
      bg: PALETTE.emeraldBg,
      border: PALETTE.emerald,
      textColor: PALETTE.emeraldDark,
    },
    {
      colStart: 3,
      colEnd: 4,
      title: "PACIENTES GENERADOS",
      valFormula: `'Indicadores KPI'!D8`,
      valResult: data.generados,
      pctFormula: `'Indicadores KPI'!F8`,
      pctResult: data.rateGeneradosRatio,
      pctFmt: "0%",
      sub: "Estado Generado",
      bg: PALETTE.amberBg,
      border: PALETTE.amber,
      textColor: PALETTE.amberDark,
    },
    {
      colStart: 5,
      colEnd: 6,
      title: "PACIENTES DE BAJA",
      valFormula: `'Indicadores KPI'!D9`,
      valResult: data.bajas,
      pctFormula: `'Indicadores KPI'!F9`,
      pctResult: data.rateBajasRatio,
      pctFmt: "0%",
      sub: "Estado De baja",
      bg: PALETTE.roseBg,
      border: PALETTE.rose,
      textColor: PALETTE.roseDark,
    },
    {
      colStart: 7,
      colEnd: 8,
      title: "TOTAL ANALIZADOS",
      valFormula: `'Indicadores KPI'!D6`,
      valResult: data.total,
      pctFormula: `'Indicadores KPI'!F6`,
      pctResult: data.total > 0 ? 1 : 0,
      pctFmt: "0%",
      sub: "Base filtrada evaluada",
      bg: PALETTE.slate50,
      border: PALETTE.navy,
      textColor: PALETTE.navy,
    },
  ];

  wsResumen.getRow(8).height = 28;
  wsResumen.getRow(9).height = 34;
  wsResumen.getRow(10).height = 26;

  kpiCards.forEach((card) => {
    wsResumen.mergeCells(8, card.colStart, 8, card.colEnd);
    wsResumen.mergeCells(10, card.colStart, 10, card.colEnd);

    const tCell = wsResumen.getCell(8, card.colStart);
    tCell.value = card.title;
    tCell.font = { name: FONT_NAME, size: FONT_SIZE, bold: true, color: { argb: PALETTE.slate500 } };
    tCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: card.bg } };
    tCell.alignment = { vertical: "middle", horizontal: "center", wrapText: true };

    const vCell = wsResumen.getCell(9, card.colStart);
    vCell.value = hasRealRows ? { formula: card.valFormula, result: card.valResult } : card.valResult;
    vCell.font = { name: FONT_NAME, size: FONT_SIZE, bold: true, color: { argb: card.textColor } };
    vCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: card.bg } };
    vCell.numFmt = "#,##0";
    vCell.alignment = { vertical: "middle", horizontal: "center" };

    const pCell = wsResumen.getCell(9, card.colEnd);
    pCell.value = hasRealRows ? { formula: card.pctFormula, result: card.pctResult } : card.pctResult;
    pCell.numFmt = card.pctFmt;
    pCell.font = { name: FONT_NAME, size: FONT_SIZE, bold: true, color: { argb: card.textColor } };
    pCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: card.bg } };
    pCell.alignment = { vertical: "middle", horizontal: "center" };

    const sCell = wsResumen.getCell(10, card.colStart);
    sCell.value = card.sub;
    sCell.font = { name: FONT_NAME, size: FONT_SIZE, italic: true, color: { argb: PALETTE.slate500 } };
    sCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: card.bg } };
    sCell.alignment = { vertical: "middle", horizontal: "center", wrapText: true };

    for (let r = 8; r <= 10; r++) {
      for (let c = card.colStart; c <= card.colEnd; c++) {
        wsResumen.getCell(r, c).border = {
          top: r === 8 ? { style: "medium", color: { argb: card.border } } : undefined,
          bottom: r === 10 ? { style: "thin", color: { argb: card.border } } : undefined,
          left: c === card.colStart ? { style: "thin", color: { argb: card.border } } : undefined,
          right: c === card.colEnd ? { style: "thin", color: { argb: card.border } } : undefined,
        };
      }
    }
  });

  // Applied filters section
  wsResumen.getRow(11).height = 12;
  let resRow = 12;
  wsResumen.getRow(resRow).height = 30;
  wsResumen.mergeCells(resRow, 1, resRow, 8);
  styleHeaderCell(wsResumen.getCell(resRow, 1), "FILTROS APLICADOS EN EL ANÁLISIS");
  resRow++;

  const halfFilters = Math.ceil(data.appliedFiltersList.length / 2);
  for (let i = 0; i < halfFilters; i++) {
    const leftF = data.appliedFiltersList[i];
    const rightF = data.appliedFiltersList[i + halfFilters];
    const rowBg = i % 2 === 1 ? PALETTE.slate50 : PALETTE.white;
    wsResumen.getRow(resRow).height = Math.max(
      28,
      estimateWrappedLineHeight(leftF.label, 22, 28),
      estimateWrappedLineHeight(leftF.value, 45, 28),
      rightF ? estimateWrappedLineHeight(rightF.label, 24, 28) : 28,
      rightF ? estimateWrappedLineHeight(rightF.value, 45, 28) : 28
    );

    wsResumen.mergeCells(resRow, 2, resRow, 4);
    wsResumen.mergeCells(resRow, 6, resRow, 8);

    const cLKey = wsResumen.getCell(resRow, 1);
    cLKey.value = leftF.label;
    cLKey.font = { name: FONT_NAME, size: FONT_SIZE, bold: true, color: { argb: PALETTE.slate700 } };
    cLKey.fill = { type: "pattern", pattern: "solid", fgColor: { argb: rowBg } };
    cLKey.alignment = { vertical: "middle", horizontal: "left", wrapText: true };
    cLKey.border = thinBorder(PALETTE.slate200);

    const cLVal = wsResumen.getCell(resRow, 2);
    cLVal.value = leftF.value;
    cLVal.font = { name: FONT_NAME, size: FONT_SIZE, color: { argb: PALETTE.slate800 } };
    cLVal.fill = { type: "pattern", pattern: "solid", fgColor: { argb: rowBg } };
    cLVal.alignment = { vertical: "middle", horizontal: "left", wrapText: true };
    cLVal.border = thinBorder(PALETTE.slate200);

    if (rightF) {
      const cRKey = wsResumen.getCell(resRow, 5);
      cRKey.value = rightF.label;
      cRKey.font = { name: FONT_NAME, size: FONT_SIZE, bold: true, color: { argb: PALETTE.slate700 } };
      cRKey.fill = { type: "pattern", pattern: "solid", fgColor: { argb: rowBg } };
      cRKey.alignment = { vertical: "middle", horizontal: "left", wrapText: true };
      cRKey.border = thinBorder(PALETTE.slate200);

      const cRVal = wsResumen.getCell(resRow, 6);
      cRVal.value = rightF.value;
      cRVal.font = { name: FONT_NAME, size: FONT_SIZE, color: { argb: PALETTE.slate800 } };
      cRVal.fill = { type: "pattern", pattern: "solid", fgColor: { argb: rowBg } };
      cRVal.alignment = { vertical: "middle", horizontal: "left", wrapText: true };
      cRVal.border = thinBorder(PALETTE.slate200);
    }
    resRow++;
  }

  // Executive summary of results (linked & coherent with PDF)
  resRow++;
  wsResumen.getRow(resRow).height = 30;
  wsResumen.mergeCells(resRow, 1, resRow, 8);
  styleHeaderCell(wsResumen.getCell(resRow, 1), "RESUMEN EJECUTIVO DE RESULTADOS");
  resRow++;

  const summaryHighlights: { label: string; formula: string | null; staticVal: string | number; fmt?: string }[] = [
    { label: "Registros totales analizados", formula: `'Indicadores KPI'!D6`, staticVal: data.total, fmt: "#,##0" },
    { label: "Permanencia promedio (meses según estado)", formula: `'Indicadores KPI'!D15`, staticVal: data.avgMonths, fmt: "#,##0.0" },
    { label: "Sector Público (cantidad)", formula: `'Indicadores KPI'!D10`, staticVal: data.publicoCount, fmt: "#,##0" },
    { label: "Sector Privado (cantidad)", formula: `'Indicadores KPI'!D11`, staticVal: data.privadoCount, fmt: "#,##0" },
    { label: "Pacientes en 1era Línea", formula: `'Indicadores KPI'!D12`, staticVal: data.l1Count, fmt: "#,##0" },
    { label: "Sede / Ciudad líder", formula: null, staticVal: data.topCiudades[0] ? `${data.topCiudades[0].name} (${data.topCiudades[0].count} pac. / ${data.topCiudades[0].pct}%)` : "No registrada" },
    { label: "Aseguradora principal", formula: null, staticVal: data.topAseguradoras[0] ? `${data.topAseguradoras[0].name} (${data.topAseguradoras[0].count} pac. / ${data.topAseguradoras[0].pct}%)` : "No registrada" },
    { label: "Médico tratante con mayor cobertura", formula: null, staticVal: data.topMedicos[0] ? `${data.topMedicos[0].name} (${data.topMedicos[0].count} pac.)` : "No registrado" },
    { label: "Indicación clínica predominante", formula: null, staticVal: data.topIndicaciones[0] ? `${data.topIndicaciones[0].name} (${data.topIndicaciones[0].count} casos / ${data.topIndicaciones[0].pct}%)` : "No registrada" },
  ];

  summaryHighlights.forEach((sh, idx) => {
    const rowBg = idx % 2 === 1 ? PALETTE.slate50 : PALETTE.white;
    wsResumen.getRow(resRow).height = Math.max(
      28,
      estimateWrappedLineHeight(sh.label, 48, 28),
      estimateWrappedLineHeight(String(sh.staticVal), 75, 28)
    );
    wsResumen.mergeCells(resRow, 1, resRow, 3);
    wsResumen.mergeCells(resRow, 4, resRow, 8);

    const kCell = wsResumen.getCell(resRow, 1);
    kCell.value = sh.label;
    kCell.font = { name: FONT_NAME, size: FONT_SIZE, bold: true, color: { argb: PALETTE.slate700 } };
    kCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: rowBg } };
    kCell.alignment = { vertical: "middle", horizontal: "left", wrapText: true };
    kCell.border = thinBorder(PALETTE.slate200);

    const vCell = wsResumen.getCell(resRow, 4);
    if (sh.formula && hasRealRows) {
      vCell.value = { formula: sh.formula, result: Number(sh.staticVal) };
      vCell.font = { name: FONT_NAME, size: FONT_SIZE, bold: true, color: { argb: PALETTE.formulaText } };
      vCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: PALETTE.formulaBg } };
      vCell.numFmt = sh.fmt || "#,##0";
      vCell.alignment = { vertical: "middle", horizontal: "left", wrapText: true };
    } else {
      vCell.value = sh.staticVal;
      vCell.font = { name: FONT_NAME, size: FONT_SIZE, color: { argb: PALETTE.slate800 } };
      vCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: rowBg } };
      vCell.alignment = { vertical: "middle", horizontal: "left", wrapText: true };
    }
    vCell.border = thinBorder(PALETTE.slate200);
    resRow++;
  });

  resRow++;
  wsResumen.getRow(resRow).height = 30;
  wsResumen.mergeCells(resRow, 1, resRow, 8);
  styleHeaderCell(wsResumen.getCell(resRow, 1), "SÍNTESIS EJECUTIVA");
  resRow++;

  data.conclusiones.forEach((line, idx) => {
    const rowBg = idx % 2 === 1 ? PALETTE.slate50 : PALETTE.white;
    wsResumen.mergeCells(resRow, 1, resRow, 8);
    const cell = wsResumen.getCell(resRow, 1);
    cell.value = `• ${line}`;
    cell.font = { name: FONT_NAME, size: FONT_SIZE, color: { argb: PALETTE.slate800 } };
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: rowBg } };
    cell.alignment = { vertical: "middle", horizontal: "left", wrapText: true };
    cell.border = thinBorder(PALETTE.slate200);
    wsResumen.getRow(resRow).height = estimateWrappedLineHeight(`• ${line}`, 115, 32);
    resRow++;
  });

  [32, 22, 22, 22, 34, 22, 22, 22].forEach((w, idx) => {
    wsResumen.getColumn(idx + 1).width = w;
  });

  configurePrintSetup(wsResumen, {
    orientation: "portrait",
    printArea: `A1:H${resRow - 1}`,
    fitToHeight: 1,
    printTitlesRow: "1:3",
    generatedLabel: data.generatedDateTimeLabel,
  });

  // ---------------------------------------------------------------------------
  // HOJA 2 – DASHBOARD (KPI Panel + 4 Native Editable Charts + Trends Table)
  // ---------------------------------------------------------------------------
  applyBanner(
    wsDashboard,
    12,
    "DASHBOARD ANALÍTICO — INDICADORES Y GRÁFICOS",
    `${data.organization}  |  Período: ${data.periodLabel}`,
    `Estado: ${data.statusFilterLabel}`
  );

  wsDashboard.getRow(4).height = 10;
  wsDashboard.getRow(5).height = 36;
  wsDashboard.getRow(6).height = 34;
  wsDashboard.getRow(7).height = 26;

  const dashCards = [
    { c1: 1, c2: 2, label: "TOTAL REGISTROS", f: `'Indicadores KPI'!D6`, res: data.total, fmt: "#,##0", sub: "Base filtrada", bg: PALETTE.slate50, border: PALETTE.navy, color: PALETTE.navy },
    { c1: 3, c2: 4, label: "ACTIVOS", f: `'Indicadores KPI'!D7`, res: data.activos, fmt: "#,##0", sub: `${data.rateActivos}% del total`, bg: PALETTE.emeraldBg, border: PALETTE.emerald, color: PALETTE.emeraldDark },
    { c1: 5, c2: 6, label: "GENERADOS", f: `'Indicadores KPI'!D8`, res: data.generados, fmt: "#,##0", sub: `${data.rateGenerados}% del total`, bg: PALETTE.amberBg, border: PALETTE.amber, color: PALETTE.amberDark },
    { c1: 7, c2: 8, label: "DE BAJA", f: `'Indicadores KPI'!D9`, res: data.bajas, fmt: "#,##0", sub: `${data.rateBajas}% del total`, bg: PALETTE.roseBg, border: PALETTE.rose, color: PALETTE.roseDark },
    { c1: 9, c2: 10, label: "% SECTOR PÚBLICO", f: `'Indicadores KPI'!F10`, res: data.pubRatio, fmt: "0%", sub: `${data.publicoCount} pacientes`, bg: PALETTE.formulaBg, border: PALETTE.sky, color: PALETTE.formulaText },
    { c1: 11, c2: 12, label: "PERMANENCIA MEDIA", f: `'Indicadores KPI'!D15`, res: data.avgMonths, fmt: "#,##0.0", sub: "Meses promedio", bg: PALETTE.formulaBg, border: PALETTE.sky, color: PALETTE.formulaText },
  ];

  dashCards.forEach((dc) => {
    wsDashboard.mergeCells(5, dc.c1, 5, dc.c2);
    wsDashboard.mergeCells(6, dc.c1, 6, dc.c2);
    wsDashboard.mergeCells(7, dc.c1, 7, dc.c2);

    const t = wsDashboard.getCell(5, dc.c1);
    t.value = dc.label;
    t.font = { name: FONT_NAME, size: FONT_SIZE, bold: true, color: { argb: PALETTE.slate500 } };
    t.fill = { type: "pattern", pattern: "solid", fgColor: { argb: dc.bg } };
    t.alignment = { vertical: "middle", horizontal: "center", wrapText: true };

    const v = wsDashboard.getCell(6, dc.c1);
    v.value = hasRealRows ? { formula: dc.f, result: dc.res } : dc.res;
    v.numFmt = dc.fmt;
    v.font = { name: FONT_NAME, size: FONT_SIZE, bold: true, color: { argb: dc.color } };
    v.fill = { type: "pattern", pattern: "solid", fgColor: { argb: dc.bg } };
    v.alignment = { vertical: "middle", horizontal: "center" };

    const s = wsDashboard.getCell(7, dc.c1);
    s.value = dc.sub;
    s.font = { name: FONT_NAME, size: FONT_SIZE, italic: true, color: { argb: PALETTE.slate500 } };
    s.fill = { type: "pattern", pattern: "solid", fgColor: { argb: dc.bg } };
    s.alignment = { vertical: "middle", horizontal: "center", wrapText: true };

    for (let r = 5; r <= 7; r++) {
      for (let c = dc.c1; c <= dc.c2; c++) {
        wsDashboard.getCell(r, c).border = {
          top: r === 5 ? { style: "medium", color: { argb: dc.border } } : undefined,
          bottom: r === 7 ? { style: "thin", color: { argb: dc.border } } : undefined,
          left: c === dc.c1 ? { style: "thin", color: { argb: dc.border } } : undefined,
          right: c === dc.c2 ? { style: "thin", color: { argb: dc.border } } : undefined,
        };
      }
    }
  });

  // Reserve spacious grid area for 4 native charts (rows 9..44) for 14pt titles/axes/labels
  for (let r = 9; r <= 44; r++) {
    wsDashboard.getRow(r).height = 22;
  }

  // Bottom Trends & Comparative Summary Table (rows 46..50)
  wsDashboard.getRow(45).height = 12;
  wsDashboard.getRow(46).height = 30;
  wsDashboard.mergeCells("A46:L46");
  styleHeaderCell(wsDashboard.getCell("A46"), "PRINCIPALES TENDENCIAS Y REFERENCIAS COMPARATIVAS");

  data.tendencias.forEach((trend, idx) => {
    const r = 47 + idx;
    wsDashboard.mergeCells(r, 1, r, 12);
    const cell = wsDashboard.getCell(r, 1);
    cell.value = `• ${trend}`;
    cell.font = { name: FONT_NAME, size: FONT_SIZE, color: { argb: PALETTE.slate800 } };
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: idx % 2 === 1 ? PALETTE.slate50 : PALETTE.white } };
    cell.alignment = { vertical: "middle", horizontal: "left", wrapText: true };
    cell.border = thinBorder(PALETTE.slate200);
    wsDashboard.getRow(r).height = estimateWrappedLineHeight(`• ${trend}`, 140, 32);
  });

  const dashLastRow = 47 + data.tendencias.length - 1;
  for (let c = 1; c <= 12; c++) {
    wsDashboard.getColumn(c).width = 19;
  }

  configurePrintSetup(wsDashboard, {
    orientation: "landscape",
    printArea: `A1:L${dashLastRow}`,
    fitToHeight: 1,
    printTitlesRow: "1:3",
    generatedLabel: data.generatedDateTimeLabel,
  });

  // ---------------------------------------------------------------------------
  // HOJA 6 – CONCLUSIONES Y RECOMENDACIONES
  // ---------------------------------------------------------------------------
  applyBanner(
    wsConclusiones,
    6,
    "CONCLUSIONES Y RECOMENDACIONES",
    `${data.organization}  |  Período: ${data.periodLabel}`,
    `Registros: ${data.total}`
  );

  wsConclusiones.getRow(4).height = 10;
  let conRow = 5;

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
    wsConclusiones.getRow(conRow).height = 30;
    wsConclusiones.mergeCells(conRow, 1, conRow, 6);
    styleHeaderCell(wsConclusiones.getCell(conRow, 1), sec.title);
    conRow++;

    sec.items.forEach((item, idx) => {
      const text = `• ${item}`;
      wsConclusiones.mergeCells(conRow, 1, conRow, 6);
      const cell = wsConclusiones.getCell(conRow, 1);
      cell.value = text;
      cell.font = { name: FONT_NAME, size: FONT_SIZE, color: { argb: PALETTE.slate800 } };
      cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: idx % 2 === 1 ? PALETTE.slate50 : PALETTE.white } };
      cell.alignment = { vertical: "middle", horizontal: "left", wrapText: true };
      cell.border = thinBorder(PALETTE.slate200);
      wsConclusiones.getRow(conRow).height = estimateWrappedLineHeight(text, 102, 32);
      conRow++;
    });

    wsConclusiones.getRow(conRow).height = 10;
    conRow++;
  });

  [28, 28, 28, 28, 28, 28].forEach((w, idx) => {
    wsConclusiones.getColumn(idx + 1).width = w;
  });

  configurePrintSetup(wsConclusiones, {
    orientation: "portrait",
    printArea: `A1:F${conRow - 1}`,
    fitToHeight: 1,
    printTitlesRow: "1:3",
    generatedLabel: data.generatedDateTimeLabel,
  });

  // ---------------------------------------------------------------------------
  // Write base workbook and inject 4 Native Editable Charts on Sheet 2 (Dashboard)
  // ---------------------------------------------------------------------------
  const rawBuffer = await wb.xlsx.writeBuffer();

  const statsSheetRef = `'Análisis estadístico'`;
  const ciudadesChartCats = (data.topCiudades.length > 0 ? data.topCiudades : [{ name: "Sin registros", count: 0 }]).map((c) => c.name);
  const ciudadesChartVals = (data.topCiudades.length > 0 ? data.topCiudades : [{ name: "Sin registros", count: 0 }]).map((c) => c.count);

  const charts: NativeChartSpec[] = [
    {
      id: 1,
      title: "Distribución Porcentual por Sector",
      type: "pie",
      fromCol: 0,
      fromRow: 8, // Row 9
      toCol: 6,
      toRow: 25, // Row 26
      showLegend: true,
      sliceColors: [PALETTE.emerald, PALETTE.sky],
      series: [
        {
          name: "Pacientes por Sector",
          categoriesFormula: `${statsSheetRef}!$E$${sectorDataStart}:$E$${sectorDataStart + 1}`,
          valuesFormula: `${statsSheetRef}!$F$${sectorDataStart}:$F$${sectorDataStart + 1}`,
          categories: ["Público", "Privado"],
          values: [data.publicoCount, data.privadoCount],
          colorHex: PALETTE.emerald,
        },
      ],
    },
    {
      id: 2,
      title: "Top 10 Sedes / Ciudades",
      type: "bar",
      fromCol: 6,
      fromRow: 8,
      toCol: 12,
      toRow: 25,
      showLegend: false,
      showDataLabels: true,
      series: [
        {
          name: "Pacientes",
          categoriesFormula: `${statsSheetRef}!$A$${ciudadesRangeInfo.dStart}:$A$${ciudadesRangeInfo.dEnd}`,
          valuesFormula: `${statsSheetRef}!$B$${ciudadesRangeInfo.dStart}:$B$${ciudadesRangeInfo.dEnd}`,
          categories: ciudadesChartCats,
          values: ciudadesChartVals,
          colorHex: PALETTE.navy,
        },
      ],
    },
    {
      id: 3,
      title: "Distribución por Línea de Tratamiento",
      type: "col",
      fromCol: 0,
      fromRow: 26, // Row 27
      toCol: 6,
      toRow: 44, // Row 45
      showLegend: false,
      showDataLabels: true,
      series: [
        {
          name: "Pacientes",
          categoriesFormula: `${statsSheetRef}!$A$${lineaDataStart}:$A$${lineaDataStart + 3}`,
          valuesFormula: `${statsSheetRef}!$B$${lineaDataStart}:$B$${lineaDataStart + 3}`,
          categories: lineaDefs.map((l) => l.label),
          values: lineaDefs.map((l) => l.count),
          colorHex: PALETTE.sky,
        },
      ],
    },
    {
      id: 4,
      title: "Evolución Temporal por Fecha de Estado (Mensual)",
      type: "line",
      fromCol: 6,
      fromRow: 26,
      toCol: 12,
      toRow: 44,
      showLegend: true,
      showDataLabels: true,
      series: [
        {
          name: "Registros del Mes",
          categoriesFormula: `${statsSheetRef}!$A$${tempDataStart}:$A$${tempDataEnd}`,
          valuesFormula: `${statsSheetRef}!$B$${tempDataStart}:$B$${tempDataEnd}`,
          categories: tempPoints.map((p) => p.label),
          values: tempPoints.map((p) => p.registros),
          colorHex: PALETTE.emerald,
        },
        {
          name: "Acumulado",
          categoriesFormula: `${statsSheetRef}!$A$${tempDataStart}:$A$${tempDataEnd}`,
          valuesFormula: `${statsSheetRef}!$D$${tempDataStart}:$D$${tempDataEnd}`,
          categories: tempPoints.map((p) => p.label),
          values: tempPoints.map((p) => p.acumulado),
          colorHex: PALETTE.navy,
        },
      ],
    },
  ];

  // Dashboard is worksheet index 2 (1-indexed)
  return finalizeWorkbookWithChartsAndPlayFont(rawBuffer, 2, charts);
}
