import {
  FilterState,
  LookupItem,
  LookupType,
  Paciente,
  PacienteEstado,
  SPANISH_MONTHS,
  formatYMDToDMY,
  getPacienteEstado,
  getPacienteFechaByEstadoYMD,
  parseFechaIngresoToYMD,
} from "../types";

export interface ReportCategoryCount {
  name: string;
  count: number;
  pct: number; // 0..100 rounded integer (matches PDF)
  exactRatio: number; // 0..1 exact ratio
  publico: number;
  privado: number;
}

export interface ReportTemporalPoint {
  ym: string; // YYYY-MM
  year: number;
  month: number;
  label: string; // MM/AAAA
  registros: number; // Records grouped by the date corresponding to their current state
  generados: number;
  bajas: number;
  acumulado: number;
  pct: number;
}

export interface ReportAnalyzedRow {
  codigoAnonimizado: string;
  estado: PacienteEstado;
  pjs: string;
  ciudad: string;
  medico: string;
  aseguradora: string;
  sector: "Público" | "Privado";
  institucion: string;
  dispensacion: string;
  distribuidor: string;
  indicacion: string;
  dosis: string;
  lineaTratamiento: string;
  fechaActivoYMD: string | null;
  fechaActivoDMY: string;
  fechaGeneradoYMD: string | null;
  fechaGeneradoDMY: string;
  fechaBajaYMD: string | null;
  fechaBajaDMY: string;
  fechaEstadoYMD: string | null;
  sinFechaEstado: boolean;
  mesesPermanencia: number;
}

export interface ReportKpiItem {
  codigo: string;
  nombre: string;
  descripcion: string;
  resultado: number;
  unidad: string;
  porcentajeRatio: number | null; // 0..1 or null when N/A
  metodologia: string;
}

export interface PatientReportData {
  appName: string;
  organization: string;
  reportTitle: string;
  generatedAt: Date;
  generatedDateDMY: string;
  generatedTimeHM: string;
  generatedDateTimeLabel: string;
  excelFileName: string;
  pdfFileName: string;
  selectedEstado: string;
  statusFilterLabel: string;
  periodLabel: string;
  appliedFiltersList: { label: string; value: string }[];
  pdfFilterLine1: string;
  pdfFilterLine2: string;
  pdfFilterLine3: string;

  // Core counts (identical between PDF & Excel)
  total: number;
  activos: number;
  generados: number;
  bajas: number;
  sinFechaEstadoCount: number;
  rateActivos: number;
  rateGenerados: number;
  rateBajas: number;
  rateActivosRatio: number;
  rateGeneradosRatio: number;
  rateBajasRatio: number;

  // Breakdown base
  analysisBaseCount: number;
  analysisScopeLabel: string;

  publicoCount: number;
  privadoCount: number;
  pubRate: number;
  privRate: number;
  pubRatio: number;
  privRatio: number;

  l1Count: number;
  l2Count: number;
  l3Count: number;
  lOthersCount: number;
  l1Rate: number;
  l2Rate: number;
  l3Rate: number;
  lOthersRate: number;

  avgMonths: number;
  minMonths: number;
  maxMonths: number;

  // Distributions
  estadoBreakdown: { name: string; count: number; pct: number }[];
  sectorBreakdown: { name: string; count: number; pct: number }[];
  lineaBreakdown: { name: string; count: number; pct: number }[];
  allCiudades: ReportCategoryCount[];
  allAseguradoras: ReportCategoryCount[];
  allMedicos: ReportCategoryCount[];
  allIndicaciones: ReportCategoryCount[];
  allDispensaciones: ReportCategoryCount[];
  allDistribuidores: ReportCategoryCount[];
  allPjs: ReportCategoryCount[];
  allInstituciones: ReportCategoryCount[];
  allDosis: ReportCategoryCount[];

  topCiudades: ReportCategoryCount[];
  topAseguradoras: ReportCategoryCount[];
  topMedicos: ReportCategoryCount[];
  topIndicaciones: ReportCategoryCount[];
  topCanales: ReportCategoryCount[];
  topDispensaciones: ReportCategoryCount[];

  evolucionMensual: ReportTemporalPoint[];
  analyzedRows: ReportAnalyzedRow[];
  kpis: ReportKpiItem[];

  // Shared narrative sections (PDF & Excel Hoja 1 / Hoja 6)
  hallazgos: string[];
  tendencias: string[];
  interpretacion: string[];
  oportunidadesMejora: string[];
  conclusiones: string[];
  recomendaciones: string[];
  limitaciones: string[];
}

export function resolveLookupDisplayLabel(
  lookups: Record<LookupType, LookupItem[]>,
  type: LookupType,
  id?: string,
  fallbackLabel?: string
): string {
  const cleanId = String(id || "").trim();
  if (cleanId && cleanId !== "Todos") {
    const found = (lookups[type] || []).find((item) => item.id === cleanId);
    if (found) {
      const full = found.apellido ? `${found.nombre} ${found.apellido}` : found.nombre;
      if (full.trim()) return full.trim();
    }
  }
  const cleanFallback = String(fallbackLabel || "").trim();
  if (cleanFallback) return cleanFallback;
  if (cleanId && cleanId !== "Todos") return cleanId;
  return "No especificado";
}

export function computeMonthsElapsedNumber(fechaStr?: string | null): number {
  const targetYMD = parseFechaIngresoToYMD(fechaStr || "");
  if (!targetYMD) return 0;

  const [yStr, mStr, dStr] = targetYMD.split("-");
  const y = parseInt(yStr, 10);
  const m = parseInt(mStr, 10) - 1;
  const d = parseInt(dStr, 10);
  if (!y) return 0;

  const today = new Date();
  let months = (today.getFullYear() - y) * 12 + (today.getMonth() - m);
  if (today.getDate() < d) {
    months--;
  }
  return months < 0 ? 0 : months;
}

function resolveFilterDisplayValue(
  selectedVals: string[],
  type: LookupType,
  lookups: Record<LookupType, LookupItem[]>,
  allLabel: string
): string {
  if (!selectedVals || selectedVals.length === 0) return allLabel;
  return selectedVals
    .map((val) => {
      if (val.startsWith("label:")) {
        return val.slice(6);
      }
      return resolveLookupDisplayLabel(lookups, type, val, val);
    })
    .join(", ");
}

export function buildPatientReportData(params: {
  filteredPacientes: Paciente[];
  filters: FilterState;
  lookups: Record<LookupType, LookupItem[]>;
  generatedAt?: Date;
}): PatientReportData {
  const { filteredPacientes, filters, lookups } = params;
  const now = params.generatedAt ?? new Date();

  const pad2 = (n: number) => String(n).padStart(2, "0");
  const day = pad2(now.getDate());
  const month = pad2(now.getMonth() + 1);
  const year = now.getFullYear();
  const hours = pad2(now.getHours());
  const minutes = pad2(now.getMinutes());

  const generatedDateDMY = `${day}/${month}/${year}`;
  const generatedTimeHM = `${hours}:${minutes}`;
  const generatedDateTimeLabel = `${generatedDateDMY} ${generatedTimeHM}`;
  const excelFileName = `Informe_Analisis_Pacientes_${year}-${month}-${day}_${hours}${minutes}.xlsx`;
  const pdfFileName = `Informe_Analisis_Pacientes_${year}-${month}-${day}_${hours}${minutes}.pdf`;

  const selectedEstado =
    !filters.selectedEstado || filters.selectedEstado.length === 0
      ? "Todos"
      : filters.selectedEstado.join(", ");
  const statusFilterLabel = selectedEstado;

  // Normalize rows first preserving all 3 independent state dates without inventing missing ones
  const analyzedRows: ReportAnalyzedRow[] = filteredPacientes.map((p, idx) => {
    const estado = getPacienteEstado(p);
    const fechaActivoYMD = parseFechaIngresoToYMD(p.fechaIngreso);
    const fechaGeneradoYMD = parseFechaIngresoToYMD(p.fechaGenerado);
    const cleanBajaRaw = String(p.fechaBaja || "").trim();
    const fechaBajaYMD =
      cleanBajaRaw && cleanBajaRaw.toLowerCase() !== "no tiene"
        ? parseFechaIngresoToYMD(cleanBajaRaw)
        : null;

    const fechaEstadoYMD = getPacienteFechaByEstadoYMD(p, estado);
    const sinFechaEstado = !fechaEstadoYMD;

    const rawLinea = String(p.lineaTratamiento || "").trim();
    const lineaTratamiento = rawLinea || "1era Línea";

    return {
      codigoAnonimizado: `REG-${String(idx + 1).padStart(4, "0")}`,
      estado,
      pjs: resolveLookupDisplayLabel(lookups, "pjs", p.pjsId, p.pjsLabel),
      ciudad: resolveLookupDisplayLabel(lookups, "ciudades", p.ciudadId, p.ciudadLabel),
      medico: resolveLookupDisplayLabel(lookups, "medicos", p.medicoId, p.medicoLabel),
      aseguradora: resolveLookupDisplayLabel(lookups, "aseguradoras", p.aseguradoraId, p.aseguradoraLabel),
      sector: p.sector === "Público" ? "Público" : "Privado",
      institucion: resolveLookupDisplayLabel(lookups, "instituciones", p.institucionId, p.institucionLabel),
      dispensacion: resolveLookupDisplayLabel(lookups, "dispensaciones", p.dispensacionId, p.dispensacionLabel),
      distribuidor: resolveLookupDisplayLabel(lookups, "distribuidores", p.distribuidorId, p.distribuidorLabel),
      indicacion: resolveLookupDisplayLabel(lookups, "indicaciones", p.indicacionId, p.indicacionLabel),
      dosis: resolveLookupDisplayLabel(lookups, "dosis", p.dosisId, p.dosisLabel),
      lineaTratamiento,
      fechaActivoYMD,
      fechaActivoDMY: fechaActivoYMD
        ? formatYMDToDMY(fechaActivoYMD)
        : estado === "Activo"
        ? "Sin fecha disponible"
        : "—",
      fechaGeneradoYMD,
      fechaGeneradoDMY: fechaGeneradoYMD
        ? formatYMDToDMY(fechaGeneradoYMD)
        : estado === "Generado"
        ? "Sin fecha disponible"
        : "—",
      fechaBajaYMD,
      fechaBajaDMY: fechaBajaYMD
        ? formatYMDToDMY(fechaBajaYMD)
        : estado === "De baja"
        ? "Sin fecha disponible"
        : "—",
      fechaEstadoYMD,
      sinFechaEstado,
      mesesPermanencia: fechaEstadoYMD ? computeMonthsElapsedNumber(fechaEstadoYMD) : 0,
    };
  });

  // Compute analyzed period label (using Year/Month filters + state-corresponding dates)
  const selectedAniosList = [...(filters.selectedAnios || [])].sort();
  const selectedMesesSorted = SPANISH_MONTHS.filter((m) =>
    (filters.selectedMeses || []).includes(m.value)
  );
  const selectedAniosLabel = selectedAniosList.length > 0 ? selectedAniosList.join(", ") : "Todos";
  const selectedMesesLabel =
    selectedMesesSorted.length > 0
      ? selectedMesesSorted.map((m) => m.label).join(", ")
      : "Todos";

  const validStateYMDs = analyzedRows
    .map((r) => r.fechaEstadoYMD)
    .filter((d): d is string => Boolean(d))
    .sort();

  let periodLabel = "Sin fecha registrada para el estado actual";
  if (selectedAniosList.length > 0 && selectedMesesSorted.length > 0) {
    periodLabel = `Año(s): ${selectedAniosLabel} | Mes(es): ${selectedMesesLabel} (según estado)`;
  } else if (selectedAniosList.length > 0) {
    periodLabel = `Año(s): ${selectedAniosLabel} | Todos los meses (según estado)`;
  } else if (selectedMesesSorted.length > 0) {
    periodLabel = `Mes(es): ${selectedMesesLabel} | Todos los años (según estado)`;
  } else if (validStateYMDs.length > 0) {
    const minD = formatYMDToDMY(validStateYMDs[0]);
    const maxD = formatYMDToDMY(validStateYMDs[validStateYMDs.length - 1]);
    periodLabel =
      minD === maxD
        ? `${minD} (Histórico por estado)`
        : `Del ${minD} al ${maxD} (Histórico por estado)`;
  }

  // Applied filters list
  const pjsName = resolveFilterDisplayValue(filters.selectedPjs, "pjs", lookups, "Todos");
  const ciudadName = resolveFilterDisplayValue(filters.selectedCiudad, "ciudades", lookups, "Todas");
  const medicoName = resolveFilterDisplayValue(filters.selectedMedico, "medicos", lookups, "Todos");
  const aseguradoraName = resolveFilterDisplayValue(filters.selectedAseguradora, "aseguradoras", lookups, "Todas");
  const institucionName = resolveFilterDisplayValue(filters.selectedInstitucion, "instituciones", lookups, "Todas");
  const dispensacionName = resolveFilterDisplayValue(filters.selectedDispensacion, "dispensaciones", lookups, "Todas");
  const distribuidorName = resolveFilterDisplayValue(filters.selectedDistribuidor, "distribuidores", lookups, "Todas");
  const indicacionName = resolveFilterDisplayValue(filters.selectedIndicacion, "indicaciones", lookups, "Todas");
  const dosisName = resolveFilterDisplayValue(filters.selectedDosis, "dosis", lookups, "Todas");

  const sectorLabel =
    !filters.selectedSector || filters.selectedSector.length === 0
      ? "Todos"
      : filters.selectedSector.join(", ");

  const appliedFiltersList: { label: string; value: string }[] = [
    { label: "Estado de paciente", value: statusFilterLabel },
    { label: "Sector", value: sectorLabel },
    { label: "PJS", value: pjsName },
    { label: "Ciudad / Sede", value: ciudadName },
    { label: "Médico tratante", value: medicoName },
    { label: "Aseguradora", value: aseguradoraName },
    { label: "Institución", value: institucionName },
    { label: "Dispensación", value: dispensacionName },
    { label: "Distribuidor", value: distribuidorName },
    { label: "Indicación", value: indicacionName },
    { label: "Dosis", value: dosisName },
    { label: "Años (fecha del estado)", value: selectedAniosLabel },
    { label: "Meses (fecha del estado)", value: selectedMesesLabel },
    { label: "Búsqueda textual", value: filters.searchTerm.trim() || "Ninguna" },
  ];

  const pdfFilterLine1 = `Estado: ${statusFilterLabel}  |  Sector: ${sectorLabel}  |  PJS: ${pjsName.slice(0, 26)}  |  Ciudad: ${ciudadName.slice(0, 26)}`;
  const pdfFilterLine2 = `Médico: ${medicoName.slice(0, 30)}  |  Aseguradora: ${aseguradoraName.slice(0, 30)}`;
  const pdfFilterLine3 = `Período: ${periodLabel}  |  Institución: ${institucionName.slice(0, 24)}  |  Indicación: ${indicacionName.slice(0, 24)}`;

  // Core counts (3 states)
  const total = analyzedRows.length;
  const activos = analyzedRows.filter((r) => r.estado === "Activo").length;
  const generados = analyzedRows.filter((r) => r.estado === "Generado").length;
  const bajas = analyzedRows.filter((r) => r.estado === "De baja").length;
  const sinFechaEstadoCount = analyzedRows.filter((r) => r.sinFechaEstado).length;

  const rateActivos = total > 0 ? Math.round((activos / total) * 100) : 0;
  const rateGenerados = total > 0 ? Math.round((generados / total) * 100) : 0;
  const rateBajas = total > 0 ? Math.round((bajas / total) * 100) : 0;
  const rateActivosRatio = total > 0 ? activos / total : 0;
  const rateGeneradosRatio = total > 0 ? generados / total : 0;
  const rateBajasRatio = total > 0 ? bajas / total : 0;

  // Analyze 100% of filtered rows so KPIs, tables, charts, PDF, and Excel formulas match identically
  const analysisRows = analyzedRows;
  const analysisBaseCount = analysisRows.length;
  const analysisScopeLabel =
    !filters.selectedEstado || filters.selectedEstado.length === 0 || filters.selectedEstado.length === 3
      ? "Todos los registros filtrados"
      : `Estado(s): ${filters.selectedEstado.join(", ")}`;

  const publicoCount = analysisRows.filter((r) => r.sector === "Público").length;
  const privadoCount = analysisRows.filter((r) => r.sector === "Privado").length;
  const pubRate = analysisBaseCount > 0 ? Math.round((publicoCount / analysisBaseCount) * 100) : 0;
  const privRate = analysisBaseCount > 0 ? Math.round((privadoCount / analysisBaseCount) * 100) : 0;
  const pubRatio = analysisBaseCount > 0 ? publicoCount / analysisBaseCount : 0;
  const privRatio = analysisBaseCount > 0 ? privadoCount / analysisBaseCount : 0;

  const l1Count = analysisRows.filter((r) => r.lineaTratamiento.toLowerCase().includes("1")).length;
  const l2Count = analysisRows.filter(
    (r) => !r.lineaTratamiento.toLowerCase().includes("1") && r.lineaTratamiento.toLowerCase().includes("2")
  ).length;
  const l3Count = analysisRows.filter(
    (r) =>
      !r.lineaTratamiento.toLowerCase().includes("1") &&
      !r.lineaTratamiento.toLowerCase().includes("2") &&
      r.lineaTratamiento.toLowerCase().includes("3")
  ).length;
  const lOthersCount = Math.max(0, analysisBaseCount - l1Count - l2Count - l3Count);

  const l1Rate = analysisBaseCount > 0 ? Math.round((l1Count / analysisBaseCount) * 100) : 0;
  const l2Rate = analysisBaseCount > 0 ? Math.round((l2Count / analysisBaseCount) * 100) : 0;
  const l3Rate = analysisBaseCount > 0 ? Math.round((l3Count / analysisBaseCount) * 100) : 0;
  const lOthersRate = analysisBaseCount > 0 ? Math.round((lOthersCount / analysisBaseCount) * 100) : 0;

  // Permanence stats (matches AVERAGE / MIN / MAX on Col Q in Excel)
  const monthsValues = analyzedRows.map((r) => r.mesesPermanencia);
  const avgMonths =
    monthsValues.length > 0
      ? Number((monthsValues.reduce((acc, v) => acc + v, 0) / monthsValues.length).toFixed(1))
      : 0;
  const minMonths = monthsValues.length > 0 ? Math.min(...monthsValues) : 0;
  const maxMonths = monthsValues.length > 0 ? Math.max(...monthsValues) : 0;

  // Category distributions
  const buildCategoryStats = (
    rows: ReportAnalyzedRow[],
    getter: (r: ReportAnalyzedRow) => string
  ): ReportCategoryCount[] => {
    const map = new Map<string, { count: number; publico: number; privado: number }>();
    const denom = rows.length;

    rows.forEach((r) => {
      const key = getter(r) || "No especificado";
      const curr = map.get(key) || { count: 0, publico: 0, privado: 0 };
      curr.count += 1;
      if (r.sector === "Público") curr.publico += 1;
      else curr.privado += 1;
      map.set(key, curr);
    });

    return Array.from(map.entries())
      .map(([name, val]) => ({
        name,
        count: val.count,
        pct: denom > 0 ? Math.round((val.count / denom) * 100) : 0,
        exactRatio: denom > 0 ? val.count / denom : 0,
        publico: val.publico,
        privado: val.privado,
      }))
      .sort((a, b) => {
        if (b.count !== a.count) return b.count - a.count;
        return a.name.localeCompare(b.name, "es", { sensitivity: "base" });
      });
  };

  const allCiudades = buildCategoryStats(analysisRows, (r) => r.ciudad);
  const allAseguradoras = buildCategoryStats(analysisRows, (r) => r.aseguradora);
  const allMedicos = buildCategoryStats(analysisRows, (r) => r.medico);
  const allIndicaciones = buildCategoryStats(analysisRows, (r) => r.indicacion);
  const allDispensaciones = buildCategoryStats(analysisRows, (r) => r.dispensacion);
  const allDistribuidores = buildCategoryStats(analysisRows, (r) => r.distribuidor);
  const allPjs = buildCategoryStats(analysisRows, (r) => r.pjs);
  const allInstituciones = buildCategoryStats(analysisRows, (r) => r.institucion);
  const allDosis = buildCategoryStats(analysisRows, (r) => r.dosis);

  const topCiudades = allCiudades.slice(0, 10);
  const topAseguradoras = allAseguradoras.slice(0, 10);
  const topMedicos = allMedicos.slice(0, 10);
  const topIndicaciones = allIndicaciones.slice(0, 10);
  const topCanales = allDistribuidores.slice(0, 5);
  const topDispensaciones = allDispensaciones.slice(0, 5);

  const estadoBreakdown = [
    { name: "Activo", count: activos, pct: rateActivos },
    { name: "Generado", count: generados, pct: rateGenerados },
    { name: "De baja", count: bajas, pct: rateBajas },
  ];

  const sectorBreakdown = [
    { name: "Público", count: publicoCount, pct: pubRate },
    { name: "Privado", count: privadoCount, pct: privRate },
  ];

  const lineaBreakdown = [
    { name: "1era Línea", count: l1Count, pct: l1Rate },
    { name: "2da Línea", count: l2Count, pct: l2Rate },
    { name: "3era Línea", count: l3Count, pct: l3Rate },
    { name: "Otras / Subsiguientes", count: lOthersCount, pct: lOthersRate },
  ];

  // Temporal evolution by YYYY-MM using the date corresponding to each record's current state
  const monthMap = new Map<string, { registros: number; generados: number; bajas: number }>();
  analyzedRows.forEach((r) => {
    if (r.fechaEstadoYMD) {
      const ym = r.fechaEstadoYMD.slice(0, 7);
      const curr = monthMap.get(ym) || { registros: 0, generados: 0, bajas: 0 };
      curr.registros += 1;
      monthMap.set(ym, curr);
    }
    if (r.fechaGeneradoYMD) {
      const ymGen = r.fechaGeneradoYMD.slice(0, 7);
      const currGen = monthMap.get(ymGen) || { registros: 0, generados: 0, bajas: 0 };
      currGen.generados += 1;
      monthMap.set(ymGen, currGen);
    }
    if (r.fechaBajaYMD) {
      const ymBaja = r.fechaBajaYMD.slice(0, 7);
      const currBaja = monthMap.get(ymBaja) || { registros: 0, generados: 0, bajas: 0 };
      currBaja.bajas += 1;
      monthMap.set(ymBaja, currBaja);
    }
  });

  const sortedYMs = Array.from(monthMap.keys()).sort();
  let runningAcumulado = 0;
  const evolucionMensual: ReportTemporalPoint[] = sortedYMs.map((ym) => {
    const val = monthMap.get(ym)!;
    runningAcumulado += val.registros;
    const yr = parseInt(ym.slice(0, 4), 10);
    const mo = parseInt(ym.slice(5, 7), 10);
    return {
      ym,
      year: yr,
      month: mo,
      label: `${pad2(mo)}/${yr}`,
      registros: val.registros,
      generados: val.generados,
      bajas: val.bajas,
      acumulado: runningAcumulado,
      pct: total > 0 ? Math.round((val.registros / total) * 100) : 0,
    };
  });

  // KPIs catalog (14 indicators covering all 3 states)
  const kpis: ReportKpiItem[] = [
    {
      codigo: "KPI-01",
      nombre: "Total de Registros Analizados",
      descripcion: "Cantidad total de registros clínicos que cumplen los filtros activos seleccionados.",
      resultado: total,
      unidad: "pacientes",
      porcentajeRatio: total > 0 ? 1 : 0,
      metodologia: "Conteo total de registros filtrados en la hoja 'Datos analizados'.",
    },
    {
      codigo: "KPI-02",
      nombre: "Pacientes Activos",
      descripcion: "Pacientes con estado actual Activo en tratamiento.",
      resultado: activos,
      unidad: "pacientes",
      porcentajeRatio: rateActivosRatio,
      metodologia: "Conteo condicional de registros con Estado = 'Activo' respecto al total.",
    },
    {
      codigo: "KPI-03",
      nombre: "Pacientes Generados",
      descripcion: "Pacientes en estado Generado con su fecha independiente registrada.",
      resultado: generados,
      unidad: "pacientes",
      porcentajeRatio: rateGeneradosRatio,
      metodologia: "Conteo condicional de registros con Estado = 'Generado' respecto al total.",
    },
    {
      codigo: "KPI-04",
      nombre: "Pacientes Dados de Baja",
      descripcion: "Pacientes con estado actual De baja registrado en el sistema.",
      resultado: bajas,
      unidad: "pacientes",
      porcentajeRatio: rateBajasRatio,
      metodologia: "Conteo condicional de registros con Estado = 'De baja' respecto al total.",
    },
    {
      codigo: "KPI-05",
      nombre: "Cobertura Sector Público",
      descripcion: "Registros atendidos a través de instituciones del sector público.",
      resultado: publicoCount,
      unidad: "pacientes",
      porcentajeRatio: pubRatio,
      metodologia: "Conteo condicional de registros con Sector = 'Público' sobre base analizada.",
    },
    {
      codigo: "KPI-06",
      nombre: "Cobertura Sector Privado",
      descripcion: "Registros atendidos mediante aseguradoras o instituciones privadas.",
      resultado: privadoCount,
      unidad: "pacientes",
      porcentajeRatio: privRatio,
      metodologia: "Conteo condicional de registros con Sector = 'Privado' sobre base analizada.",
    },
    {
      codigo: "KPI-07",
      nombre: "Pacientes en 1era Línea de Tratamiento",
      descripcion: "Pacientes asignados a esquema terapéutico de primera línea.",
      resultado: l1Count,
      unidad: "pacientes",
      porcentajeRatio: analysisBaseCount > 0 ? l1Count / analysisBaseCount : 0,
      metodologia: "Conteo condicional de registros cuya Línea de Tratamiento corresponde a 1era Línea.",
    },
    {
      codigo: "KPI-08",
      nombre: "Pacientes en 2da Línea de Tratamiento",
      descripcion: "Pacientes en esquema de segunda línea terapéutica.",
      resultado: l2Count,
      unidad: "pacientes",
      porcentajeRatio: analysisBaseCount > 0 ? l2Count / analysisBaseCount : 0,
      metodologia: "Conteo condicional de registros cuya Línea de Tratamiento corresponde a 2da Línea.",
    },
    {
      codigo: "KPI-09",
      nombre: "Pacientes en 3era Línea y Subsiguientes",
      descripcion: "Pacientes en tercera línea o líneas posteriores de tratamiento.",
      resultado: l3Count + lOthersCount,
      unidad: "pacientes",
      porcentajeRatio: analysisBaseCount > 0 ? (l3Count + lOthersCount) / analysisBaseCount : 0,
      metodologia: "Conteo de registros en 3era Línea y otras líneas subsiguientes.",
    },
    {
      codigo: "KPI-10",
      nombre: "Permanencia Promedio",
      descripcion: "Tiempo medio transcurrido desde la fecha correspondiente al estado actual del paciente.",
      resultado: avgMonths,
      unidad: "meses",
      porcentajeRatio: null,
      metodologia: "Promedio aritmético de meses transcurridos según la fecha del estado actual.",
    },
    {
      codigo: "KPI-11",
      nombre: "Permanencia Máxima Registrada",
      descripcion: "Mayor tiempo de permanencia observado en los registros filtrados.",
      resultado: maxMonths,
      unidad: "meses",
      porcentajeRatio: null,
      metodologia: "Valor máximo de la columna Meses Permanencia en 'Datos analizados'.",
    },
    {
      codigo: "KPI-12",
      nombre: "Permanencia Mínima Registrada",
      descripcion: "Menor tiempo de permanencia observado en los registros filtrados.",
      resultado: minMonths,
      unidad: "meses",
      porcentajeRatio: null,
      metodologia: "Valor mínimo de la columna Meses Permanencia en 'Datos analizados'.",
    },
    {
      codigo: "KPI-13",
      nombre: "Sedes / Ciudades Representadas",
      descripcion: "Cantidad de ciudades o sedes distintas presentes en el análisis.",
      resultado: allCiudades.length,
      unidad: "ciudades",
      porcentajeRatio: null,
      metodologia: "Número de categorías únicas con al menos 1 registro en Ciudad / Sede.",
    },
    {
      codigo: "KPI-14",
      nombre: "Aseguradoras Participantes",
      descripcion: "Cantidad de entidades aseguradoras presentes en los registros filtrados.",
      resultado: allAseguradoras.length,
      unidad: "aseguradoras",
      porcentajeRatio: null,
      metodologia: "Número de aseguradoras únicas con cobertura registrada.",
    },
  ];

  // Top references for shared conclusions & narratives
  const topCiudad = topCiudades[0];
  const topAseg = topAseguradoras[0];
  const topMedico = topMedicos[0];
  const topInd = topIndicaciones[0];
  const topDist = topCanales[0];
  const topDisp = topDispensaciones[0];
  const dominantSector = publicoCount >= privadoCount ? "Público" : "Privado";
  const dominantSectorPct = publicoCount >= privadoCount ? pubRate : privRate;
  const peakMonth = [...evolucionMensual].sort((a, b) => b.registros - a.registros)[0];

  const hallazgos = [
    `Se analizaron ${total} registros de pacientes bajo el filtro de estado '${statusFilterLabel}' y período: ${periodLabel}.`,
    `La distribución por estado registra ${activos} pacientes Activos (${rateActivos}%), ${generados} Generados (${rateGenerados}%) y ${bajas} De baja (${rateBajas}%).`,
    `El sector ${dominantSector} concentra la mayor cobertura con ${Math.max(publicoCount, privadoCount)} registros (${dominantSectorPct}%), frente a ${Math.min(publicoCount, privadoCount)} (${Math.min(pubRate, privRate)}%) en el sector complementario.`,
    topCiudad
      ? `La sede/ciudad líder es ${topCiudad.name} con ${topCiudad.count} pacientes (${topCiudad.pct}% de la base analizada).`
      : "No se registran sedes o ciudades asociadas en la selección actual.",
    topInd
      ? `La indicación clínica predominante es ${topInd.name} con ${topInd.count} casos (${topInd.pct}%), respaldada principalmente por ${l1Count} pacientes en 1era Línea (${l1Rate}%).`
      : "No existen indicaciones clínicas clasificadas en la selección actual.",
  ];

  if (sinFechaEstadoCount > 0) {
    hallazgos.push(
      `Se identificaron ${sinFechaEstadoCount} registro(s) sin fecha disponible para su estado actual, preservados íntegramente en la tabla de datos sin generar fechas ficticias.`
    );
  }

  const tendencias = [
    peakMonth
      ? `El mayor volumen mensual por fecha de estado se registró en ${peakMonth.label} con ${peakMonth.registros} paciente(s).`
      : "No se registraron fechas suficientes para el estado seleccionado que permitan establecer una tendencia mensual.",
    evolucionMensual.length >= 2
      ? `La serie histórica abarca ${evolucionMensual.length} períodos mensuales con un acumulado progresivo de ${evolucionMensual[evolucionMensual.length - 1].acumulado} registros fechados.`
      : "La muestra temporal actual corresponde a un único período o carece de serie histórica multi-mes.",
    `La permanencia promedio se sitúa en ${avgMonths} meses (rango de ${minMonths} a ${maxMonths} meses), reflejando continuidad terapéutica en 1era Línea (${l1Rate}%) y 2da Línea (${l2Rate}%).`,
  ];

  const interpretacion = [
    `La concentración territorial en ${topCiudad ? topCiudad.name : "las principales sedes"} (${topCiudad ? topCiudad.pct : 0}%) y en la aseguradora ${topAseg ? topAseg.name : "principal"} (${topAseg ? topAseg.pct : 0}%) evidencia los nodos críticos de demanda asistencial.`,
    `El equilibrio entre esquemas de 1era Línea (${l1Count} casos) y líneas subsiguientes (${l2Count + l3Count + lOthersCount} casos) permite dimensionar la progresión clínica y planificar abastecimiento específico.`,
  ];

  const oportunidadesMejora = [
    `Fortalecer la cobertura en ciudades secundarias fuera de ${topCiudad ? topCiudad.name : "la sede principal"} para reducir brechas de acceso geográfico.`,
    `Mantener la captura independiente de las fechas de Activo, Generado y De baja en cada transición de estado para garantizar trazabilidad longitudinal exacta.`,
    topDist
      ? `Optimizar acuerdos operativos y tiempos de reposición con los distribuidores principales (${topDist.name}) y canales de dispensación (${topDisp ? topDisp.name : "activos"}).`
      : "Consolidar la trazabilidad de canales de dispensación y distribuidores autorizados.",
  ];

  const conclusiones = [
    `La consulta consolida ${total} registro(s) evaluados según los filtros activos (Estado: ${statusFilterLabel}; Años: ${selectedAniosLabel}; Meses: ${selectedMesesLabel}).`,
    `La distribución comprende ${activos} Activos (${rateActivos}%), ${generados} Generados (${rateGenerados}%) y ${bajas} De baja (${rateBajas}%), con ${pubRate}% en sector Público y ${privRate}% en sector Privado.`,
    `La ciudad de ${topCiudad ? topCiudad.name : "mayor concentración"} lidera el volumen analizado con ${topCiudad ? topCiudad.count : 0} pacientes (${topCiudad ? topCiudad.pct : 0}%).`,
    `El tratamiento de 1era Línea concentra el ${l1Rate}% (${l1Count} pac.) con una permanencia promedio de ${avgMonths} meses.`,
  ];

  const recomendaciones = [
    `Estrechar la coordinación logística con el distribuidor clave (${topDist ? topDist.name : "principal"}) y canal (${topDisp ? topDisp.name : "principal"}) para asegurar continuidad de stock.`,
    `Monitorear periódicamente la evolución de pacientes en ${topCiudad ? topCiudad.name : "sedes clave"} y de la aseguradora ${topAseg ? topAseg.name : "líder"} mediante cortes por año y mes según estado.`,
    `Mantener seguimiento clínico preventivo con los médicos de mayor carga asistencial (${topMedico ? topMedico.name : "especialistas tratantes"}) para sostener la adherencia.`,
  ];

  const limitaciones = [
    "Los indicadores corresponden exclusivamente al subconjunto de registros que cumplen los filtros activos seleccionados al momento de generar el informe.",
    "La evaluación temporal por Año y Mes utiliza la fecha independiente correspondiente al estado de cada registro (Activo -> Fecha de Activo, Generado -> Fecha de Generado, De baja -> Fecha de Baja).",
    "Los registros históricos sin fecha registrada para su estado actual se conservan íntegramente e identifican explícitamente como 'Sin fecha disponible' sin asignar fechas estimadas.",
    "Los datos personales identificables y las notas clínicas cifradas se excluyen del archivo exportado conforme a las políticas de confidencialidad y control de acceso.",
  ];

  return {
    appName: "Registros de Pacientes",
    organization: "AstraZeneca Perú — Medicamentos de Alta Especialidad",
    reportTitle: "INFORME EJECUTIVO Y ANÁLISIS DE PACIENTES",
    generatedAt: now,
    generatedDateDMY,
    generatedTimeHM,
    generatedDateTimeLabel,
    excelFileName,
    pdfFileName,
    selectedEstado,
    statusFilterLabel,
    periodLabel,
    appliedFiltersList,
    pdfFilterLine1,
    pdfFilterLine2,
    pdfFilterLine3,
    total,
    activos,
    generados,
    bajas,
    sinFechaEstadoCount,
    rateActivos,
    rateGenerados,
    rateBajas,
    rateActivosRatio,
    rateGeneradosRatio,
    rateBajasRatio,
    analysisBaseCount,
    analysisScopeLabel,
    publicoCount,
    privadoCount,
    pubRate,
    privRate,
    pubRatio,
    privRatio,
    l1Count,
    l2Count,
    l3Count,
    lOthersCount,
    l1Rate,
    l2Rate,
    l3Rate,
    lOthersRate,
    avgMonths,
    minMonths,
    maxMonths,
    estadoBreakdown,
    sectorBreakdown,
    lineaBreakdown,
    allCiudades,
    allAseguradoras,
    allMedicos,
    allIndicaciones,
    allDispensaciones,
    allDistribuidores,
    allPjs,
    allInstituciones,
    allDosis,
    topCiudades,
    topAseguradoras,
    topMedicos,
    topIndicaciones,
    topCanales,
    topDispensaciones,
    evolucionMensual,
    analyzedRows,
    kpis,
    hallazgos,
    tendencias,
    interpretacion,
    oportunidadesMejora,
    conclusiones,
    recomendaciones,
    limitaciones,
  };
}
