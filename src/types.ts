export interface AppUser {
  id: string; // Document ID (e.g., usr_mbraschi or usr_123)
  username: string; // Unique login username (lowercase)
  password: string; // Password
  nombreCompleto: string; // Full display name
  rol: "admin" | "usuario"; // Admin (mbraschi) vs standard User
  status: "activo" | "inactivo";
  createdAt?: any;
  updatedAt?: any;
}

export interface Paciente {
  id: string; // Patient Document ID
  nombre: string;
  apellido: string;
  pjsId: string;
  pjsLabel: string;
  ciudadId: string;
  ciudadLabel: string;
  medicoId: string;
  medicoLabel: string;
  aseguradoraId: string;
  aseguradoraLabel: string;
  sector: "Público" | "Privado";
  institucionId: string;
  institucionLabel: string;
  dispensacionId: string;
  dispensacionLabel: string;
  distribuidorId: string;
  distribuidorLabel: string;
  indicacionId: string;
  indicacionLabel: string;
  dosisId: string;
  dosisLabel: string;
  notesEncrypted: string; // Obfuscated/encrypted clinical notes
  lineaTratamiento?: string; // Line of treatment
  fechaIngreso?: string; // Date of entry
  fechaBaja?: string; // Date of exit/withdrawal
  createdAt: any; // Firestore Timestamp or ISO string
  updatedAt: any;
  status: "active" | "inactive";
}

export interface LookupItem {
  id: string;
  nombre: string;
  apellido?: string; // Optional for Medicos / PJS
  status: "activo" | "baja";
  updatedAt?: any;
}

export type LookupType =
  | "pjs"
  | "ciudades"
  | "medicos"
  | "aseguradoras"
  | "instituciones"
  | "dispensaciones"
  | "distribuidores"
  | "indicaciones"
  | "dosis";

export interface LookupConfig {
  id: LookupType;
  title: string;
  pluralLabel: string;
  hasSurname: boolean;
  collectionName: string;
}

export const LOOKUPS_CONFIG: Record<LookupType, LookupConfig> = {
  pjs: {
    id: "pjs",
    title: "PJS",
    pluralLabel: "Miembros PJS",
    hasSurname: true,
    collectionName: "pjs",
  },
  ciudades: {
    id: "ciudades",
    title: "Ciudad del Perú",
    pluralLabel: "Ciudades del Perú",
    hasSurname: false,
    collectionName: "ciudades",
  },
  medicos: {
    id: "medicos",
    title: "Médico",
    pluralLabel: "Médicos",
    hasSurname: true,
    collectionName: "medicos",
  },
  aseguradoras: {
    id: "aseguradoras",
    title: "Aseguradora",
    pluralLabel: "Aseguradoras",
    hasSurname: false,
    collectionName: "aseguradoras",
  },
  instituciones: {
    id: "instituciones",
    title: "Institución",
    pluralLabel: "Instituciones",
    hasSurname: false,
    collectionName: "instituciones",
  },
  dispensaciones: {
    id: "dispensaciones",
    title: "Dispensación",
    pluralLabel: "Dispensaciones",
    hasSurname: false,
    collectionName: "dispensaciones",
  },
  distribuidores: {
    id: "distribuidores",
    title: "Distribuidor",
    pluralLabel: "Distribuidores",
    hasSurname: false,
    collectionName: "distribuidores",
  },
  indicaciones: {
    id: "indicaciones",
    title: "Indicación",
    pluralLabel: "Indicaciones",
    hasSurname: false,
    collectionName: "indicaciones",
  },
  dosis: {
    id: "dosis",
    title: "Dosis",
    pluralLabel: "Dosis",
    hasSurname: false,
    collectionName: "dosis",
  },
};

export interface FilterState {
  searchTerm: string;
  selectedEstado: ("Activos" | "Dados de baja")[];
  selectedSector: ("Público" | "Privado")[];
  selectedPjs: string[];
  selectedCiudad: string[];
  selectedMedico: string[];
  selectedAseguradora: string[];
  selectedInstitucion: string[];
  selectedDispensacion: string[];
  selectedDistribuidor: string[];
  selectedIndicacion: string[];
  selectedDosis: string[];
  fechaIngresoDesde: string;
  fechaIngresoHasta: string;
}

export const INITIAL_FILTERS: FilterState = {
  searchTerm: "",
  selectedEstado: [],
  selectedSector: [],
  selectedPjs: [],
  selectedCiudad: [],
  selectedMedico: [],
  selectedAseguradora: [],
  selectedInstitucion: [],
  selectedDispensacion: [],
  selectedDistribuidor: [],
  selectedIndicacion: [],
  selectedDosis: [],
  fechaIngresoDesde: "",
  fechaIngresoHasta: "",
};

export function parseFechaIngresoToYMD(dateStr?: string): string | null {
  if (!dateStr) return null;
  const trimmed = String(dateStr).trim();
  if (!trimmed) return null;

  const pad = (n: number) => String(n).padStart(2, "0");
  const buildValidYMD = (y: number, m: number, d: number): string | null => {
    if (y < 1900 || y > 2100 || m < 1 || m > 12 || d < 1 || d > 31) return null;
    const dt = new Date(y, m - 1, d);
    if (dt.getFullYear() !== y || dt.getMonth() !== m - 1 || dt.getDate() !== d) return null;
    return `${y}-${pad(m)}-${pad(d)}`;
  };

  // Excel serial number
  if (/^\d+(\.\d+)?$/.test(trimmed)) {
    const num = Number(trimmed);
    if (!isNaN(num) && num > 30000 && num < 60000) {
      const date = new Date(Math.round((num - 25569) * 86400) * 1000);
      if (!isNaN(date.getTime())) {
        return buildValidYMD(date.getUTCFullYear(), date.getUTCMonth() + 1, date.getUTCDate());
      }
    }
  }

  // YYYY-MM-DD or YYYY/MM/DD
  const ymdMatch = trimmed.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/);
  if (ymdMatch) {
    return buildValidYMD(parseInt(ymdMatch[1], 10), parseInt(ymdMatch[2], 10), parseInt(ymdMatch[3], 10));
  }

  // DD/MM/YYYY or D/M/YYYY or DD-MM-YYYY or DD.MM.YYYY
  const dmyMatch = trimmed.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})/);
  if (dmyMatch) {
    return buildValidYMD(parseInt(dmyMatch[3], 10), parseInt(dmyMatch[2], 10), parseInt(dmyMatch[1], 10));
  }

  // DD/MM/YY
  const dmy2Match = trimmed.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{2})$/);
  if (dmy2Match) {
    const yy = parseInt(dmy2Match[3], 10);
    const yyyy = yy > 50 ? 1900 + yy : 2000 + yy;
    return buildValidYMD(yyyy, parseInt(dmy2Match[2], 10), parseInt(dmy2Match[1], 10));
  }

  return null;
}

export function formatYMDToDMY(ymdStr?: string): string {
  const ymd = parseFechaIngresoToYMD(ymdStr);
  if (!ymd) return "";
  const [y, m, d] = ymd.split("-");
  return `${d}/${m}/${y}`;
}

export function getPacienteFilterValue(
  p: Paciente,
  idField: keyof Paciente,
  labelField: keyof Paciente
): string {
  const idVal = String(p[idField] || "").trim();
  if (idVal) return idVal;
  const labelVal = String(p[labelField] || "").trim();
  return labelVal ? `label:${labelVal.toLowerCase()}` : "";
}

function buildFilterMatcher(
  pacientes: Paciente[],
  selectedValues: string[],
  idField: keyof Paciente,
  labelField: keyof Paciente
): (p: Paciente) => boolean {
  if (!selectedValues || selectedValues.length === 0) {
    return () => true;
  }

  const singleMatchers = selectedValues.map((selectedValue) => {
    let targetNormalizedLabel = "";
    if (selectedValue.startsWith("label:")) {
      targetNormalizedLabel = selectedValue.slice(6).trim().toLowerCase();
    } else {
      const sample = pacientes.find((p) => String(p[idField] || "").trim() === selectedValue);
      if (sample) {
        targetNormalizedLabel = String(sample[labelField] || "").trim().toLowerCase();
      }
    }

    return { selectedValue, targetNormalizedLabel };
  });

  // OR logic within the same filter category
  return (p: Paciente) => {
    const pId = String(p[idField] || "").trim();
    const pLabelNorm = String(p[labelField] || "").trim().toLowerCase();
    return singleMatchers.some(({ selectedValue, targetNormalizedLabel }) => {
      if (pId && pId === selectedValue) return true;
      if (targetNormalizedLabel && pLabelNorm === targetNormalizedLabel) return true;
      return false;
    });
  };
}

export function getFilteredPacientes(pacientes: Paciente[], filters: FilterState): Paciente[] {
  const query = filters.searchTerm.toLowerCase().trim();
  const matchPjs = buildFilterMatcher(pacientes, filters.selectedPjs, "pjsId", "pjsLabel");
  const matchCiudad = buildFilterMatcher(pacientes, filters.selectedCiudad, "ciudadId", "ciudadLabel");
  const matchMedico = buildFilterMatcher(pacientes, filters.selectedMedico, "medicoId", "medicoLabel");
  const matchAseguradora = buildFilterMatcher(pacientes, filters.selectedAseguradora, "aseguradoraId", "aseguradoraLabel");
  const matchInstitucion = buildFilterMatcher(pacientes, filters.selectedInstitucion, "institucionId", "institucionLabel");
  const matchDispensacion = buildFilterMatcher(pacientes, filters.selectedDispensacion, "dispensacionId", "dispensacionLabel");
  const matchDistribuidor = buildFilterMatcher(pacientes, filters.selectedDistribuidor, "distribuidorId", "distribuidorLabel");
  const matchIndicacion = buildFilterMatcher(pacientes, filters.selectedIndicacion, "indicacionId", "indicacionLabel");
  const matchDosis = buildFilterMatcher(pacientes, filters.selectedDosis, "dosisId", "dosisLabel");

  const desdeYMD = filters.fechaIngresoDesde ? parseFechaIngresoToYMD(filters.fechaIngresoDesde) : null;
  const hastaYMD = filters.fechaIngresoHasta ? parseFechaIngresoToYMD(filters.fechaIngresoHasta) : null;

  return pacientes.filter((p) => {
    const matchSearch = 
      query === "" ||
      p.id.toLowerCase().includes(query) ||
      p.nombre.toLowerCase().includes(query) ||
      p.apellido.toLowerCase().includes(query) ||
      (p.ciudadLabel && p.ciudadLabel.toLowerCase().includes(query)) ||
      (p.medicoLabel && p.medicoLabel.toLowerCase().includes(query));

    // OR logic within selectedEstado
    const matchEstado =
      filters.selectedEstado.length === 0 ||
      filters.selectedEstado.some((st) => (st === "Activos" ? isPacienteActivo(p) : !isPacienteActivo(p)));

    // OR logic within selectedSector
    const matchSector =
      filters.selectedSector.length === 0 ||
      filters.selectedSector.includes(p.sector);

    let matchFechaIngreso = true;
    if (desdeYMD || hastaYMD) {
      if (desdeYMD && hastaYMD && desdeYMD > hastaYMD) {
        matchFechaIngreso = false;
      } else {
        const pacienteFechaYMD = parseFechaIngresoToYMD(p.fechaIngreso);
        if (!pacienteFechaYMD) {
          matchFechaIngreso = false;
        } else {
          if (desdeYMD && pacienteFechaYMD < desdeYMD) matchFechaIngreso = false;
          if (hastaYMD && pacienteFechaYMD > hastaYMD) matchFechaIngreso = false;
        }
      }
    }

    // AND logic across all different filters
    return (
      matchSearch &&
      matchEstado &&
      matchSector &&
      matchFechaIngreso &&
      matchPjs(p) &&
      matchCiudad(p) &&
      matchMedico(p) &&
      matchAseguradora(p) &&
      matchInstitucion(p) &&
      matchDispensacion(p) &&
      matchDistribuidor(p) &&
      matchIndicacion(p) &&
      matchDosis(p)
    );
  });
}

export function capitalizeProperName(str: string): string {
  if (!str) return "";
  return str
    .split(" ")
    .map((word) => {
      if (!word) return "";
      return word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();
    })
    .join(" ");
}

export function isPacienteActivo(p: Paciente): boolean {
  const statusVal = String(p.status || "").toLowerCase();
  const isInactive = statusVal === "inactive" || statusVal === "inactivo" || statusVal === "baja";
  const hasFechaBaja = Boolean(
    p.fechaBaja &&
    p.fechaBaja.trim() !== "" &&
    p.fechaBaja.trim().toLowerCase() !== "no tiene"
  );
  return !isInactive && !hasFechaBaja;
}


