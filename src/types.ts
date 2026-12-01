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
  selectedSector: "Todos" | "Público" | "Privado";
  selectedPjs: string;
  selectedCiudad: string;
  selectedMedico: string;
  selectedAseguradora: string;
  selectedInstitucion: string;
  selectedDispensacion: string;
  selectedDistribuidor: string;
  selectedIndicacion: string;
  selectedDosis: string;
}

export const INITIAL_FILTERS: FilterState = {
  searchTerm: "",
  selectedSector: "Todos",
  selectedPjs: "Todos",
  selectedCiudad: "Todos",
  selectedMedico: "Todos",
  selectedAseguradora: "Todos",
  selectedInstitucion: "Todos",
  selectedDispensacion: "Todos",
  selectedDistribuidor: "Todos",
  selectedIndicacion: "Todos",
  selectedDosis: "Todos",
};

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
  selectedValue: string,
  idField: keyof Paciente,
  labelField: keyof Paciente
): (p: Paciente) => boolean {
  if (selectedValue === "Todos") {
    return () => true;
  }

  let targetNormalizedLabel = "";
  if (selectedValue.startsWith("label:")) {
    targetNormalizedLabel = selectedValue.slice(6).trim().toLowerCase();
  } else {
    const sample = pacientes.find((p) => String(p[idField] || "").trim() === selectedValue);
    if (sample) {
      targetNormalizedLabel = String(sample[labelField] || "").trim().toLowerCase();
    }
  }

  return (p: Paciente) => {
    const pId = String(p[idField] || "").trim();
    if (pId && pId === selectedValue) return true;
    const pLabelNorm = String(p[labelField] || "").trim().toLowerCase();
    if (targetNormalizedLabel && pLabelNorm === targetNormalizedLabel) return true;
    return false;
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

  return pacientes.filter((p) => {
    const matchSearch = 
      query === "" ||
      p.id.toLowerCase().includes(query) ||
      p.nombre.toLowerCase().includes(query) ||
      p.apellido.toLowerCase().includes(query) ||
      (p.ciudadLabel && p.ciudadLabel.toLowerCase().includes(query)) ||
      (p.medicoLabel && p.medicoLabel.toLowerCase().includes(query));

    const matchSector = filters.selectedSector === "Todos" || p.sector === filters.selectedSector;

    return (
      matchSearch &&
      matchSector &&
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


