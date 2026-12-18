import { supabase } from "./supabase";
import { toPayloadRow, type ColumnMapping, type ImportRow } from "../utils/importUtils";

const RAW_API: string = import.meta.env.VITE_API_URL ?? "http://localhost:8000";
// accept both "https://host" and "https://host/api/v1"
const API = RAW_API.replace(/\/+$/, "").replace(/\/api\/v1$/, "") + "/api/v1";

export interface ImportErrorRow {
  row: number | null;
  reason: string;
}

export interface ImportSummary {
  importId: string | null;
  status: string; // completed | partial | failed
  totalRows: number;
  importedRows: number;
  duplicateRows: number;
  invalidRows: number;
  failedRows: number;
  errors: ImportErrorRow[];
  stoppedEarly: string; // message when the import stopped before the end ("" = ran fully)
}

export interface ImportHistoryRow {
  id: string;
  file_name: string;
  total_rows: number;
  imported_rows: number;
  duplicate_rows: number;
  invalid_rows: number;
  status: string;
  created_at: string;
}

export interface ImportProgress {
  sent: number;
  total: number;
  imported: number;
  failed: number;
}

async function call<T>(path: string, body: unknown): Promise<T> {
  if (!supabase) throw new Error("Supabase is not configured.");

  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  if (!token) throw new Error("Your session expired. Please log in again.");

  let res: Response;
  try {
    res = await fetch(`${API}${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify(body),
    });
  } catch {
    throw new Error("Cannot reach the server. Check your internet connection and try again.");
  }

  if (!res.ok) {
    let detail = "";
    try {
      const json = await res.json();
      detail = typeof json?.detail === "string" ? json.detail : "";
    } catch {
      /* ignore */
    }
    if (res.status === 401) throw new Error("Your session expired. Please log in again.");
    throw new Error(detail || `The server could not process this request (error ${res.status}).`);
  }
  return (await res.json()) as T;
}

export interface RunImportOptions {
  fileName: string;
  fileSize: number;
  totalRows: number; // every non-empty data row in the file
  mapping: ColumnMapping[];
  rows: ImportRow[]; // the rows the executive confirmed for import
  skippedDuplicates: number; // duplicates NOT imported
  invalidRows: number;
  onProgress?: (p: ImportProgress) => void;
}

/**
 * Sends the confirmed rows in batches of 500.
 * - one bad row never stops the import (it is reported at the end)
 * - if the connection/session fails, the import STOPS (rows already saved stay saved).
 *   Re-running the same file is safe: saved leads are detected as duplicates and skipped.
 */
export async function runImport(opts: RunImportOptions): Promise<ImportSummary> {
  const mappingForHistory: Record<string, string> = {};
  for (const m of opts.mapping) mappingForHistory[m.header] = m.target;

  const started = await call<{ import_id: string; batch_size: number }>("/imports/start", {
    file_name: opts.fileName,
    file_size: opts.fileSize,
    total_rows: opts.totalRows,
    column_mapping: mappingForHistory,
  });

  const batchSize = started.batch_size || 500;
  const errors: ImportErrorRow[] = [];
  let imported = 0;
  let sent = 0;
  let stoppedEarly = "";

  for (let i = 0; i < opts.rows.length; i += batchSize) {
    const slice = opts.rows.slice(i, i + batchSize);
    try {
      const result = await call<{ inserted: number; failed: ImportErrorRow[] }>(
        `/imports/${started.import_id}/rows`,
        { rows: slice.map(toPayloadRow) }
      );
      imported += result.inserted;
      errors.push(...result.failed);
    } catch (e: any) {
      stoppedEarly = e?.message || "The import was interrupted.";
      break;
    }
    sent += slice.length;
    opts.onProgress?.({ sent, total: opts.rows.length, imported, failed: errors.length });
  }

  try {
    const done = await call<{
      status: string;
      total_rows: number;
      imported_rows: number;
      duplicate_rows: number;
      invalid_rows: number;
      failed_rows: number;
      errors: ImportErrorRow[];
    }>(`/imports/${started.import_id}/finish`, {
      duplicate_rows: opts.skippedDuplicates,
      invalid_rows: opts.invalidRows,
    });

    return {
      importId: started.import_id,
      status: done.status,
      totalRows: done.total_rows,
      importedRows: done.imported_rows,
      duplicateRows: done.duplicate_rows,
      invalidRows: done.invalid_rows,
      failedRows: done.failed_rows,
      errors: done.errors,
      stoppedEarly,
    };
  } catch (e: any) {
    // could not close the record - still tell the executive what happened
    return {
      importId: started.import_id,
      status: stoppedEarly ? "partial" : "completed",
      totalRows: opts.totalRows,
      importedRows: imported,
      duplicateRows: opts.skippedDuplicates,
      invalidRows: opts.invalidRows,
      failedRows: errors.length,
      errors,
      stoppedEarly: stoppedEarly || e?.message || "",
    };
  }
}

/** Import history of the logged-in executive (RLS returns only their own). */
export async function getImportHistory(): Promise<ImportHistoryRow[]> {
  if (!supabase) return [];
  const { data, error } = await supabase
    .from("lead_imports")
    .select("id,file_name,total_rows,imported_rows,duplicate_rows,invalid_rows,status,created_at")
    .order("created_at", { ascending: false })
    .limit(50);
  if (error) throw new Error(error.message);
  return (data ?? []) as ImportHistoryRow[];
}