import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Info,
  Loader2,
  Upload,
} from "lucide-react";

import { useClients } from "../hooks/useClients";
import { isSupabaseConfigured } from "../services/supabase";
import {
  getImportHistory,
  runImport,
  type ImportHistoryRow,
  type ImportProgress,
  type ImportSummary,
} from "../services/importService";
import {
  MAX_DATA_ROWS,
  TARGETS,
  buildMapping,
  processRows,
  readWorkbookFile,
  type ColumnMapping,
  type ExistingLead,
  type MapTarget,
  type ParsedWorkbook,
} from "../utils/importUtils";

const STEPS = ["Upload", "Preview", "Column Mapping", "Validation", "Confirm", "Summary"];
const PAGE = 50;

const show = (v: unknown, max = 40) => {
  let t =
    v instanceof Date
      ? v.toLocaleDateString()
      : v === null || v === undefined
      ? ""
      : String(v);
  t = t.replace(/\s+/g, " ").trim();
  return t.length > max ? `${t.slice(0, max - 1)}…` : t;
};

const isBlank = (v: unknown) =>
  v === null || v === undefined || (typeof v === "string" && v.trim() === "");

export default function ImportLeadsPage() {
  const { clients, loading: loadingLeads, refresh } = useClients();

  const [step, setStep] = useState(1);
  const [parsed, setParsed] = useState<ParsedWorkbook | null>(null);
  const [sheetIdx, setSheetIdx] = useState(0);
  const [headerRow, setHeaderRow] = useState(0);
  const [mapping, setMapping] = useState<ColumnMapping[]>([]);
  const [includeDuplicates, setIncludeDuplicates] = useState(false);
  const [tab, setTab] = useState<"valid" | "duplicate" | "invalid">("valid");
  const [visible, setVisible] = useState(PAGE);

  const [reading, setReading] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState("");

  const [running, setRunning] = useState(false);
  const [progress, setProgress] = useState<ImportProgress | null>(null);
  const [summary, setSummary] = useState<ImportSummary | null>(null);
  const [history, setHistory] = useState<ImportHistoryRow[]>([]);

  const inputRef = useRef<HTMLInputElement>(null);
  const sheet = parsed?.sheets[sheetIdx] ?? null;

  async function loadHistory() {
    try {
      setHistory(await getImportHistory());
    } catch {
      /* history is optional */
    }
  }

  useEffect(() => {
    void loadHistory();
  }, []);

  // existing leads (not in trash) are used to find duplicates
  const existing = useMemo<ExistingLead[]>(
    () =>
      clients
        .filter((c) => !c.deleted)
        .map((c) => ({
          businessName: c.businessName,
          email: c.email,
          phone: c.phone,
          city: c.city,
        })),
    [clients]
  );

  const dataRowCount = useMemo(() => {
    if (!sheet) return 0;
    let n = 0;
    for (let i = headerRow + 1; i < sheet.rows.length; i++) {
      if ((sheet.rows[i] ?? []).some((c) => !isBlank(c))) n++;
    }
    return n;
  }, [sheet, headerRow]);

  const processed = useMemo(
    () => (step >= 4 && sheet ? processRows(sheet, mapping, existing, headerRow) : null),
    [step, sheet, mapping, existing, headerRow]
  );

  const rowsToImport = useMemo(
    () =>
      processed
        ? processed.rows.filter(
            (r) => r.status === "valid" || (includeDuplicates && r.status === "duplicate")
          )
        : [],
    [processed, includeDuplicates]
  );

  /* ------------------------------ actions ------------------------------ */

  function reset() {
    setStep(1);
    setParsed(null);
    setMapping([]);
    setSummary(null);
    setProgress(null);
    setIncludeDuplicates(false);
    setTab("valid");
    setVisible(PAGE);
    setError("");
    void refresh(); // reload leads so the next file is checked against the new ones
  }

  async function handleFile(file: File | undefined | null) {
    if (!file) return;
    setError("");
    setReading(true);
    try {
      const result = await readWorkbookFile(file);
      const best = result.sheets[result.bestSheet];
      setParsed(result);
      setSheetIdx(result.bestSheet);
      setHeaderRow(best.headerRow);
      setMapping(buildMapping(best, best.headerRow));
      setStep(2);
    } catch (e: any) {
      setError(e?.message || "Could not read this file.");
    } finally {
      setReading(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  function chooseSheet(index: number) {
    if (!parsed) return;
    const s = parsed.sheets[index];
    setSheetIdx(index);
    setHeaderRow(s.headerRow);
    setMapping(buildMapping(s, s.headerRow));
  }

  function changeHeaderRow(sheetRowNumber: number) {
    if (!sheet || Number.isNaN(sheetRowNumber)) return;
    const idx = Math.min(Math.max(sheetRowNumber - sheet.startRow - 1, 0), sheet.rows.length - 2);
    setHeaderRow(idx);
    setMapping(buildMapping(sheet, idx));
  }

  function setTarget(index: number, target: MapTarget) {
    setMapping((prev) =>
      prev.map((m) => (m.index === index ? { ...m, target, auto: false } : m))
    );
  }

  function downloadTemplate() {
    const csv = TARGETS.map((t) => t.label).join(",") + "\n";
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = "leads-import-template.csv";
    a.click();
    URL.revokeObjectURL(url);
  }

  async function startImport() {
    if (!parsed || !processed) return;
    setError("");
    setRunning(true);
    setProgress({ sent: 0, total: rowsToImport.length, imported: 0, failed: 0 });
    try {
      const result = await runImport({
        fileName: parsed.fileName,
        fileSize: parsed.fileSize,
        totalRows: processed.totals.rows,
        mapping,
        rows: rowsToImport,
        skippedDuplicates: includeDuplicates ? 0 : processed.totals.duplicate,
        invalidRows: processed.totals.invalid,
        onProgress: setProgress,
      });
      setSummary(result);
      setStep(6);
      void loadHistory();
    } catch (e: any) {
      setError(e?.message || "The import could not be started. Nothing was saved.");
    } finally {
      setRunning(false);
    }
  }

  /* ------------------------------ guards ------------------------------- */

  if (!isSupabaseConfigured) {
    return (
      <div className="space-y-6">
        <h1 className="page-title">Import Leads</h1>
        <div className="card p-6 text-sm text-neutral-600">
          Importing needs the online version of ClientDesk (connected to Supabase).
        </div>
      </div>
    );
  }

  const usage = new Map<MapTarget, number>();
  mapping.forEach((m) => usage.set(m.target, (usage.get(m.target) ?? 0) + 1));
  const autoMatched = mapping.filter((m) => m.target !== "extra" && m.target !== "ignore").length;

  const tooMany = dataRowCount > MAX_DATA_ROWS;

  /* ------------------------------- render ------------------------------ */

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="page-title">Import Leads</h1>
          <p className="page-subtitle">
            Upload an Excel or CSV sheet and add all your leads in one go.
          </p>
        </div>
        {step > 1 && step < 6 && !running && (
          <button className="btn-secondary" onClick={reset}>
            Start over
          </button>
        )}
      </div>

      {/* stepper */}
      <div>
        <ol className="hidden items-center gap-2 text-xs sm:flex">
          {STEPS.map((label, i) => {
            const n = i + 1;
            const done = n < step;
            const active = n === step;
            return (
              <li key={label} className="flex items-center gap-2">
                <span
                  className={`flex h-6 w-6 items-center justify-center rounded-full border text-[11px] font-medium ${
                    active
                      ? "border-black bg-black text-white"
                      : done
                      ? "border-black bg-white text-black"
                      : "border-neutral-300 text-neutral-400"
                  }`}
                >
                  {done ? "✓" : n}
                </span>
                <span className={active ? "font-medium text-black" : "text-neutral-500"}>{label}</span>
                {n < STEPS.length && <span className="mx-1 h-px w-6 bg-neutral-200" />}
              </li>
            );
          })}
        </ol>
        <p className="text-sm text-neutral-500 sm:hidden">
          Step {step} of {STEPS.length} · <span className="font-medium text-black">{STEPS[step - 1]}</span>
        </p>
      </div>

      {error && (
        <div role="alert" className="flex gap-2 rounded-lg border border-neutral-300 bg-neutral-50 p-3 text-sm">
          <AlertTriangle size={16} className="mt-0.5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* ---------------------------- 1. Upload ---------------------------- */}
      {step === 1 && (
        <>
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragging(false);
              void handleFile(e.dataTransfer.files?.[0]);
            }}
            className={`card flex flex-col items-center gap-3 border-dashed p-8 text-center sm:p-12 ${
              dragging ? "border-black bg-neutral-50" : ""
            }`}
          >
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-neutral-100">
              {reading ? <Loader2 className="animate-spin" size={22} /> : <FileSpreadsheet size={22} />}
            </div>
            <div>
              <p className="font-medium">{reading ? "Reading your file…" : "Drop your Excel or CSV file here"}</p>
              <p className="mt-1 text-sm text-neutral-500">
                .xlsx, .xls or .csv · up to 15 MB · up to {MAX_DATA_ROWS.toLocaleString()} leads
              </p>
            </div>
            <input
              ref={inputRef}
              type="file"
              accept=".xlsx,.xls,.xlsm,.csv"
              className="hidden"
              onChange={(e) => void handleFile(e.target.files?.[0])}
            />
            <button className="btn-primary" disabled={reading} onClick={() => inputRef.current?.click()}>
              <Upload size={17} />
              Choose file
            </button>
            <button className="text-sm text-neutral-500 underline underline-offset-4" onClick={downloadTemplate}>
              <Download size={14} className="mr-1 inline" />
              Download a blank template
            </button>
          </div>

          <div className="card flex gap-3 p-4 text-sm text-neutral-600">
            <Info size={16} className="mt-0.5 shrink-0" />
            <p>
              No column is compulsory. Whatever matches our lead fields is saved there, and every other
              column is kept as extra details on the lead, so nothing from your sheet is lost.
            </p>
          </div>

          {history.length > 0 && (
            <section>
              <h2 className="mb-3 text-lg font-semibold">Previous imports</h2>
              <div className="card overflow-x-auto">
                <table className="w-full min-w-[640px] text-left text-sm">
                  <thead className="border-b border-neutral-200 text-xs text-neutral-500">
                    <tr>
                      <th className="p-3 font-medium">File</th>
                      <th className="p-3 font-medium">Date</th>
                      <th className="p-3 font-medium">Imported</th>
                      <th className="p-3 font-medium">Duplicates</th>
                      <th className="p-3 font-medium">Failed</th>
                      <th className="p-3 font-medium">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {history.map((h) => (
                      <tr key={h.id} className="border-b border-neutral-100 last:border-0">
                        <td className="max-w-[240px] truncate p-3 font-medium">{h.file_name}</td>
                        <td className="p-3 text-xs text-neutral-500">
                          {new Date(h.created_at).toLocaleString(undefined, {
                            dateStyle: "medium",
                            timeStyle: "short",
                          })}
                        </td>
                        <td className="p-3">{h.imported_rows}</td>
                        <td className="p-3">{h.duplicate_rows}</td>
                        <td className="p-3">{h.invalid_rows}</td>
                        <td className="p-3 capitalize">{h.status}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}
        </>
      )}

      {/* ---------------------------- 2. Preview --------------------------- */}
      {step === 2 && parsed && sheet && (
        <>
          <div className="card space-y-4 p-4 sm:p-5">
            <div className="flex flex-wrap items-center gap-x-6 gap-y-3 text-sm">
              <div>
                <p className="text-xs text-neutral-500">File</p>
                <p className="font-medium">{parsed.fileName}</p>
              </div>

              {parsed.sheets.length > 1 && (
                <div>
                  <label className="text-xs text-neutral-500">Sheet with your leads</label>
                  <select
                    className="input mt-1"
                    value={sheetIdx}
                    onChange={(e) => chooseSheet(Number(e.target.value))}
                  >
                    {parsed.sheets.map((s, i) => (
                      <option key={s.name} value={i}>
                        {s.name} ({s.dataRows} rows)
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div>
                <label className="text-xs text-neutral-500">Column names are on row</label>
                <input
                  type="number"
                  min={sheet.startRow + 1}
                  className="input mt-1 w-24"
                  value={sheet.startRow + headerRow + 1}
                  onChange={(e) => changeHeaderRow(Number(e.target.value))}
                />
              </div>

              <div>
                <p className="text-xs text-neutral-500">Leads found</p>
                <p className="font-medium">{dataRowCount.toLocaleString()}</p>
              </div>
            </div>

            {tooMany && (
              <p className="text-sm font-medium">
                This sheet has more than {MAX_DATA_ROWS.toLocaleString()} rows. Please split it into smaller files.
              </p>
            )}
          </div>

          <div className="card overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-neutral-200 bg-neutral-50">
                <tr>
                  {(sheet.rows[headerRow] ?? []).map((h, i) => (
                    <th key={i} className="whitespace-nowrap p-2.5 font-medium">
                      {show(h, 28) || `Column ${i + 1}`}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {sheet.rows
                  .slice(headerRow + 1)
                  .filter((r) => (r ?? []).some((c) => !isBlank(c)))
                  .slice(0, 8)
                  .map((r, ri) => (
                    <tr key={ri} className="border-b border-neutral-100 last:border-0">
                      {(sheet.rows[headerRow] ?? []).map((_, ci) => (
                        <td key={ci} className="whitespace-nowrap p-2.5 text-neutral-600">
                          {show((r ?? [])[ci], 32)}
                        </td>
                      ))}
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
          <p className="text-xs text-neutral-500">Showing the first 8 rows. If the column names look wrong, change the row number above.</p>
        </>
      )}

      {/* ------------------------- 3. Column mapping ----------------------- */}
      {step === 3 && sheet && (
        <>
          <div className="card flex gap-3 p-4 text-sm text-neutral-600">
            <Info size={16} className="mt-0.5 shrink-0" />
            <p>
              {autoMatched} of {mapping.length} columns were matched automatically. Change any of them if
              needed. Columns set to <b>Extra details</b> are saved with the lead, and nothing is compulsory.
            </p>
          </div>

          <div className="card divide-y divide-neutral-100">
            {mapping.map((m) => {
              const sample = sheet.rows
                .slice(headerRow + 1, headerRow + 40)
                .map((r) => (r ?? [])[m.index])
                .find((v) => !isBlank(v));
              const duplicateUse =
                m.target !== "extra" && m.target !== "ignore" && (usage.get(m.target) ?? 0) > 1;
              return (
                <div key={m.index} className="grid gap-2 p-3 sm:grid-cols-[1fr_1fr_1fr] sm:items-center">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">{m.header}</p>
                    <p className="text-xs text-neutral-500">{m.auto ? "Matched automatically" : "Changed by you"}</p>
                  </div>
                  <p className="truncate text-xs text-neutral-500">
                    {sample !== undefined ? `e.g. ${show(sample, 36)}` : "No data"}
                  </p>
                  <div>
                    <select
                      className="input"
                      value={m.target}
                      onChange={(e) => setTarget(m.index, e.target.value as MapTarget)}
                    >
                      <optgroup label="Lead fields">
                        {TARGETS.map((t) => (
                          <option key={t.key} value={t.key}>
                            {t.label}
                          </option>
                        ))}
                      </optgroup>
                      <optgroup label="Other">
                        <option value="extra">Extra details (keep as extra info)</option>
                        <option value="ignore">Don't import this column</option>
                      </optgroup>
                    </select>
                    {duplicateUse && (
                      <p className="mt-1 text-xs text-neutral-500">
                        Used twice: only the first column fills this field, the other is kept as extra details.
                      </p>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}

      {/* -------------------------- 4. Validation -------------------------- */}
      {step === 4 && processed && (
        <>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            {[
              { label: "Ready to import", value: processed.totals.valid },
              { label: "Duplicates", value: processed.totals.duplicate },
              { label: "No usable data", value: processed.totals.invalid },
              { label: "With small notes", value: processed.totals.warnings },
            ].map((s) => (
              <div key={s.label} className="card p-4">
                <p className="text-2xl font-semibold">{s.value}</p>
                <p className="text-xs text-neutral-500">{s.label}</p>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap gap-2">
            {(
              [
                ["valid", "Ready"],
                ["duplicate", "Duplicates"],
                ["invalid", "No usable data"],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                className={tab === key ? "btn-primary" : "btn-secondary"}
                onClick={() => {
                  setTab(key);
                  setVisible(PAGE);
                }}
              >
                {label} ({processed.totals[key]})
              </button>
            ))}
          </div>

          {tab === "duplicate" && processed.totals.duplicate > 0 && (
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={includeDuplicates}
                onChange={(e) => setIncludeDuplicates(e.target.checked)}
              />
              Import duplicates too (not recommended)
            </label>
          )}

          <div className="card overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead className="border-b border-neutral-200 text-xs text-neutral-500">
                <tr>
                  <th className="p-3 font-medium">Row</th>
                  <th className="p-3 font-medium">Lead</th>
                  <th className="p-3 font-medium">Phone</th>
                  <th className="p-3 font-medium">Email</th>
                  <th className="p-3 font-medium">{tab === "valid" ? "Notes" : "Reason"}</th>
                </tr>
              </thead>
              <tbody>
                {processed.rows
                  .filter((r) => r.status === tab)
                  .slice(0, visible)
                  .map((r) => (
                    <tr key={r.rowNumber} className="border-b border-neutral-100 last:border-0">
                      <td className="p-3 text-xs text-neutral-500">{r.rowNumber}</td>
                      <td className="max-w-[220px] truncate p-3 font-medium">{r.label}</td>
                      <td className="p-3">{r.lead.phone || "-"}</td>
                      <td className="max-w-[200px] truncate p-3">{r.lead.email || "-"}</td>
                      <td className="p-3 text-xs text-neutral-500">
                        {(tab === "valid" ? r.warnings : [...r.reasons, ...r.warnings]).join(" · ") || "-"}
                      </td>
                    </tr>
                  ))}
                {processed.totals[tab] === 0 && (
                  <tr>
                    <td colSpan={5} className="p-6 text-center text-neutral-500">
                      Nothing here.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          {processed.totals[tab] > visible && (
            <button className="btn-secondary" onClick={() => setVisible(visible + PAGE)}>
              Show more
            </button>
          )}
        </>
      )}

      {/* ---------------------------- 5. Confirm --------------------------- */}
      {step === 5 && processed && parsed && (
        <div className="card space-y-5 p-5 sm:p-6">
          <div>
            <h2 className="text-lg font-semibold">Ready to import</h2>
            <p className="text-sm text-neutral-500">
              {parsed.fileName}
              {sheet ? ` · sheet "${sheet.name}"` : ""}
            </p>
          </div>

          <ul className="space-y-2 text-sm">
            <li className="flex justify-between">
              <span>Leads that will be added</span>
              <b>{rowsToImport.length}</b>
            </li>
            <li className="flex justify-between text-neutral-500">
              <span>Duplicates skipped</span>
              <span>{includeDuplicates ? 0 : processed.totals.duplicate}</span>
            </li>
            <li className="flex justify-between text-neutral-500">
              <span>Rows without usable data skipped</span>
              <span>{processed.totals.invalid}</span>
            </li>
          </ul>

          <p className="text-xs text-neutral-500">
            All imported leads are added to your account only. Existing leads are never changed or deleted.
          </p>

          {running && progress && (
            <div>
              <div className="h-2 overflow-hidden rounded-full bg-neutral-100">
                <div
                  className="h-full bg-black transition-all"
                  style={{ width: `${progress.total ? (progress.sent / progress.total) * 100 : 0}%` }}
                />
              </div>
              <p className="mt-2 text-xs text-neutral-500">
                Importing… {progress.sent} of {progress.total} · please keep this page open
              </p>
            </div>
          )}

          <button
            className="btn-primary w-full sm:w-auto"
            disabled={running || rowsToImport.length === 0}
            onClick={() => void startImport()}
          >
            {running ? <Loader2 size={17} className="animate-spin" /> : <Upload size={17} />}
            {running ? "Importing…" : `Import ${rowsToImport.length} leads`}
          </button>
        </div>
      )}

      {/* ---------------------------- 6. Summary --------------------------- */}
      {step === 6 && summary && (
        <div className="card space-y-5 p-5 sm:p-6">
          <div className="flex items-start gap-3">
            {summary.status === "failed" ? (
              <AlertTriangle size={22} />
            ) : (
              <CheckCircle2 size={22} />
            )}
            <div>
              <h2 className="text-lg font-semibold">
                {summary.status === "completed" && "Import complete"}
                {summary.status === "partial" && "Imported with some issues"}
                {summary.status === "failed" && "Nothing could be imported"}
              </h2>
              <p className="text-sm text-neutral-500">{parsed?.fileName}</p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            {[
              { label: "Imported", value: summary.importedRows },
              { label: "Duplicates skipped", value: summary.duplicateRows },
              { label: "No usable data", value: summary.invalidRows },
              { label: "Failed", value: summary.failedRows },
            ].map((s) => (
              <div key={s.label} className="rounded-lg border border-neutral-200 p-3">
                <p className="text-2xl font-semibold">{s.value}</p>
                <p className="text-xs text-neutral-500">{s.label}</p>
              </div>
            ))}
          </div>

          {summary.stoppedEarly && (
            <p className="text-sm">
              The import stopped early: {summary.stoppedEarly} Leads saved so far are safe. You can upload the
              same file again, already-saved leads will be skipped as duplicates.
            </p>
          )}

          {summary.errors.length > 0 && (
            <div>
              <p className="mb-2 text-sm font-medium">Rows that could not be saved</p>
              <ul className="max-h-48 space-y-1 overflow-y-auto text-xs text-neutral-600">
                {summary.errors.map((e, i) => (
                  <li key={i}>
                    Row {e.row ?? "?"}: {e.reason}
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="flex flex-col gap-2 sm:flex-row">
            <Link to="/clients" className="btn-primary">
              View my leads
            </Link>
            <button className="btn-secondary" onClick={reset}>
              Import another file
            </button>
          </div>
        </div>
      )}

      {/* ---------------------------- navigation --------------------------- */}
      {step >= 2 && step <= 4 && (
        <div className="flex items-center justify-between">
          <button className="btn-secondary" onClick={() => setStep(step - 1)}>
            <ArrowLeft size={16} />
            Back
          </button>

          <div className="flex items-center gap-3">
            {step === 3 && loadingLeads && (
              <span className="text-xs text-neutral-500">Loading your existing leads…</span>
            )}
            <button
              className="btn-primary"
              disabled={
                (step === 2 && (dataRowCount === 0 || tooMany)) ||
                (step === 3 && loadingLeads) ||
                (step === 4 && rowsToImport.length === 0)
              }
              onClick={() => setStep(step + 1)}
            >
              Next
              <ArrowRight size={16} />
            </button>
          </div>
        </div>
      )}
      {step === 5 && !running && (
        <div>
          <button className="btn-secondary" onClick={() => setStep(4)}>
            <ArrowLeft size={16} />
            Back
          </button>
        </div>
      )}
    </div>
  );
}