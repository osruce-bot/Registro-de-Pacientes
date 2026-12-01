import React, { useState, useEffect, useRef, useMemo } from "react";
import { ChevronDown, Check, Search } from "lucide-react";

export interface MultiSelectOption {
  value: string;
  label: string;
}

interface MultiSelectFilterProps {
  id: string;
  label: string;
  allLabel?: string;
  options: MultiSelectOption[];
  selected: string[];
  onChange: (nextSelected: string[]) => void;
}

export default function MultiSelectFilter({
  id,
  label,
  allLabel = "Todos",
  options,
  selected,
  onChange,
}: MultiSelectFilterProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [optionQuery, setOptionQuery] = useState("");
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }
    function handleEscape(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setIsOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleEscape);
    };
  }, []);

  useEffect(() => {
    if (!isOpen) {
      setOptionQuery("");
    }
  }, [isOpen]);

  const filteredOptions = useMemo(() => {
    const q = optionQuery.trim().toLowerCase();
    if (!q) return options;
    return options.filter((opt) => opt.label.toLowerCase().includes(q));
  }, [options, optionQuery]);

  const toggleOption = (val: string) => {
    if (selected.includes(val)) {
      onChange(selected.filter((item) => item !== val));
    } else {
      onChange([...selected, val]);
    }
  };

  const handleSelectAll = () => {
    const allValues = options.map((opt) => opt.value);
    const merged = Array.from(new Set([...selected, ...allValues]));
    onChange(merged);
  };

  const handleClearSelection = () => {
    onChange([]);
  };

  const selectedCount = selected.length;
  const singleSelectedLabel =
    selectedCount === 1
      ? options.find((o) => o.value === selected[0])?.label || selected[0]
      : "";

  const allOptionsSelected =
    options.length > 0 && options.every((opt) => selected.includes(opt.value));

  return (
    <div className="relative w-full" ref={containerRef} id={id}>
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        aria-label={`Filtrar por ${label}`}
        className={`w-full h-8 px-2.5 py-1 rounded-lg border text-[11px] font-medium flex items-center justify-between gap-1.5 transition-all cursor-pointer text-left ${
          selectedCount > 0
            ? "bg-emerald-50/70 border-emerald-300 text-emerald-900 hover:bg-emerald-50"
            : "bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100/70"
        } focus:outline-none focus:ring-1 focus:ring-emerald-500`}
      >
        <span className="truncate flex-1">
          {selectedCount === 0 ? (
            <>
              <span className="text-slate-500">{label}:</span>{" "}
              <span className="text-slate-700 font-semibold">{allLabel}</span>
            </>
          ) : selectedCount === 1 ? (
            <>
              <span className="text-emerald-700 font-semibold">{label}:</span>{" "}
              <span className="text-emerald-950 font-semibold">{singleSelectedLabel}</span>
            </>
          ) : (
            <>
              <span className="text-emerald-700 font-semibold">{label}:</span>{" "}
              <span className="text-emerald-950 font-semibold">{selectedCount} selec.</span>
            </>
          )}
        </span>

        <div className="flex items-center gap-1 shrink-0">
          {selectedCount > 0 && (
            <span className="bg-emerald-600 text-white text-[9px] font-bold px-1.5 py-0.2 rounded-full leading-tight">
              {selectedCount}
            </span>
          )}
          <ChevronDown
            className={`h-3.5 w-3.5 transition-transform ${
              selectedCount > 0 ? "text-emerald-700" : "text-slate-400"
            } ${isOpen ? "rotate-180" : ""}`}
          />
        </div>
      </button>

      {isOpen && (
        <div
          role="listbox"
          aria-multiselectable="true"
          className="absolute left-0 z-50 mt-1 w-full min-w-[230px] sm:min-w-[245px] bg-white border border-slate-200 rounded-xl shadow-lg overflow-hidden animate-fade-in"
        >
          {/* Header title & bulk actions */}
          <div className="px-2.5 py-2 bg-slate-50 border-b border-slate-100 space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 truncate">
                {label}
              </span>
              <span className="text-[10px] text-slate-400 font-medium whitespace-nowrap">
                {selectedCount > 0 ? `${selectedCount} selec.` : `${options.length} opc.`}
              </span>
            </div>

            <div className="flex items-center justify-between gap-1.5">
              <button
                type="button"
                onClick={handleSelectAll}
                disabled={options.length === 0 || allOptionsSelected}
                className="flex-1 px-2 py-1 text-[10px] font-semibold rounded-md bg-emerald-50 hover:bg-emerald-100 text-emerald-700 disabled:opacity-45 disabled:pointer-events-none transition-colors cursor-pointer text-center border border-emerald-200/60 whitespace-nowrap"
              >
                Seleccionar todo
              </button>
              <button
                type="button"
                onClick={handleClearSelection}
                disabled={selectedCount === 0}
                className="flex-1 px-2 py-1 text-[10px] font-semibold rounded-md bg-white hover:bg-rose-50 text-slate-600 hover:text-rose-700 disabled:opacity-45 disabled:pointer-events-none transition-colors cursor-pointer text-center border border-slate-200 whitespace-nowrap"
              >
                Limpiar selección
              </button>
            </div>

            {options.length > 8 && (
              <div className="relative pt-0.5">
                <Search className="absolute left-2 top-2.5 h-3 w-3 text-slate-400" />
                <input
                  type="text"
                  value={optionQuery}
                  onChange={(e) => setOptionQuery(e.target.value)}
                  placeholder={`Buscar ${label.toLowerCase()}...`}
                  className="w-full bg-white border border-slate-200 rounded-md pl-6.5 pr-2 py-1 text-[11px] text-slate-700 placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-emerald-500"
                />
              </div>
            )}
          </div>

          {/* Checkbox list */}
          <div className="max-h-56 overflow-y-auto py-1 divide-y divide-slate-50 custom-scrollbar">
            {filteredOptions.length === 0 ? (
              <div className="px-3 py-3 text-[11px] text-slate-400 text-center">
                No hay opciones disponibles
              </div>
            ) : (
              filteredOptions.map((opt) => {
                const isChecked = selected.includes(opt.value);
                return (
                  <label
                    key={opt.value}
                    className={`flex items-center gap-2 px-2.5 py-1.5 text-[11px] cursor-pointer transition-colors select-none ${
                      isChecked
                        ? "bg-emerald-50/60 text-emerald-900 font-semibold"
                        : "text-slate-700 hover:bg-slate-50"
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={isChecked}
                      onChange={() => toggleOption(opt.value)}
                      className="sr-only"
                    />
                    <span
                      className={`h-3.5 w-3.5 rounded flex items-center justify-center border shrink-0 transition-colors ${
                        isChecked
                          ? "bg-emerald-600 border-emerald-600 text-white"
                          : "bg-white border-slate-300"
                      }`}
                    >
                      {isChecked && <Check className="h-2.5 w-2.5 stroke-[3]" />}
                    </span>
                    <span className="truncate flex-1">{opt.label}</span>
                  </label>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}
