import React, { useState, useMemo, useRef } from "react";
import {
  Paciente,
  PacienteEstado,
  PACIENTE_ESTADOS,
  LookupItem,
  LookupType,
  FilterState,
  getFilteredPacientes,
  getPacienteEstado,
  getPacienteFechaByEstado,
  getPacienteFechaByEstadoYMD,
  getTodayLocalYMD,
  parseFechaIngresoToYMD,
  statusFromEstado,
} from "../types";
import CompactFilters from "./CompactFilters";
import { decryptText, encryptText } from "../encryptUtils";
import { 
  Search, 
  Filter, 
  Edit3, 
  Trash2, 
  Download, 
  Lock, 
  Unlock, 
  Eye, 
  Check, 
  X,
  FileSpreadsheet,
  FileText,
  Loader2,
  ChevronRight,
  Info,
  Database,
  ShieldAlert,
  CheckCircle2
} from "lucide-react";
import SearchableSelect from "./SearchableSelect";
import { buildPatientReportData } from "../utils/patientReportEngine";
import { generatePatientExcelReport } from "../utils/excelReportGenerator";
import { generatePatientPdfReport } from "../utils/pdfReportGenerator";

type EditFieldKey =
  | "estado"
  | "pjsId"
  | "ciudadId"
  | "medicoId"
  | "aseguradoraId"
  | "sector"
  | "institucionId"
  | "dispensacionId"
  | "distribuidorId"
  | "indicacionId"
  | "dosisId"
  | "lineaTratamiento"
  | "fechaIngreso"
  | "fechaGenerado"
  | "fechaBaja";

function isValidDateString(dateStr: string): boolean {
  if (!dateStr || !/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return false;
  const [yStr, mStr, dStr] = dateStr.split("-");
  const y = Number(yStr);
  const m = Number(mStr);
  const d = Number(dStr);
  if (y < 1900 || y > 2100 || m < 1 || m > 12 || d < 1 || d > 31) return false;
  const dt = new Date(y, m - 1, d);
  return dt.getFullYear() === y && dt.getMonth() === m - 1 && dt.getDate() === d;
}

export function formatDateToDMY(dateStr?: string): string {
  if (!dateStr) return "";
  
  // Clean off whitespaces and separators
  const trimmed = dateStr.trim();
  
  // If already in DD/MM/YYYY format
  if (/^\d{2}\/\d{2}\/\d{4}$/.test(trimmed)) {
    return trimmed;
  }

  // Handle DD/MM/YY (2-digit year)
  const dmy2Match = trimmed.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{2})$/);
  if (dmy2Match) {
    const dd = dmy2Match[1].padStart(2, '0');
    const mm = dmy2Match[2].padStart(2, '0');
    const yy = parseInt(dmy2Match[3], 10);
    const yyyy = yy > 50 ? 1900 + yy : 2000 + yy;
    return `${dd}/${mm}/${yyyy}`;
  }

  try {
    // Match YYYY-MM-DD
    const match = trimmed.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (match) {
      return `${match[3]}/${match[2]}/${match[1]}`;
    }
    
    // Fallback: Parse with Date object
    const d = new Date(trimmed);
    if (!isNaN(d.getTime())) {
      const dd = String(d.getDate()).padStart(2, '0');
      const mm = String(d.getMonth() + 1).padStart(2, '0');
      const yyyy = d.getFullYear();
      return `${dd}/${mm}/${yyyy}`;
    }
  } catch (e) {
    // ignore
  }
  return trimmed;
}

export function formatDateToYMD(dateStr?: string): string {
  if (!dateStr) {
    const today = new Date();
    const yyyy = today.getFullYear();
    const mm = String(today.getMonth() + 1).padStart(2, '0');
    const dd = String(today.getDate()).padStart(2, '0');
    return `${yyyy}-${mm}-${dd}`;
  }
  // If already YYYY-MM-DD
  if (/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
    return dateStr;
  }
  // If DD/MM/AAAA
  const match = dateStr.match(/^(\d{2})\/(\d{2})\/(\d{4})/);
  if (match) {
    return `${match[3]}-${match[2]}-${match[1]}`;
  }
  try {
    const d = new Date(dateStr);
    if (!isNaN(d.getTime())) {
      const yyyy = d.getFullYear();
      const mm = String(d.getMonth() + 1).padStart(2, '0');
      const dd = String(d.getDate()).padStart(2, '0');
      return `${yyyy}-${mm}-${dd}`;
    }
  } catch (e) {}
  
  return dateStr;
}

export function parseDateToTime(dateStr?: string, fallbackCreatedAt?: string): number {
  const finalStr = dateStr || (typeof fallbackCreatedAt === "string" ? fallbackCreatedAt.split("T")[0] : null);
  if (!finalStr) return 0;
  
  const trimmed = finalStr.trim();
  
  // DD/MM/YYYY Match
  const dmyMatch = trimmed.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/);
  if (dmyMatch) {
    const dd = parseInt(dmyMatch[1], 10);
    const mm = parseInt(dmyMatch[2], 10) - 1;
    const yyyy = parseInt(dmyMatch[3], 10);
    return new Date(yyyy, mm, dd).getTime();
  }

  // DD/MM/YY Match
  const dmy2Match = trimmed.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{2})$/);
  if (dmy2Match) {
    const dd = parseInt(dmy2Match[1], 10);
    const mm = parseInt(dmy2Match[2], 10) - 1;
    const yy = parseInt(dmy2Match[3], 10);
    const yyyy = yy > 50 ? 1900 + yy : 2000 + yy;
    return new Date(yyyy, mm, dd).getTime();
  }

  // YYYY-MM-DD Match
  const ymdMatch = trimmed.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (ymdMatch) {
    const yyyy = parseInt(ymdMatch[1], 10);
    const mm = parseInt(ymdMatch[2], 10) - 1;
    const dd = parseInt(ymdMatch[3], 10);
    return new Date(yyyy, mm, dd).getTime();
  }

  const d = new Date(trimmed);
  if (!isNaN(d.getTime())) {
    return d.getTime();
  }

  return 0;
}

export function calculateMonthsElapsed(fechaStr?: string, createdAt?: string): string {
  const dateStr = fechaStr || (typeof createdAt === "string" ? createdAt.split("T")[0] : null);
  if (!dateStr) return "0";
  try {
    let year = 0;
    let month = 0;
    let day = 0;

    const trimmed = dateStr.trim();
    
    // 1. Check for Excel serial number (e.g. 45412)
    const num = Number(trimmed);
    if (!isNaN(num) && num > 30000 && num < 60000) {
      const date = new Date(Math.round((num - 25569) * 86400) * 1000);
      if (!isNaN(date.getTime())) {
        day = date.getDate();
        month = date.getMonth();
        year = date.getFullYear();
      }
    } else {
      // 2. Check for DD/MM/YYYY or D/M/YYYY or DD-MM-YYYY or DD.MM.YYYY
      const dmyMatch = trimmed.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})/);
      if (dmyMatch) {
        day = parseInt(dmyMatch[1], 10);
        month = parseInt(dmyMatch[2], 10) - 1;
        year = parseInt(dmyMatch[3], 10);
      } else {
        // 3. Check for DD/MM/YY
        const dmy2Match = trimmed.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{2})$/);
        if (dmy2Match) {
          day = parseInt(dmy2Match[1], 10);
          month = parseInt(dmy2Match[2], 10) - 1;
          const yy = parseInt(dmy2Match[3], 10);
          year = yy > 50 ? 1900 + yy : 2000 + yy;
        } else {
          // 4. Check for YYYY-MM-DD or YYYY/MM/DD
          const ymdMatch = trimmed.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/);
          if (ymdMatch) {
            year = parseInt(ymdMatch[1], 10);
            month = parseInt(ymdMatch[2], 10) - 1;
            day = parseInt(ymdMatch[3], 10);
          } else {
            // Fallback standard parsing
            const d = new Date(trimmed);
            if (isNaN(d.getTime())) return "0";
            year = d.getFullYear();
            month = d.getMonth();
            day = d.getDate();
          }
        }
      }
    }
    
    if (!year) return "0";

    const ingressDate = new Date(year, month, day);
    const today = new Date();
    
    const diffYears = today.getFullYear() - ingressDate.getFullYear();
    const diffMonths = today.getMonth() - ingressDate.getMonth();
    let months = diffYears * 12 + diffMonths;
    
    // Adjust if current day is before the enrollment day
    if (today.getDate() < ingressDate.getDate()) {
      months--;
    }
    
    return months < 0 ? "0" : String(months);
  } catch (e) {
    return "0";
  }
}

interface PatientsTableProps {
  pacientes: Paciente[];
  lookups: Record<LookupType, LookupItem[]>;
  filters: FilterState;
  onFilterChange: (filters: FilterState) => void;
  onUpdatePaciente: (paciente: Paciente) => Promise<boolean | void>;
  onDeletePaciente: (id: string) => Promise<void>;
  onClearAllPacientes: () => Promise<void>;
  encryptionKey: string;
  onSetEncryptionKey: (key: string) => void;
  onNavigateToTab?: (tab: any) => void;
}

export default function PatientsTable({
  pacientes,
  lookups,
  filters,
  onFilterChange,
  onUpdatePaciente,
  onDeletePaciente,
  onClearAllPacientes,
  encryptionKey,
  onSetEncryptionKey,
  onNavigateToTab
}: PatientsTableProps) {
  // Edit modal state
  const [editingPaciente, setEditingPaciente] = useState<Paciente | null>(null);
  const [tempEstado, setTempEstado] = useState<PacienteEstado>("Activo");
  const [tempPjsId, setTempPjsId] = useState("");
  const [tempCiudadId, setTempCiudadId] = useState("");
  const [tempMedicoId, setTempMedicoId] = useState("");
  const [tempAseguradoraId, setTempAseguradoraId] = useState("");
  const [tempSector, setTempSector] = useState<"Público" | "Privado">("Privado");
  const [tempInstitucionId, setTempInstitucionId] = useState("");
  const [tempDispensacionId, setTempDispensacionId] = useState("");
  const [tempDistribuidorId, setTempDistribuidorId] = useState("");
  const [tempIndicacionId, setTempIndicacionId] = useState("");
  const [tempDosisId, setTempDosisId] = useState("");
  const [tempLineaTratamiento, setTempLineaTratamiento] = useState("");
  const [tempFechaIngreso, setTempFechaIngreso] = useState("");
  const [tempFechaGenerado, setTempFechaGenerado] = useState("");
  const [tempFechaBaja, setTempFechaBaja] = useState("");
  const [isUpdating, setIsUpdating] = useState(false);
  const [editFieldErrors, setEditFieldErrors] = useState<Partial<Record<EditFieldKey, boolean>>>({});
  const [editFormError, setEditFormError] = useState<string | null>(null);
  const [editSuccessMessage, setEditSuccessMessage] = useState<string | null>(null);
  const editFechaIngresoRef = useRef<HTMLInputElement>(null);
  const editFechaGeneradoRef = useRef<HTMLInputElement>(null);
  const editFechaBajaRef = useRef<HTMLInputElement>(null);

  const handleEditEstadoChange = (nextEstado: PacienteEstado) => {
    setTempEstado(nextEstado);
    clearEditFieldError("estado");
    const todayYMD = getTodayLocalYMD();
    if (nextEstado === "Activo") {
      if (!tempFechaIngreso.trim()) setTempFechaIngreso(todayYMD);
      clearEditFieldError("fechaIngreso");
    } else if (nextEstado === "Generado") {
      if (!tempFechaGenerado.trim()) setTempFechaGenerado(todayYMD);
      clearEditFieldError("fechaGenerado");
    } else if (nextEstado === "De baja") {
      if (!tempFechaBaja.trim()) setTempFechaBaja(todayYMD);
      clearEditFieldError("fechaBaja");
    }
  };

  const [isExportingExcel, setIsExportingExcel] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);

  const clearEditFieldError = (field: EditFieldKey) => {
    setEditFieldErrors((prev) => {
      if (!prev[field]) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });
  };

  // Detail panel state for expandables
  const [expandedPacienteId, setExpandedPacienteId] = useState<string | null>(null);

  // Key visual unlock state
  const [showKeyInput, setShowKeyInput] = useState(false);
  const [inputKey, setInputKey] = useState(encryptionKey);

  // Clear all states and action handlers
  const [confirmClear, setConfirmClear] = useState(false);
  const [clearingInProgress, setClearingInProgress] = useState(false);

  const handleClearAllClick = async () => {
    if (!confirmClear) {
      setConfirmClear(true);
      return;
    }
    
    setClearingInProgress(true);
    try {
      await onClearAllPacientes();
      setConfirmClear(false);
    } catch (e) {
      console.error(e);
    } finally {
      setClearingInProgress(false);
    }
  };

  // Retrieve lookup details
  const getSelectedLabel = (type: LookupType, id: string): string => {
    const list = lookups[type] || [];
    const found = list.find(item => item.id === id);
    if (!found) return "";
    return found.apellido ? `${found.nombre} ${found.apellido}` : found.nombre;
  };

  // Helper to sort alphabetically
  const sortLookupList = (arr: LookupItem[]) => {
    return [...arr].sort((a, b) => {
      const nameA = `${a.nombre} ${a.apellido || ""}`.trim().toLowerCase();
      const nameB = `${b.nombre} ${b.apellido || ""}`.trim().toLowerCase();
      return nameA.localeCompare(nameB, "es", { sensitivity: "base" });
    });
  };

  // Filter lists (only active lookups for select dropdowns) & Sort alphabetically!
  const activePjs = useMemo(() => sortLookupList((lookups.pjs || []).filter(p => p.status === "activo")), [lookups]);
  const activeCiudades = useMemo(() => sortLookupList((lookups.ciudades || []).filter(c => c.status === "activo")), [lookups]);
  const activeMedicos = useMemo(() => sortLookupList((lookups.medicos || []).filter(m => m.status === "activo")), [lookups]);
  const activeAseguradoras = useMemo(() => sortLookupList((lookups.aseguradoras || []).filter(a => a.status === "activo")), [lookups]);
  const activeInstituciones = useMemo(() => sortLookupList((lookups.instituciones || []).filter(i => i.status === "activo")), [lookups]);
  const activeDispensaciones = useMemo(() => sortLookupList((lookups.dispensaciones || []).filter(d => d.status === "activo")), [lookups]);
  const activeDistribuidores = useMemo(() => sortLookupList((lookups.distribuidores || []).filter(d => d.status === "activo")), [lookups]);
  const activeIndicaciones = useMemo(() => sortLookupList((lookups.indicaciones || []).filter(i => i.status === "activo")), [lookups]);
  const activeDosis = useMemo(() => sortLookupList((lookups.dosis || []).filter(d => d.status === "activo")), [lookups]);

  // Apply search, estado, year/month, and cascading catalog filters
  const filteredPacientes = useMemo(() => {
    return getFilteredPacientes(pacientes, filters)
      .sort((a, b) => {
        const timeA = parseDateToTime(getPacienteFechaByEstado(a) || a.fechaIngreso, a.createdAt);
        const timeB = parseDateToTime(getPacienteFechaByEstado(b) || b.fechaIngreso, b.createdAt);
        return timeB - timeA;
      });
  }, [pacientes, filters]);

  // Check if any filter is active
  const isAnyFilterActive = useMemo(() => {
    return (
      filters.searchTerm.trim() !== "" ||
      filters.selectedEstado.length > 0 ||
      filters.selectedSector.length > 0 ||
      filters.selectedPjs.length > 0 ||
      filters.selectedCiudad.length > 0 ||
      filters.selectedMedico.length > 0 ||
      filters.selectedAseguradora.length > 0 ||
      filters.selectedInstitucion.length > 0 ||
      filters.selectedDispensacion.length > 0 ||
      filters.selectedDistribuidor.length > 0 ||
      filters.selectedIndicacion.length > 0 ||
      filters.selectedDosis.length > 0 ||
      filters.selectedAnios.length > 0 ||
      filters.selectedMeses.length > 0
    );
  }, [filters]);

  // Initiate edit flow
  const handleOpenEdit = (p: Paciente) => {
    setEditFieldErrors({});
    setEditFormError(null);
    setEditingPaciente(p);
    setTempEstado(getPacienteEstado(p));
    setTempPjsId(p.pjsId);
    setTempCiudadId(p.ciudadId);
    setTempMedicoId(p.medicoId);
    setTempAseguradoraId(p.aseguradoraId);
    setTempSector(p.sector);
    setTempInstitucionId(p.institucionId);
    setTempDispensacionId(p.dispensacionId);
    setTempDistribuidorId(p.distribuidorId);
    setTempIndicacionId(p.indicacionId);
    setTempDosisId(p.dosisId);
    setTempLineaTratamiento(p.lineaTratamiento || "1era Línea");
    setTempFechaIngreso(parseFechaIngresoToYMD(p.fechaIngreso) || "");
    setTempFechaGenerado(parseFechaIngresoToYMD(p.fechaGenerado) || "");
    setTempFechaBaja(parseFechaIngresoToYMD(p.fechaBaja) || "");
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingPaciente) return;

    const errors: Partial<Record<EditFieldKey, boolean>> = {};

    if (!PACIENTE_ESTADOS.includes(tempEstado)) {
      errors.estado = true;
    }
    if (!tempPjsId || !(lookups.pjs || []).some(o => o.id === tempPjsId)) {
      errors.pjsId = true;
    }
    if (!tempCiudadId || !(lookups.ciudades || []).some(o => o.id === tempCiudadId)) {
      errors.ciudadId = true;
    }
    if (!tempMedicoId || !(lookups.medicos || []).some(o => o.id === tempMedicoId)) {
      errors.medicoId = true;
    }
    if (!tempAseguradoraId || !(lookups.aseguradoras || []).some(o => o.id === tempAseguradoraId)) {
      errors.aseguradoraId = true;
    }
    if (tempSector !== "Público" && tempSector !== "Privado") {
      errors.sector = true;
    }
    if (!tempInstitucionId || !(lookups.instituciones || []).some(o => o.id === tempInstitucionId)) {
      errors.institucionId = true;
    }
    if (!tempDispensacionId || !(lookups.dispensaciones || []).some(o => o.id === tempDispensacionId)) {
      errors.dispensacionId = true;
    }
    if (!tempDistribuidorId || !(lookups.distribuidores || []).some(o => o.id === tempDistribuidorId)) {
      errors.distribuidorId = true;
    }
    if (!tempIndicacionId || !(lookups.indicaciones || []).some(o => o.id === tempIndicacionId)) {
      errors.indicacionId = true;
    }
    if (!tempDosisId || !(lookups.dosis || []).some(o => o.id === tempDosisId)) {
      errors.dosisId = true;
    }
    if (!tempLineaTratamiento || !tempLineaTratamiento.trim()) {
      errors.lineaTratamiento = true;
    }

    if (editFechaIngresoRef.current?.validity?.badInput || (tempFechaIngreso.trim() !== "" && !isValidDateString(tempFechaIngreso))) {
      errors.fechaIngreso = true;
    }
    if (editFechaGeneradoRef.current?.validity?.badInput || (tempFechaGenerado.trim() !== "" && !isValidDateString(tempFechaGenerado))) {
      errors.fechaGenerado = true;
    }
    if (editFechaBajaRef.current?.validity?.badInput || (tempFechaBaja.trim() !== "" && !isValidDateString(tempFechaBaja))) {
      errors.fechaBaja = true;
    }

    if (tempEstado === "Activo" && !isValidDateString(tempFechaIngreso)) {
      errors.fechaIngreso = true;
    }
    if (tempEstado === "Generado" && !isValidDateString(tempFechaGenerado)) {
      errors.fechaGenerado = true;
    }
    if (tempEstado === "De baja" && !isValidDateString(tempFechaBaja)) {
      errors.fechaBaja = true;
    }

    if (Object.keys(errors).length > 0) {
      setEditFieldErrors(errors);
      setEditFormError(
        "Deben completarse todos los campos obligatorios y la fecha correspondiente al estado seleccionado antes de actualizar."
      );
      return;
    }

    setEditFieldErrors({});
    setEditFormError(null);
    setIsUpdating(true);

    const pack: Paciente = {
      ...editingPaciente,
      pjsId: tempPjsId,
      pjsLabel: getSelectedLabel("pjs", tempPjsId),
      ciudadId: tempCiudadId,
      ciudadLabel: getSelectedLabel("ciudades", tempCiudadId),
      medicoId: tempMedicoId,
      medicoLabel: getSelectedLabel("medicos", tempMedicoId),
      aseguradoraId: tempAseguradoraId,
      aseguradoraLabel: getSelectedLabel("aseguradoras", tempAseguradoraId),
      sector: tempSector,
      institucionId: tempInstitucionId,
      institucionLabel: getSelectedLabel("instituciones", tempInstitucionId),
      dispensacionId: tempDispensacionId,
      dispensacionLabel: getSelectedLabel("dispensaciones", tempDispensacionId),
      distribuidorId: tempDistribuidorId,
      distribuidorLabel: getSelectedLabel("distribuidores", tempDistribuidorId),
      indicacionId: tempIndicacionId,
      indicacionLabel: getSelectedLabel("indicaciones", tempIndicacionId),
      dosisId: tempDosisId,
      dosisLabel: getSelectedLabel("dosis", tempDosisId),
      lineaTratamiento: tempLineaTratamiento,
      fechaIngreso: tempFechaIngreso.trim() !== "" ? formatDateToDMY(tempFechaIngreso) : "",
      fechaGenerado: tempFechaGenerado.trim() !== "" ? formatDateToDMY(tempFechaGenerado) : "",
      fechaBaja: tempFechaBaja.trim() !== "" ? formatDateToDMY(tempFechaBaja) : "",
      estado: tempEstado,
      status: statusFromEstado(tempEstado),
      updatedAt: new Date().toISOString()
    };

    try {
      const updatedOk = await onUpdatePaciente(pack);
      if (updatedOk === false) {
        setEditFormError("No se pudo actualizar el registro en la base de datos. Intente nuevamente.");
        return;
      }
      setEditingPaciente(null);
      setEditSuccessMessage(`Registro [${pack.id}] actualizado correctamente.`);
    } catch (e) {
      setEditFormError("Error al actualizar paciente.");
    } finally {
      setIsUpdating(false);
    }
  };

  // Update dynamic decryption key
  const handleApplyKey = (e: React.FormEvent) => {
    e.preventDefault();
    onSetEncryptionKey(inputKey);
    setShowKeyInput(false);
  };

  /**
   * Native multi-page A4 Landscape PDF report generator
   * Powered by the exact same patientReportEngine data as the Excel workbook.
   */
  const handleGeneratePDF = () => {
    setExportError(null);
    try {
      const report = buildPatientReportData({
        filteredPacientes,
        filters,
        lookups,
      });
      generatePatientPdfReport(report);
    } catch (error) {
      console.error("Error al generar el informe PDF:", error);
      setExportError("No se pudo generar el informe PDF. Intente nuevamente.");
    }
  };

  /**
   * Native multi-sheet Excel (.xlsx) professional report generator
   * Powered by the exact same patientReportEngine data & formulas.
   */
  const handleGenerateExcel = async () => {
    if (isExportingExcel) return;
    setIsExportingExcel(true);
    setExportError(null);
    try {
      const report = buildPatientReportData({
        filteredPacientes,
        filters,
        lookups,
      });
      const xlsxBytes = await generatePatientExcelReport(report);
      const blob = new Blob([xlsxBytes], {
        type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = report.excelFileName;
      document.body.appendChild(anchor);
      anchor.click();
      document.body.removeChild(anchor);
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (error) {
      console.error("Error al generar el informe Excel:", error);
      setExportError("No se pudo generar el informe Excel (.xlsx). Intente nuevamente.");
    } finally {
      setIsExportingExcel(false);
    }
  };

  return (
    <div className="space-y-6 animate-fade-in" id="patients-data-explorer-panel">
      
      {/* Encryption toolbar block */}
      <div className="bg-slate-900 text-white p-4 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-4 border border-slate-800">
        <div className="flex items-center gap-3">
          <div className="p-2.5 bg-emerald-500/10 rounded-xl text-emerald-400">
            <Lock className="h-5 w-5" />
          </div>
          <div>
            <h3 className="text-sm font-semibold flex items-center gap-2">
              Seguridad de Registros Clínicos Cifrados
              <span className="bg-emerald-500/20 text-emerald-300 text-[10px] px-2 py-0.5 rounded font-mono font-medium">Zero-Trust</span>
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Clave de desencriptado activa: <span className="font-mono text-emerald-300 font-bold">{encryptionKey}</span>
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {showKeyInput ? (
            <form onSubmit={handleApplyKey} className="flex gap-1.5 w-full sm:w-auto">
              <input
                type="text"
                value={inputKey}
                onChange={(e) => setInputKey(e.target.value)}
                placeholder="Ingresar nueva contraseña..."
                className="bg-slate-800 border border-slate-700 text-slate-100 rounded-lg px-2.5 py-1.5 text-xs focus:ring-1 focus:ring-emerald-400 focus:outline-none"
              />
              <button
                type="submit"
                className="bg-emerald-600 hover:bg-emerald-500 text-white px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer"
              >
                Aplicar
              </button>
              <button
                type="button"
                onClick={() => setShowKeyInput(false)}
                className="text-slate-400 hover:text-slate-200 px-2 py-1 text-xs cursor-pointer"
              >
                X
              </button>
            </form>
          ) : (
            <button
              onClick={() => {
                setInputKey(encryptionKey);
                setShowKeyInput(true);
              }}
              className="bg-slate-800 hover:bg-slate-700 hover:text-slate-50 border border-slate-700 text-slate-300 text-xs py-1.5 px-3.5 rounded-xl inline-flex items-center gap-1.5 font-medium cursor-pointer transition-colors"
            >
              <Unlock className="h-3.5 w-3.5" />
              Modificar Clave de Encriptado
            </button>
          )}
        </div>
      </div>

      {editSuccessMessage && (
        <div className="p-3.5 rounded-xl border bg-emerald-50 border-emerald-100 text-emerald-800 flex items-center justify-between gap-3 text-xs font-medium animate-fade-in">
          <div className="flex items-center gap-2.5">
            <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
            <span>{editSuccessMessage}</span>
          </div>
          <button
            type="button"
            onClick={() => setEditSuccessMessage(null)}
            className="text-emerald-600 hover:text-emerald-800 p-1 rounded cursor-pointer"
            aria-label="Cerrar mensaje"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Dynamic Filters panel */}
      <div className="bg-white p-4 rounded-2xl border border-slate-150 shadow-xs space-y-3" id="filters-container">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 border-b border-slate-100 pb-2">
          <div className="flex items-center gap-2">
            <Filter className="h-4 w-4 text-emerald-600" />
            <h3 className="font-semibold text-slate-800 text-sm">Filtros y Búsqueda Avanzada</h3>
          </div>
          
          <div className="flex items-center gap-2 self-stretch sm:self-auto justify-end flex-wrap">
            <button
              type="button"
              onClick={handleGeneratePDF}
              className="px-3.5 py-1.5 bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold rounded-xl inline-flex items-center gap-1.5 transition-colors cursor-pointer shadow-xs"
              title="Descargar informe en formato PDF según filtros actuales"
            >
              <FileText className="h-4 w-4 shrink-0" />
              <span>Descargar informe PDF</span>
            </button>

            <button
              type="button"
              onClick={handleGenerateExcel}
              disabled={isExportingExcel}
              className="px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-xs font-semibold rounded-xl inline-flex items-center gap-1.5 transition-colors cursor-pointer shadow-xs"
              title="Descargar informe profesional en formato Excel (.xlsx) según filtros actuales"
            >
              {isExportingExcel ? (
                <Loader2 className="h-4 w-4 shrink-0 animate-spin" />
              ) : (
                <FileSpreadsheet className="h-4 w-4 shrink-0" />
              )}
              <span>{isExportingExcel ? "Generando Excel..." : "Descargar informe Excel"}</span>
            </button>
          </div>
        </div>

        {exportError && (
          <div className="p-2.5 rounded-xl border bg-rose-50 border-rose-200 text-rose-700 text-xs font-medium flex items-center justify-between gap-2">
            <span>{exportError}</span>
            <button
              type="button"
              onClick={() => setExportError(null)}
              className="text-rose-600 hover:text-rose-800 p-0.5 cursor-pointer"
              aria-label="Cerrar aviso"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        {/* Integrated permanently visible multi-select filters */}
        <CompactFilters
          pacientes={pacientes}
          filters={filters}
          onChange={onFilterChange}
          lookups={lookups}
          integratedMode
        />

        {/* Filters Summary */}
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 bg-slate-50 p-2 rounded-lg border border-slate-100">
          <div className="flex items-center gap-1.5">
            <Info className="h-3.5 w-3.5 text-slate-400 shrink-0" />
            <span>
              {isAnyFilterActive
                ? `Filtrado clínico activo (Estado: ${
                    filters.selectedEstado.length === 0 ? "Todos" : filters.selectedEstado.join(", ")
                  })`
                : "Mostrando todos los registros (Estado: Todos)"}
            </span>
          </div>
          <span className="text-slate-600">
            Mostrando <strong className="text-slate-900">{filteredPacientes.length}</strong> de{" "}
            <strong className="text-slate-900">{pacientes.length}</strong> registros
          </span>
        </div>
      </div>

      {/* Main Grid View of Patients - Mobile-first responsive card layout */}
      <div className="bg-white rounded-2xl border border-slate-100 shadow-xs overflow-hidden md:max-h-[calc(100vh-25rem)] md:min-h-[480px] overflow-y-auto custom-scrollbar" id="patients-data-grid-box">
        
        {pacientes.length === 0 ? (
          <div className="p-16 text-center flex flex-col items-center justify-center space-y-4 animate-fade-in" id="empty-database-guideline">
            <div className="bg-slate-50 border border-slate-150 border-dashed rounded-full h-14 w-14 flex items-center justify-center text-slate-400">
              <Database className="h-7 w-7 text-slate-450" />
            </div>
            <div className="space-y-1.5 max-w-md">
              <h3 className="font-bold text-slate-800 text-sm">Base de Datos de Pacientes Vacía</h3>
              <p className="text-xs text-slate-500 leading-relaxed">
                Has vaciado todos los registros clínicos de pacientes con éxito. Puedes registrar un nuevo paciente manualmente o importar una base de datos de Google Sheets o Excel en unos segundos.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 pt-2 justify-center">
              {onNavigateToTab && (
                <button
                  type="button"
                  onClick={() => onNavigateToTab("importor")}
                  className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-xl shadow-xs transition-colors flex items-center gap-1.5 cursor-pointer border-0"
                >
                  <FileSpreadsheet className="h-4 w-4" />
                  Importar de Excel o Google Sheets
                </button>
              )}
              {onNavigateToTab && (
                <button
                  type="button"
                  onClick={() => onNavigateToTab("ingreso")}
                  className="px-4 py-2 bg-slate-900 hover:bg-slate-850 text-white text-xs font-semibold rounded-xl transition-colors cursor-pointer border-0"
                >
                  Registrar Individualmente
                </button>
              )}
            </div>
          </div>
        ) : (
          <>
            {/* Desktop View Table: hidden on mobile */}
            <div className="hidden lg:block overflow-x-auto w-full">
          {filteredPacientes.length === 0 ? (
            <div className="p-16 text-center text-slate-400">
              Ningún registro clínico coincide con los criterios de búsqueda elegidos.
            </div>
          ) : (
            <table className="w-full text-left text-xs text-slate-700">
              <thead className="bg-slate-50/95 border-b border-slate-100 text-[10px] font-semibold text-slate-400 uppercase tracking-tight sticky top-0 z-10 backdrop-blur-xs">
                <tr>
                  <th className="py-3.5 px-4 bg-slate-50/95">PJS</th>
                  <th className="py-3.5 px-4 bg-slate-50/95">Estado</th>
                  <th className="py-3.5 px-4 bg-slate-50/95">Ciudad / Sede</th>
                  <th className="py-3.5 px-4 bg-slate-50/95">Médico</th>
                  <th className="py-3.5 px-4 bg-slate-50/95">Aseguradora</th>
                  <th className="py-3.5 px-4 bg-slate-50/95 font-bold text-slate-500">Sector</th>
                  <th className="py-3.5 px-4 bg-slate-50/95">Institución</th>
                  <th className="py-3.5 px-4 bg-slate-50/95">Dispensación</th>
                  <th className="py-3.5 px-4 bg-slate-50/95">Distribuidor</th>
                  <th className="py-3.5 px-4 bg-slate-50/95">Indicación</th>
                  <th className="py-3.5 px-4 bg-slate-50/95">Dosis</th>
                  <th className="py-3.5 px-4 bg-slate-50/95">Línea Tto.</th>
                  <th className="py-3.5 px-4 bg-slate-50/95">Fechas por Estado</th>
                  <th className="py-3.5 px-4 bg-slate-50/95 text-center">Meses</th>
                  <th className="py-3.5 px-4 bg-slate-50/95 text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredPacientes.map((p) => {
                  const isExpanded = expandedPacienteId === p.id;
                  const estadoActual = getPacienteEstado(p);
                  const activoYMD = parseFechaIngresoToYMD(p.fechaIngreso);
                  const generadoYMD = parseFechaIngresoToYMD(p.fechaGenerado);
                  const bajaYMD = parseFechaIngresoToYMD(p.fechaBaja);
                  const estadoFechaYMD = getPacienteFechaByEstadoYMD(p, estadoActual);
                  const sinFechaEstado = !estadoFechaYMD;
                  const estadoBadgeCls =
                    estadoActual === "Activo"
                      ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                      : estadoActual === "Generado"
                      ? "bg-amber-50 text-amber-700 border-amber-200"
                      : "bg-rose-50 text-rose-700 border-rose-200";

                  return (
                    <React.Fragment key={p.id}>
                      <tr className="hover:bg-slate-50/50 transition-colors">
                        <td className="py-3 px-4 font-semibold text-slate-900">
                          {p.pjsLabel || <span className="text-slate-350">—</span>}
                        </td>
                        <td className="py-3 px-4">
                          <span className={`px-2 py-0.5 rounded border text-[10px] font-bold whitespace-nowrap ${estadoBadgeCls}`}>
                            {estadoActual}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-slate-600">
                          {p.ciudadLabel || <span className="text-slate-300">No asoc.</span>}
                        </td>
                        <td className="py-3 px-4 text-slate-600">
                          {p.medicoLabel || <span className="text-slate-300">No asoc.</span>}
                        </td>
                        <td className="py-3 px-4 text-slate-600">
                          {p.aseguradoraLabel || <span className="text-slate-300">No asoc.</span>}
                        </td>
                        <td className="py-3 px-4">
                          <span className={`px-2 py-0.5 rounded text-[10px] font-medium leading-tight ${
                            p.sector === "Público" 
                              ? "bg-emerald-50 text-emerald-700 font-semibold" 
                              : "bg-sky-50 text-sky-700 font-semibold"
                          }`}>
                            {p.sector}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-slate-600">
                          {p.institucionLabel || <span className="text-slate-300">—</span>}
                        </td>
                        <td className="py-3 px-4 text-slate-600">
                          {p.dispensacionLabel || <span className="text-slate-300">—</span>}
                        </td>
                        <td className="py-3 px-4 text-slate-600">
                          {p.distribuidorLabel || <span className="text-slate-300">—</span>}
                        </td>
                        <td className="py-3 px-4 text-slate-600">
                          {p.indicacionLabel || <span className="text-slate-300">—</span>}
                        </td>
                        <td className="py-3 px-4 text-slate-600 font-mono text-[10px]">
                          {p.dosisLabel || <span className="text-slate-305">—</span>}
                        </td>
                        <td className="py-3 px-4 text-slate-600 font-medium whitespace-nowrap">
                          {p.lineaTratamiento || "1era Línea"}
                        </td>
                        <td className="py-3 px-4 text-slate-600 font-mono text-[11px]">
                          <div className="flex flex-col gap-1 items-start">
                            {activoYMD && (
                              <span className="bg-emerald-50/70 border border-emerald-200/70 rounded px-1.5 py-0.5 text-[9.5px] text-emerald-800 inline-block font-semibold whitespace-nowrap">
                                Activo: {formatDateToDMY(activoYMD)}
                              </span>
                            )}
                            {generadoYMD && (
                              <span className="bg-amber-50 border border-amber-200/80 text-amber-800 rounded px-1.5 py-0.5 text-[9.5px] inline-block font-semibold whitespace-nowrap">
                                Generado: {formatDateToDMY(generadoYMD)}
                              </span>
                            )}
                            {bajaYMD && (
                              <span className="bg-rose-50 border border-rose-200/80 text-rose-700 rounded px-1.5 py-0.5 text-[9.5px] inline-block font-extrabold whitespace-nowrap">
                                Baja: {formatDateToDMY(bajaYMD)}
                              </span>
                            )}
                            {sinFechaEstado && (
                              <span
                                className="bg-slate-100 border border-slate-200 text-slate-500 rounded px-1.5 py-0.5 text-[9px] inline-block font-sans italic whitespace-nowrap"
                                title={`Registro sin fecha disponible para el estado ${estadoActual}`}
                              >
                                Sin fecha ({estadoActual})
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="py-3 px-4 text-slate-600 text-center">
                          <span className="bg-indigo-50 border border-indigo-200/60 rounded px-2.5 py-0.5 text-[11px] text-indigo-700 inline-block font-sans font-bold tracking-normal leading-tight">
                            {estadoFechaYMD ? calculateMonthsElapsed(estadoFechaYMD) : "—"}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              onClick={() => setExpandedPacienteId(isExpanded ? null : p.id)}
                              className="p-1 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded transition-colors cursor-pointer"
                              title="Ver ficha exhaustiva completa"
                            >
                              <Eye className="h-4 w-4" />
                            </button>
                            <button
                              onClick={() => handleOpenEdit(p)}
                              className="p-1 text-slate-400 hover:text-emerald-700 hover:bg-slate-100 rounded transition-colors cursor-pointer"
                              title="Editar registro clínico"
                            >
                              <Edit3 className="h-4 w-4" />
                            </button>
                            <button
                              onClick={() => {
                                if(confirm(`¿Está seguro de enviar a la papelera el registro [${p.id}]?`)) {
                                  onDeletePaciente(p.id);
                                }
                              }}
                              className="p-1 text-slate-400 hover:text-rose-600 hover:bg-slate-100 rounded transition-colors cursor-pointer"
                               title="Eliminar registro"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                      {isExpanded && (
                        <tr className="bg-slate-50/50">
                          <td colSpan={15} className="py-4 px-6">
                            <div className="bg-white p-5 rounded-xl border border-slate-200 grid grid-cols-1 md:grid-cols-3 gap-6 text-xs text-slate-600 leading-normal">
                              
                              {/* Clinical Left block */}
                              <div className="space-y-2.5">
                                <h4 className="font-bold text-slate-800 uppercase tracking-tight text-[11px]">Filiación Científica</h4>
                                <p><strong>Código Registro:</strong> {p.id}</p>
                                <p><strong>Estado Actual:</strong> <span className={`px-1.5 py-0.5 rounded border text-[10px] font-bold ${estadoBadgeCls}`}>{estadoActual}</span></p>
                                <p><strong>Sede de Acción:</strong> {p.ciudadLabel || "No asignado"}</p>
                                <p><strong>Jurídico (PJS):</strong> {p.pjsLabel || "Particular / Sin asociar"}</p>
                                <p><strong>Fecha de Activo:</strong> {activoYMD ? formatDateToDMY(activoYMD) : "Sin fecha disponible"}</p>
                                <p><strong>Fecha de Generado:</strong> {generadoYMD ? formatDateToDMY(generadoYMD) : "Sin fecha disponible"}</p>
                                <p><strong>Fecha de Baja:</strong> {bajaYMD ? <span className="text-rose-600 font-extrabold bg-rose-50 px-1.5 py-0.5 rounded border border-rose-100 font-mono text-[10px]">{formatDateToDMY(bajaYMD)}</span> : "Sin fecha disponible"}</p>
                                {sinFechaEstado && (
                                  <p className="text-[11px] text-amber-700 font-semibold">
                                    Registro sin fecha disponible para el estado actual ({estadoActual}).
                                  </p>
                                )}
                              </div>

                              {/* Clinical Center block */}
                              <div className="space-y-2.5">
                                <h4 className="font-bold text-slate-800 uppercase tracking-tight text-[11px]">Tratamiento Farmacológico</h4>
                                <p><strong>Médico Tratante:</strong> {p.medicoLabel || "No asignado"}</p>
                                <p><strong>Aseguradora:</strong> {p.aseguradoraLabel || "Sin seguro"}</p>
                                <p><strong>Sector:</strong> {p.sector}</p>
                                <p><strong>Institución:</strong> {p.institucionLabel || "No especificada"}</p>
                                <p><strong>Línea de Tratamiento:</strong> {p.lineaTratamiento || "1era Línea"}</p>
                              </div>

                              {/* Clinical Right block */}
                              <div className="space-y-2.5">
                                <h4 className="font-bold text-slate-800 uppercase tracking-tight text-[11px]">Abastecimiento & Logística</h4>
                                <p><strong>Dispensación:</strong> {p.dispensacionLabel || "—"}</p>
                                <p><strong>Distribuidor:</strong> {p.distribuidorLabel || "—"}</p>
                                <p><strong>Indicación clínica:</strong> {p.indicacionLabel || "—"}</p>
                                <p><strong>Dosis:</strong> {p.dosisLabel || "—"}</p>
                              </div>

                            </div>
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>

        {/* Mobile View: Cards instead of tables */}
        <div className="block lg:hidden divide-y divide-slate-100">
          {filteredPacientes.length === 0 ? (
            <div className="p-12 text-center text-slate-400 text-xs">
              Ningún registro clínico coincide con la búsqueda.
            </div>
          ) : (
            filteredPacientes.map((p) => {
              const isExpanded = expandedPacienteId === p.id;
              const estadoActual = getPacienteEstado(p);
              const activoYMD = parseFechaIngresoToYMD(p.fechaIngreso);
              const generadoYMD = parseFechaIngresoToYMD(p.fechaGenerado);
              const bajaYMD = parseFechaIngresoToYMD(p.fechaBaja);
              const estadoFechaYMD = getPacienteFechaByEstadoYMD(p, estadoActual);
              const sinFechaEstado = !estadoFechaYMD;
              const estadoBadgeCls =
                estadoActual === "Activo"
                  ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                  : estadoActual === "Generado"
                  ? "bg-amber-50 text-amber-700 border-amber-200"
                  : "bg-rose-50 text-rose-700 border-rose-200";
              return (
                <div key={p.id} className="p-4 space-y-3">
                  <div className="flex justify-between items-start gap-2">
                    <div>
                      <h4 className="font-semibold text-slate-900 text-sm">{p.pjsLabel || "Sin Jurídico / Particular"}</h4>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <span className={`px-2 py-0.5 text-[10px] font-bold rounded border ${estadoBadgeCls}`}>
                        {estadoActual}
                      </span>
                      <span className={`px-2 py-0.5 text-[10px] font-medium rounded ${
                        p.sector === "Público" ? "bg-emerald-50 text-emerald-700" : "bg-sky-50 text-sky-700"
                      }`}>
                        {p.sector}
                      </span>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2 text-xs text-slate-600">
                    <div>
                      <span className="block text-[10px] font-medium text-slate-400">Ciudad</span>
                      {p.ciudadLabel || "No asignado"}
                    </div>
                    <div>
                      <span className="block text-[10px] font-medium text-slate-400">Fechas por Estado</span>
                      <div className="space-y-0.5 font-mono text-[10px]">
                        {activoYMD && <div>Activo: {formatDateToDMY(activoYMD)}</div>}
                        {generadoYMD && <div className="text-amber-700 font-semibold">Generado: {formatDateToDMY(generadoYMD)}</div>}
                        {bajaYMD && <div className="text-rose-700 font-bold">Baja: {formatDateToDMY(bajaYMD)}</div>}
                        {sinFechaEstado && (
                          <div className="font-sans italic text-slate-500">Sin fecha para {estadoActual}</div>
                        )}
                      </div>
                    </div>
                    <div>
                      <span className="block text-[10px] font-medium text-slate-400">Meses Transcurridos</span>
                      <span className="font-mono bg-indigo-50 text-indigo-700 font-bold px-1 py-0.5 rounded text-[10px]">
                        {estadoFechaYMD ? `${calculateMonthsElapsed(estadoFechaYMD)} meses` : "Sin fecha"}
                      </span>
                    </div>
                    <div>
                      <span className="block text-[10px] font-medium text-slate-400">Aseguradora</span>
                      {p.aseguradoraLabel || "Particular"}
                    </div>
                    <div>
                      <span className="block text-[10px] font-medium text-slate-400">Indicación</span>
                      {p.indicacionLabel || "—"}
                    </div>
                  </div>

                  <div className="flex items-center justify-between border-t border-slate-50 pt-2.5">
                    <button 
                      onClick={() => setExpandedPacienteId(isExpanded ? null : p.id)}
                      className="text-xs text-emerald-600 font-semibold flex items-center gap-0.5 cursor-pointer"
                    >
                      {isExpanded ? "Ocultar Detalles" : "Ver Ficha Completa"}
                      <ChevronRight className={`h-3 w-3 transition-transform ${isExpanded ? "rotate-90" : ""}`} />
                    </button>
                    
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => handleOpenEdit(p)}
                        className="p-1 px-2.5 bg-slate-50 hover:bg-slate-100 text-slate-600 border border-slate-200 rounded text-[11px] font-medium cursor-pointer"
                      >
                        Editar
                      </button>
                      <button
                        onClick={() => {
                          if(confirm(`¿Desea dar de baja permanentemente el registro [${p.id}]?`)) {
                            onDeletePaciente(p.id);
                          }
                        }}
                        className="p-1 text-rose-600 hover:bg-rose-50 rounded cursor-pointer"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>

                  {isExpanded && (
                    <div className="bg-slate-50 p-3 rounded-xl border border-slate-200 space-y-2.5 text-xs text-slate-600 animate-fade-in mt-1">
                      <p><strong>Médico:</strong> {p.medicoLabel || "No asignado"}</p>
                      <p><strong>Miembro PJS:</strong> {p.pjsLabel || "Particular"}</p>
                      <p><strong>Establecimiento:</strong> {p.institucionLabel || "No registrado"}</p>
                      <p><strong>Línea de Tratamiento:</strong> {p.lineaTratamiento || "1era Línea"}</p>
                      <p><strong>Dosis:</strong> {p.dosisLabel || "—"}</p>
                      <p><strong>Distribuidor:</strong> {p.distribuidorLabel || "—"}</p>
                      <p><strong>Dispensación:</strong> {p.dispensacionLabel || "—"}</p>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>

      </>
    )}

      </div>

      {/* Edit Paciente Modal dialog */}
      {editingPaciente && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4 z-50 overflow-y-auto animate-fade-in" id="edit-patient-overlay">
          <div className="bg-white rounded-2xl max-w-3xl w-full border border-slate-200 shadow-xl overflow-hidden animate-fade-in">
            <div className="bg-slate-50 px-5 border-b border-slate-150 py-4 flex items-center justify-between">
              <h3 className="font-bold text-slate-800 text-sm">
                Editar Expediente Médico: {editingPaciente.id}
              </h3>
              <button
                onClick={() => setEditingPaciente(null)}
                className="text-slate-400 hover:text-slate-600 p-1.5 rounded-full hover:bg-slate-200/50 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSaveEdit} noValidate className="p-6 space-y-5" id="patient-editing-form">
              {editFormError && (
                <div className="p-3 rounded-xl border border-rose-200 bg-rose-50 text-rose-800 flex items-start gap-2.5 text-xs font-medium animate-fade-in">
                  <ShieldAlert className="h-4 w-4 text-rose-600 shrink-0 mt-0.5" />
                  <span>{editFormError}</span>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">

                {/* PJS */}
                <div>
                  <label className={`block text-[11px] font-medium mb-1 ${editFieldErrors.pjsId ? "text-rose-600 font-semibold" : "text-slate-500"}`}>Miembro PJS *</label>
                  <SearchableSelect
                    id="edit-pjs"
                    value={tempPjsId}
                    onChange={(val) => {
                      setTempPjsId(val);
                      if (val) clearEditFieldError("pjsId");
                    }}
                    options={sortLookupList(lookups.pjs || [])}
                    placeholder="-- Sin asociar --"
                    required
                    hasError={Boolean(editFieldErrors.pjsId)}
                  />
                </div>

                {/* Ciudad */}
                <div>
                  <label className={`block text-[11px] font-medium mb-1 ${editFieldErrors.ciudadId ? "text-rose-600 font-semibold" : "text-slate-500"}`}>Ciudad del Perú *</label>
                  <SearchableSelect
                    id="edit-ciudad"
                    value={tempCiudadId}
                    onChange={(val) => {
                      setTempCiudadId(val);
                      if (val) clearEditFieldError("ciudadId");
                    }}
                    options={sortLookupList(lookups.ciudades || [])}
                    placeholder="-- Sin asociar --"
                    required
                    hasError={Boolean(editFieldErrors.ciudadId)}
                  />
                </div>

                {/* Medico */}
                <div>
                  <label className={`block text-[11px] font-medium mb-1 ${editFieldErrors.medicoId ? "text-rose-600 font-semibold" : "text-slate-500"}`}>Médico Tratante *</label>
                  <SearchableSelect
                    id="edit-medico"
                    value={tempMedicoId}
                    onChange={(val) => {
                      setTempMedicoId(val);
                      if (val) clearEditFieldError("medicoId");
                    }}
                    options={sortLookupList(lookups.medicos || [])}
                    placeholder="-- Sin asociar --"
                    required
                    hasError={Boolean(editFieldErrors.medicoId)}
                  />
                </div>

                {/* Aseguradora */}
                <div>
                  <label className={`block text-[11px] font-medium mb-1 ${editFieldErrors.aseguradoraId ? "text-rose-600 font-semibold" : "text-slate-500"}`}>Aseguradora *</label>
                  <SearchableSelect
                    id="edit-aseguradora"
                    value={tempAseguradoraId}
                    onChange={(val) => {
                      setTempAseguradoraId(val);
                      if (val) clearEditFieldError("aseguradoraId");
                    }}
                    options={sortLookupList(lookups.aseguradoras || [])}
                    placeholder="-- Sin asegurar --"
                    required
                    hasError={Boolean(editFieldErrors.aseguradoraId)}
                  />
                </div>

                {/* Sector */}
                <div>
                  <label className={`block text-[11px] font-medium mb-1 ${editFieldErrors.sector ? "text-rose-600 font-semibold" : "text-slate-500"}`}>Sector Salud *</label>
                  <select
                    required
                    value={tempSector}
                    onChange={(e) => {
                      setTempSector(e.target.value as any);
                      clearEditFieldError("sector");
                    }}
                    aria-invalid={Boolean(editFieldErrors.sector)}
                    className={`w-full rounded-lg px-3 py-1.5 text-xs focus:ring-1 border ${
                      editFieldErrors.sector
                        ? "text-rose-900 bg-rose-50/50 border-rose-500 focus:ring-rose-500"
                        : "text-slate-800 bg-white border-slate-200 focus:ring-emerald-500"
                    }`}
                  >
                    <option value="Público">Público</option>
                    <option value="Privado">Privado</option>
                  </select>
                </div>

                {/* Institucion */}
                <div>
                  <label className={`block text-[11px] font-medium mb-1 ${editFieldErrors.institucionId ? "text-rose-600 font-semibold" : "text-slate-500"}`}>Institución *</label>
                  <SearchableSelect
                    id="edit-institucion"
                    value={tempInstitucionId}
                    onChange={(val) => {
                      setTempInstitucionId(val);
                      if (val) clearEditFieldError("institucionId");
                    }}
                    options={sortLookupList(lookups.instituciones || [])}
                    placeholder="-- Sin asociar --"
                    required
                    hasError={Boolean(editFieldErrors.institucionId)}
                  />
                </div>

                {/* Dispensacion */}
                <div>
                  <label className={`block text-[11px] font-medium mb-1 ${editFieldErrors.dispensacionId ? "text-rose-600 font-semibold" : "text-slate-500"}`}>Dispensación *</label>
                  <SearchableSelect
                    id="edit-dispensacion"
                    value={tempDispensacionId}
                    onChange={(val) => {
                      setTempDispensacionId(val);
                      if (val) clearEditFieldError("dispensacionId");
                    }}
                    options={sortLookupList(lookups.dispensaciones || [])}
                    placeholder="-- Sin asociar --"
                    required
                    hasError={Boolean(editFieldErrors.dispensacionId)}
                  />
                </div>

                {/* Distribuidor */}
                <div>
                  <label className={`block text-[11px] font-medium mb-1 ${editFieldErrors.distribuidorId ? "text-rose-600 font-semibold" : "text-slate-500"}`}>Distribuidor *</label>
                  <SearchableSelect
                    id="edit-distribuidor"
                    value={tempDistribuidorId}
                    onChange={(val) => {
                      setTempDistribuidorId(val);
                      if (val) clearEditFieldError("distribuidorId");
                    }}
                    options={sortLookupList(lookups.distribuidores || [])}
                    placeholder="-- Sin asociar --"
                    required
                    hasError={Boolean(editFieldErrors.distribuidorId)}
                  />
                </div>

                {/* Indicacion */}
                <div>
                  <label className={`block text-[11px] font-medium mb-1 ${editFieldErrors.indicacionId ? "text-rose-600 font-semibold" : "text-slate-500"}`}>Indicación *</label>
                  <SearchableSelect
                    id="edit-indicacion"
                    value={tempIndicacionId}
                    onChange={(val) => {
                      setTempIndicacionId(val);
                      if (val) clearEditFieldError("indicacionId");
                    }}
                    options={sortLookupList(lookups.indicaciones || [])}
                    placeholder="-- Sin asociar --"
                    required
                    hasError={Boolean(editFieldErrors.indicacionId)}
                  />
                </div>

                {/* Dosis */}
                <div>
                  <label className={`block text-[11px] font-medium mb-1 ${editFieldErrors.dosisId ? "text-rose-600 font-semibold" : "text-slate-500"}`}>Dosis *</label>
                  <SearchableSelect
                    id="edit-dosis"
                    value={tempDosisId}
                    onChange={(val) => {
                      setTempDosisId(val);
                      if (val) clearEditFieldError("dosisId");
                    }}
                    options={sortLookupList(lookups.dosis || [])}
                    placeholder="-- Sin asociar --"
                    required
                    hasError={Boolean(editFieldErrors.dosisId)}
                  />
                </div>

                {/* Línea de Tratamiento */}
                <div>
                  <label className={`block text-[11px] font-medium mb-1 ${editFieldErrors.lineaTratamiento ? "text-rose-600 font-semibold" : "text-slate-500"}`}>Línea de Tratamiento *</label>
                  <select
                    id="edit-linea-tratamiento"
                    required
                    value={tempLineaTratamiento}
                    onChange={(e) => {
                      setTempLineaTratamiento(e.target.value);
                      clearEditFieldError("lineaTratamiento");
                    }}
                    aria-invalid={Boolean(editFieldErrors.lineaTratamiento)}
                    className={`w-full rounded-lg px-3 py-1.5 text-xs focus:ring-1 cursor-pointer font-medium border ${
                      editFieldErrors.lineaTratamiento
                        ? "text-rose-900 bg-rose-50/50 border-rose-500 focus:ring-rose-500"
                        : "text-slate-800 bg-white border-slate-200 focus:ring-emerald-500"
                    }`}
                  >
                    <option value="1era Línea">1era Línea (1L)</option>
                    <option value="2da Línea">2da Línea (2L)</option>
                    <option value="3era Línea">3era Línea (3L)</option>
                    <option value="Mantenimiento">Mantenimiento</option>
                    <option value="Adyuvancia / Neoadyuvancia">Adyuvancia / Neoadyuvancia</option>
                  </select>
                </div>

                {/* Estado del Registro */}
                <div>
                  <label className={`block text-[11px] font-medium mb-1 ${editFieldErrors.estado ? "text-rose-600 font-semibold" : "text-slate-500"}`}>Estado del Registro *</label>
                  <select
                    id="edit-estado"
                    required
                    value={tempEstado}
                    onChange={(e) => handleEditEstadoChange(e.target.value as PacienteEstado)}
                    aria-invalid={Boolean(editFieldErrors.estado)}
                    className={`w-full rounded-lg px-3 py-1.5 text-xs focus:ring-1 cursor-pointer font-semibold border ${
                      editFieldErrors.estado
                        ? "text-rose-900 bg-rose-50/50 border-rose-500 focus:ring-rose-500"
                        : "text-slate-800 bg-white border-slate-200 focus:ring-emerald-500"
                    }`}
                  >
                    <option value="Activo">Activo</option>
                    <option value="Generado">Generado</option>
                    <option value="De baja">De baja</option>
                  </select>
                </div>

                {/* Fecha de Activo */}
                <div>
                  <label className={`block text-[11px] font-medium mb-1 ${editFieldErrors.fechaIngreso ? "text-rose-600 font-semibold" : "text-slate-500"}`}>
                    Fecha de Activo {tempEstado === "Activo" ? "*" : "(Opcional)"}
                  </label>
                  <input
                    ref={editFechaIngresoRef}
                    id="edit-fecha-ingreso"
                    type="date"
                    required={tempEstado === "Activo"}
                    value={tempFechaIngreso}
                    onChange={(e) => {
                      setTempFechaIngreso(e.target.value);
                      clearEditFieldError("fechaIngreso");
                    }}
                    aria-invalid={Boolean(editFieldErrors.fechaIngreso)}
                    className={`w-full rounded-lg px-3 py-1.5 text-xs focus:ring-1 cursor-pointer border ${
                      editFieldErrors.fechaIngreso
                        ? "text-rose-900 bg-rose-50/50 border-rose-500 focus:ring-rose-500"
                        : "text-slate-800 bg-white border-slate-200 focus:ring-emerald-500"
                    }`}
                  />
                </div>

                {/* Fecha de Generado */}
                <div>
                  <label className={`block text-[11px] font-medium mb-1 ${editFieldErrors.fechaGenerado ? "text-rose-600 font-semibold" : "text-slate-500"}`}>
                    Fecha de Generado {tempEstado === "Generado" ? "*" : "(Opcional)"}
                  </label>
                  <input
                    ref={editFechaGeneradoRef}
                    id="edit-fecha-generado"
                    type="date"
                    required={tempEstado === "Generado"}
                    value={tempFechaGenerado}
                    onChange={(e) => {
                      setTempFechaGenerado(e.target.value);
                      clearEditFieldError("fechaGenerado");
                    }}
                    aria-invalid={Boolean(editFieldErrors.fechaGenerado)}
                    className={`w-full rounded-lg px-3 py-1.5 text-xs focus:ring-1 cursor-pointer border ${
                      editFieldErrors.fechaGenerado
                        ? "text-rose-900 bg-rose-50/50 border-rose-500 focus:ring-rose-500"
                        : "text-slate-800 bg-white border-slate-200 focus:ring-emerald-500"
                    }`}
                  />
                </div>

                {/* Fecha de Baja */}
                <div>
                  <label className={`block text-[11px] font-medium mb-1 ${editFieldErrors.fechaBaja ? "text-rose-600 font-semibold" : "text-slate-500"}`}>
                    Fecha de Baja {tempEstado === "De baja" ? "*" : "(Opcional)"}
                  </label>
                  <input
                    ref={editFechaBajaRef}
                    id="edit-fecha-baja"
                    type="date"
                    required={tempEstado === "De baja"}
                    value={tempFechaBaja}
                    onChange={(e) => {
                      setTempFechaBaja(e.target.value);
                      clearEditFieldError("fechaBaja");
                    }}
                    aria-invalid={Boolean(editFieldErrors.fechaBaja)}
                    className={`w-full rounded-lg px-3 py-1.5 text-xs focus:ring-1 cursor-pointer border ${
                      editFieldErrors.fechaBaja
                        ? "text-rose-900 bg-rose-50/50 border-rose-500 focus:ring-rose-500"
                        : "text-slate-800 bg-white border-slate-200 focus:ring-emerald-500"
                    }`}
                  />
                </div>

              </div>

              {/* Actions footer */}
              <div className="flex justify-end gap-2 border-t border-slate-100 pt-4 mt-3">
                <button
                  type="button"
                  onClick={() => setEditingPaciente(null)}
                  className="px-4 py-2 border border-slate-250 hover:bg-slate-50 text-slate-700 text-xs font-semibold rounded-lg cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={isUpdating}
                  className="px-5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold rounded-lg disabled:bg-slate-300 flex items-center gap-1 cursor-pointer"
                >
                  {isUpdating ? "Sincronizando..." : "Guardar Cambios"}
                </button>
              </div>

            </form>
          </div>
        </div>
      )}

    </div>
  );
}
