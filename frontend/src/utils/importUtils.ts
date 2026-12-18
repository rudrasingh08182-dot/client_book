import * as XLSX from "xlsx";

/* ================================================================== */
/*  Import engine: read Excel/CSV -> detect header -> map columns ->   */
/*  clean values -> find duplicates.  NOTHING here is mandatory:       */
/*  missing columns / empty cells / "Not Found" never block an import. */
/* ================================================================== */

export type TargetField =
  | "businessName"
  | "contactPerson"
  | "jobTitle"
  | "phone"
  | "email"
  | "website"
  | "industry"
  | "country"
  | "state"
  | "city"
  | "address"
  | "businessLinkedIn"
  | "personalLinkedIn"
  | "companySize"
  | "clientRequirement"
  | "source"
  | "project"
  | "status"
  | "followUpDate"
  | "dateCollected"
  | "notes";

/** extra = keep the column's data in the lead's "extra details"; ignore = skip it */
export type MapTarget = TargetField | "extra" | "ignore";

export const TARGETS: { key: TargetField; label: string; column: string }[] = [
  { key: "businessName", label: "Business Name", column: "business_name" },
  { key: "contactPerson", label: "Contact Person", column: "contact_person" },
  { key: "jobTitle", label: "Job Title", column: "job_title" },
  { key: "phone", label: "Phone Number", column: "phone" },
  { key: "email", label: "Email", column: "email" },
  { key: "website", label: "Website", column: "website" },
  { key: "industry", label: "Business Category", column: "industry" },
  { key: "country", label: "Country", column: "country" },
  { key: "state", label: "State", column: "state" },
  { key: "city", label: "City / Location", column: "city" },
  { key: "address", label: "Address", column: "address" },
  { key: "businessLinkedIn", label: "Company LinkedIn", column: "business_linkedin" },
  { key: "personalLinkedIn", label: "Personal LinkedIn", column: "personal_linkedin" },
  { key: "companySize", label: "Company Size", column: "company_size" },
  { key: "clientRequirement", label: "Client Requirement", column: "client_requirement" },
  { key: "source", label: "Lead Source", column: "source" },
  { key: "project", label: "Project", column: "project" },
  { key: "status", label: "Lead Status", column: "status" },
  { key: "followUpDate", label: "Follow-up Date", column: "follow_up_date" },
  { key: "dateCollected", label: "Date Collected", column: "date_collected" },
  { key: "notes", label: "Additional Notes", column: "notes" },
];

const COLUMN_OF = Object.fromEntries(TARGETS.map((t) => [t.key, t.column])) as Record<
  TargetField,
  string
>;

export const MAX_FILE_BYTES = 15 * 1024 * 1024;
export const MAX_DATA_ROWS = 20000;

/* ------------------------------------------------------------------ */
/*  Header recognition                                                 */
/* ------------------------------------------------------------------ */

interface Rule {
  target: TargetField;
  exact: string[];
  patterns?: RegExp[];
  weak?: RegExp[];
}

// columns that are scores / evidence / checks -> never auto-mapped to a lead field
const META =
  /\bscore\b|verified|verification|evidence|identified|recheck|\bgap\b|\bstatus\b|\(\s*\d+\s*-\s*\d+\s*\)|\bnewness\b/;

const ID_COLUMNS = [
  "id", "sr no", "s no", "sno", "sl no", "serial", "serial no", "serial number",
  "no", "index", "rank", "sr", "s n",
];

const RULES: Rule[] = [
  {
    target: "businessName",
    exact: [
      "business name", "company name", "company", "organisation", "organization",
      "firm name", "firm", "business", "client name", "client", "shop name",
      "store name", "agency name", "lead name", "name of business", "name of company",
      "name of the business", "account name", "account", "business title",
    ],
    patterns: [/\b(business|company|firm|organi[sz]ation|shop|store|agency|account)\s+name\b/],
  },
  {
    target: "contactPerson",
    exact: [
      "contact person", "contact name", "person", "name", "full name", "owner",
      "founder", "founder owner", "owner name", "founder name", "decision maker",
      "representative", "poc", "spoc", "point of contact", "lead person", "client person",
    ],
    patterns: [/\b(contact\s+person|contact\s+name|founder|owner|full\s+name|point\s+of\s+contact|representative)\b/],
  },
  {
    target: "jobTitle",
    exact: ["job title", "designation", "title", "position", "role", "job role", "job position"],
  },
  {
    target: "phone",
    exact: [
      "phone", "phone number", "phone no", "phone numbers", "mobile", "mobile number",
      "mobile no", "mob", "contact number", "contact no", "contact numbers", "whatsapp",
      "whatsapp number", "telephone", "tel", "cell", "cell phone", "public phone",
      "public business phone", "business phone", "number", "contact phone",
    ],
    patterns: [/\b(phone|mobile|whatsapp|telephone|cell)\b/, /\bcontact\s+(no|number)\b/],
  },
  {
    target: "email",
    exact: [
      "email", "e mail", "emails", "email id", "email address", "mail", "mail id",
      "business email", "public email", "official email", "contact email",
    ],
    patterns: [/\be\s?mail\b/],
  },
  {
    target: "website",
    exact: [
      "website", "web site", "site", "url", "web", "website url", "website link",
      "web link", "link", "official website", "homepage", "domain", "website contact",
      "website contact page", "official website contact page",
    ],
    patterns: [/\b(website|web\s*site|homepage)\b/],
  },
  {
    target: "industry",
    exact: [
      "industry", "category", "business category", "business type", "type", "sector",
      "niche", "vertical", "segment", "business sector", "type of business",
      "industry type", "category type",
    ],
    patterns: [/\b(category|industry|sector|niche|vertical)\b/, /\bbusiness\s+type\b/],
  },
  { target: "country", exact: ["country", "nation", "country name"] },
  { target: "state", exact: ["state", "province", "region", "state province", "state name", "county"] },
  {
    target: "city",
    exact: ["city", "location", "town", "area", "district", "city name", "locality", "city location", "place", "base location"],
  },
  {
    target: "address",
    exact: ["address", "street address", "full address", "office address", "business address", "postal address"],
    patterns: [/\baddress\b/],
  },
  {
    target: "personalLinkedIn",
    exact: ["personal linkedin", "linkedin profile", "contact linkedin", "person linkedin", "linkedin personal", "founder linkedin", "owner linkedin"],
    patterns: [/linkedin.*(personal|profile|person|contact|founder|owner)|(personal|profile|person|contact|founder|owner).*linkedin/],
  },
  {
    target: "businessLinkedIn",
    exact: ["linkedin", "linkedin company", "company linkedin", "business linkedin", "linkedin url", "linkedin page", "linkedin company page", "company linkedin url"],
    weak: [/linkedin/],
  },
  {
    target: "companySize",
    exact: ["company size", "size", "employees", "no of employees", "number of employees", "team size", "headcount", "employee count", "staff"],
  },
  {
    target: "clientRequirement",
    exact: [
      "client requirement", "requirement", "requirements", "need", "needs", "client need",
      "client needs", "service required", "services required", "service needed",
      "services needed", "potential services", "offer", "suggested offer",
      "interested in", "service", "services", "enquiry", "inquiry", "requirement details",
    ],
    patterns: [
      /\b(requirements?|client\s+needs?)\b/,
      /\bservices?\s+(required|needed|interested)\b/,
      /\bpotential\s+(\w+\s+)?services?\b/,
      /\bsuggested\s+(\w+\s+)?offer\b/,
    ],
  },
  {
    target: "source",
    exact: ["source", "lead source", "source of lead", "lead from", "channel", "origin", "lead origin", "lead channel", "how found", "found from", "found on", "referral", "reference"],
  },
  { target: "project", exact: ["project", "project name", "campaign", "campaign name", "product"] },
  {
    target: "status",
    exact: ["status", "lead status", "client status", "stage", "lead stage", "pipeline stage", "current status", "interest level"],
  },
  {
    target: "followUpDate",
    exact: [
      "follow up date", "followup date", "follow up", "followup", "next follow up",
      "next follow up date", "next followup", "follow up on", "next call date",
      "callback date", "call back date", "next contact date", "fu date", "f u date",
    ],
    patterns: [/follow\s*up.*date|next\s+(follow\s*up|call|contact)/],
  },
  {
    target: "dateCollected",
    exact: ["date collected", "date", "lead date", "collected date", "date added", "added on", "created date", "created on", "collection date", "entry date", "date of entry", "research date"],
  },
  {
    target: "notes",
    exact: [
      "notes", "note", "remarks", "remark", "comments", "comment", "additional notes",
      "description", "details", "other details", "additional info", "additional information",
      "info", "feedback", "suggested pitch angle", "pitch angle", "pitch", "observations",
    ],
    patterns: [/\b(notes?|remarks?|comments?|pitch\s+angle)\b/],
  },
];

const cleanHeader = (h: unknown) =>
  String(h ?? "")
    .toLowerCase()
    .replace(/[^a-z0-9\s]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();

interface Hit {
  target: TargetField | "ignore";
  score: number;
}

export function scoreHeader(raw: unknown): Hit | null {
  const original = String(raw ?? "").toLowerCase();
  const c = cleanHeader(raw);
  if (!c) return null;

  if (ID_COLUMNS.includes(c)) return { target: "ignore", score: 100 };

  const isMeta = META.test(original);
  let best: Hit | null = null;
  const consider = (target: TargetField, score: number) => {
    if (!best || score > best.score) best = { target, score };
  };

  for (const rule of RULES) {
    if (rule.exact.includes(c)) consider(rule.target, 100);
    if (isMeta) continue; // evidence/score/verification columns: exact match only
    if (rule.patterns?.some((p) => p.test(c))) consider(rule.target, 60);
    if (rule.weak?.some((p) => p.test(c))) consider(rule.target, 50);
  }
  return best;
}

/* ------------------------------------------------------------------ */
/*  Reading the file                                                   */
/* ------------------------------------------------------------------ */

export interface ColumnMapping {
  index: number;
  header: string;
  target: MapTarget;
  auto: boolean;
}

export interface SheetInfo {
  name: string;
  rows: unknown[][]; // raw cell values, row 0 = first row of the sheet range
  startRow: number; // spreadsheet row number (0-based) of rows[0]
  headerRow: number; // index in rows[] of the detected header
  recognized: number; // how many headers were auto-recognised
  dataRows: number;
}

export interface ParsedWorkbook {
  fileName: string;
  fileSize: number;
  sheets: SheetInfo[];
  bestSheet: number;
}

const isBlank = (v: unknown) =>
  v === null || v === undefined || (typeof v === "string" && v.trim() === "");

export function detectHeaderRow(rows: unknown[][]): { index: number; recognized: number } {
  let best = -1;
  let bestRecognized = 0;
  let bestScore = 0;
  const limit = Math.min(rows.length, 30);

  for (let i = 0; i < limit; i++) {
    const cells = rows[i] ?? [];
    const texts = cells.filter((c) => typeof c === "string" && c.trim());
    if (texts.length < 2) continue; // title / note rows have a single cell

    const recognized = texts.filter((c) => {
      const hit = scoreHeader(c);
      return hit && hit.target !== "ignore";
    }).length;

    const score = recognized * 10 + Math.min(texts.length, 20) * 0.1;
    if (score > bestScore) {
      best = i;
      bestScore = score;
      bestRecognized = recognized;
    }
  }

  if (best >= 0) return { index: best, recognized: bestRecognized };

  // no recognisable headers at all: use the first row that has 2+ filled cells
  const first = rows.findIndex(
    (r) => (r ?? []).filter((c) => !isBlank(c)).length >= 2
  );
  return { index: Math.max(first, 0), recognized: 0 };
}

function describeSheet(
  name: string,
  rows: unknown[][],
  startRow: number
): SheetInfo {
  const { index, recognized } = detectHeaderRow(rows);
  let dataRows = 0;
  for (let i = index + 1; i < rows.length; i++) {
    if ((rows[i] ?? []).some((c) => !isBlank(c))) dataRows++;
  }
  return { name, rows, startRow, headerRow: index, recognized, dataRows };
}

export async function readWorkbookFile(file: File): Promise<ParsedWorkbook> {
  const lower = file.name.toLowerCase();
  const isCsv = /\.(csv|tsv|txt)$/.test(lower);
  const isExcel = /\.(xlsx|xlsm|xls)$/.test(lower);

  if (!isCsv && !isExcel) {
    throw new Error("Unsupported file type. Please upload an Excel (.xlsx, .xls) or CSV file.");
  }
  if (file.size === 0) {
    throw new Error("This file is empty.");
  }
  if (file.size > MAX_FILE_BYTES) {
    throw new Error("This file is too large (max 15 MB). Please split it into smaller files.");
  }

  let wb: XLSX.WorkBook;
  try {
    const buffer = await file.arrayBuffer();
    if (isCsv) {
      const text = new TextDecoder("utf-8").decode(buffer).replace(/^\uFEFF/, "");
      wb = XLSX.read(text, { type: "string", raw: true });
    } else {
      wb = XLSX.read(buffer, { type: "array", cellDates: true });
    }
  } catch {
    throw new Error(
      "This file could not be read. Make sure it is a valid Excel or CSV file and is not password-protected."
    );
  }

  const hidden = new Set(
    (wb.Workbook?.Sheets ?? [])
      .map((s, i) => (s.Hidden ? wb.SheetNames[i] : null))
      .filter(Boolean) as string[]
  );

  const sheets: SheetInfo[] = [];
  for (const name of wb.SheetNames) {
    if (hidden.has(name)) continue;
    const ws = wb.Sheets[name];
    if (!ws || !ws["!ref"]) continue;

    const startRow = XLSX.utils.decode_range(ws["!ref"]).s.r;
    const rows = XLSX.utils.sheet_to_json<unknown[]>(ws, {
      header: 1,
      raw: true,
      defval: "",
      blankrows: true,
    });

    const info = describeSheet(name, rows, startRow);
    if (info.dataRows > 0) sheets.push(info);
  }

  if (sheets.length === 0) {
    throw new Error("No data found. The file looks empty or has only a header row.");
  }

  // pick the sheet that looks most like a lead list
  let bestSheet = 0;
  sheets.forEach((s, i) => {
    const b = sheets[bestSheet];
    if (
      s.recognized > b.recognized ||
      (s.recognized === b.recognized && s.dataRows > b.dataRows)
    ) {
      bestSheet = i;
    }
  });

  return { fileName: file.name, fileSize: file.size, sheets, bestSheet };
}

/* ------------------------------------------------------------------ */
/*  Column mapping                                                     */
/* ------------------------------------------------------------------ */

const colLetter = (i: number) => {
  let s = "";
  let n = i;
  do {
    s = String.fromCharCode(65 + (n % 26)) + s;
    n = Math.floor(n / 26) - 1;
  } while (n >= 0);
  return s;
};

export function buildMapping(sheet: SheetInfo, headerRow = sheet.headerRow): ColumnMapping[] {
  const header = sheet.rows[headerRow] ?? [];
  const width = Math.max(
    header.length,
    ...sheet.rows.slice(headerRow + 1, headerRow + 201).map((r) => (r ?? []).length),
    0
  );

  const columns: { index: number; header: string; hit: Hit | null }[] = [];
  const seen = new Map<string, number>();

  for (let i = 0; i < width; i++) {
    let h = isBlank(header[i]) ? "" : String(header[i]).trim();
    const hasData = sheet.rows
      .slice(headerRow + 1, headerRow + 201)
      .some((r) => !isBlank((r ?? [])[i]));

    if (!h && !hasData) continue; // completely empty column
    if (!h) h = `Column ${colLetter(i)}`;

    const n = (seen.get(h) ?? 0) + 1;
    seen.set(h, n);
    if (n > 1) h = `${h} (${n})`;

    columns.push({ index: i, header: h, hit: scoreHeader(h) });
  }

  // each lead field is filled by at most ONE column (the best match)
  const winner = new Map<TargetField, number>();
  for (const col of columns) {
    if (!col.hit || col.hit.target === "ignore") continue;
    const t = col.hit.target as TargetField;
    const current = winner.get(t);
    if (current === undefined || col.hit.score > (columns.find((c) => c.index === current)!.hit as Hit).score) {
      winner.set(t, col.index);
    }
  }

  return columns.map((col) => {
    let target: MapTarget = "extra";
    if (col.hit?.target === "ignore") target = "ignore";
    else if (col.hit && winner.get(col.hit.target as TargetField) === col.index) {
      target = col.hit.target;
    }
    return { index: col.index, header: col.header, target, auto: true };
  });
}

/* ------------------------------------------------------------------ */
/*  Cleaning values                                                    */
/* ------------------------------------------------------------------ */

// "Not Found", "Not publicly found", "Not found / not verified", "N/A", "-" ... = empty cell
const PLACEHOLDER_EXACT =
  /^(n\/?a|na|none|nil|null|nan|undefined|unknown|tbd|tba|[-–—.?]+|no\s*(email|phone|website|data))$/i;
const PLACEHOLDER_PHRASE =
  /^(not|no|never)\s+(\w+\s+){0,3}?(found|verified|available|applicable|located|listed|public|provided|given|mentioned|known|identified|checked)\b/i;

const isPlaceholder = (text: string) =>
  PLACEHOLDER_EXACT.test(text) || (text.length <= 45 && PLACEHOLDER_PHRASE.test(text));

const pad = (n: number) => String(n).padStart(2, "0");

function isoFromParts(y: number, m: number, d: number): string {
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (
    dt.getUTCFullYear() !== y ||
    dt.getUTCMonth() !== m - 1 ||
    dt.getUTCDate() !== d ||
    y < 1990 ||
    y > 2100
  ) {
    return "";
  }
  return `${y}-${pad(m)}-${pad(d)}`;
}

function cellToText(v: unknown): string {
  if (v === null || v === undefined) return "";
  if (v instanceof Date) {
    return isNaN(v.getTime())
      ? ""
      : `${v.getFullYear()}-${pad(v.getMonth() + 1)}-${pad(v.getDate())}`;
  }
  if (typeof v === "number") return Number.isFinite(v) ? String(v) : "";
  if (typeof v === "boolean") return v ? "Yes" : "No";
  return String(v).replace(/\u00a0/g, " ").replace(/\s+/g, " ").trim();
}

/** returns ISO yyyy-mm-dd, or "" when it cannot be understood */
export function parseDateText(text: string): string {
  const t = text.trim();
  if (!t) return "";

  let m = t.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})(?:[T\s].*)?$/);
  if (m) return isoFromParts(+m[1], +m[2], +m[3]);

  // day-first (Indian / UK style): 25/12/2026, 25-12-26, 25.12.2026
  m = t.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{2}|\d{4})$/);
  if (m) {
    const y = m[3].length === 2 ? 2000 + +m[3] : +m[3];
    return isoFromParts(y, +m[2], +m[1]);
  }

  // Excel serial number typed as text/number (e.g. 46016)
  if (/^\d{5}$/.test(t)) {
    const serial = +t;
    if (serial > 30000 && serial < 80000) {
      const d = new Date(Math.round((serial - 25569) * 86400 * 1000));
      return isoFromParts(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate());
    }
  }

  // "25 Dec 2026", "Dec 25, 2026"
  const parsed = new Date(`${t} UTC`);
  if (!isNaN(parsed.getTime())) {
    return isoFromParts(parsed.getUTCFullYear(), parsed.getUTCMonth() + 1, parsed.getUTCDate());
  }
  return "";
}

const STATUS_WORDS: [RegExp, string][] = [
  [/^(new|fresh|open)$/, "New"],
  [/^(pending|on hold|hold|waiting)$/, "Pending"],
  [/^(contacted|called|reached|connected|spoken|in contact)$/, "Contacted"],
  [/^(interested|hot|warm|positive|qualified)$/, "Interested"],
  [/^(follow[\s-]?up|follow[\s-]?up required|callback|call back|followup)$/, "Follow-up"],
  [/^(converted|won|closed won|deal done|customer|client)$/, "Converted"],
  [/^(rejected|not interested|lost|closed lost|declined|dead|no)$/, "Rejected"],
];

export function normalizeStatus(text: string): string {
  const t = text.toLowerCase().replace(/\s+/g, " ").trim();
  for (const [re, status] of STATUS_WORDS) if (re.test(t)) return status;
  return "";
}

const EMAIL_RE = /^[^\s@,;]+@[^\s@,;]+\.[^\s@,;]{2,}$/;

/* ------------------------------------------------------------------ */
/*  Processing rows                                                    */
/* ------------------------------------------------------------------ */

export interface ExistingLead {
  businessName: string;
  email: string;
  phone: string;
  city: string;
}

export interface ImportRow {
  rowNumber: number; // spreadsheet row (1-based)
  status: "valid" | "duplicate" | "invalid";
  reasons: string[]; // why it is duplicate / invalid
  warnings: string[]; // notes that never block the import
  label: string; // name shown in the preview
  lead: Record<string, string>; // database columns
  customFields: Record<string, string>; // extra details from unmapped columns
}

export interface ProcessedImport {
  rows: ImportRow[];
  totals: { rows: number; valid: number; duplicate: number; invalid: number; warnings: number };
}

const phoneKey = (p: string) => {
  const digits = p.replace(/\D/g, "").replace(/^0+/, "");
  return digits.length >= 6 ? digits.slice(-10) : "";
};
const emailKey = (e: string) => e.trim().toLowerCase();
const nameKey = (n: string, c: string) =>
  `${n.toLowerCase().replace(/[^a-z0-9]+/g, "")}|${c.toLowerCase().replace(/[^a-z0-9]+/g, "")}`;

const MAX_TEXT = 2000;
const MAX_NOTES = 5000;
const MAX_NAME = 500;

export function processRows(
  sheet: SheetInfo,
  mapping: ColumnMapping[],
  existing: ExistingLead[],
  headerRow = sheet.headerRow
): ProcessedImport {
  const today = new Date();
  const todayIso = `${today.getFullYear()}-${pad(today.getMonth() + 1)}-${pad(today.getDate())}`;

  // lookups for duplicate detection
  const existingEmail = new Map<string, string>();
  const existingPhone = new Map<string, string>();
  const existingName = new Map<string, string>();
  for (const e of existing) {
    const label = e.businessName || e.email || e.phone || "an existing lead";
    if (e.email) existingEmail.set(emailKey(e.email), label);
    const pk = phoneKey(e.phone || "");
    if (pk) existingPhone.set(pk, label);
    if (e.businessName) existingName.set(nameKey(e.businessName, e.city || ""), label);
  }

  const seenEmail = new Map<string, number>();
  const seenPhone = new Map<string, number>();
  const seenName = new Map<string, number>();

  const byTarget = new Map<TargetField, ColumnMapping>();
  const extras: ColumnMapping[] = [];
  for (const col of mapping) {
    if (col.target === "ignore") continue;
    if (col.target === "extra") extras.push(col);
    else if (!byTarget.has(col.target)) byTarget.set(col.target, col);
    else extras.push({ ...col, target: "extra" }); // 2nd column for same field is kept as extra
  }

  const rows: ImportRow[] = [];
  const totals = { rows: 0, valid: 0, duplicate: 0, invalid: 0, warnings: 0 };

  for (let i = headerRow + 1; i < sheet.rows.length; i++) {
    const raw = sheet.rows[i] ?? [];
    if (!raw.some((c) => !isBlank(c))) continue; // empty row: ignored silently

    const rowNumber = sheet.startRow + i + 1;
    const warnings: string[] = [];
    const reasons: string[] = [];
    const lead: Record<string, string> = {};
    const customFields: Record<string, string> = {};

    const addExtra = (key: string, value: string) => {
      if (!value) return;
      const k = key.slice(0, 80);
      customFields[k] = value.length > MAX_TEXT ? value.slice(0, MAX_TEXT) : value;
    };

    const read = (col: ColumnMapping) => {
      const text = cellToText(raw[col.index]);
      return isPlaceholder(text) ? "" : text;
    };

    // ---- mapped fields
    for (const [target, col] of byTarget) {
      let value = read(col);
      if (!value) continue;

      switch (target) {
        case "email": {
          const tokens = value
            .replace(/^mailto:/i, "")
            .split(/[\s,;/]+/)
            .map((t) => t.trim().toLowerCase())
            .filter(Boolean);
          const good = tokens.filter((t) => EMAIL_RE.test(t));
          if (good.length) {
            value = good[0];
            if (good.length > 1) addExtra("Other emails", good.slice(1).join(", "));
          } else {
            addExtra(`${col.header} (as in file)`, value);
            warnings.push("Email did not look valid, kept in extra details");
            value = "";
          }
          break;
        }
        case "status": {
          const normalized = normalizeStatus(value);
          if (normalized) {
            if (normalized.toLowerCase() !== value.toLowerCase()) addExtra(`${col.header} (as in file)`, value);
            value = normalized;
          } else {
            addExtra(`${col.header} (as in file)`, value);
            warnings.push(`Status "${value}" not recognised, set to New`);
            value = "";
          }
          break;
        }
        case "followUpDate":
        case "dateCollected": {
          const iso = parseDateText(value);
          if (iso) value = iso;
          else {
            addExtra(`${col.header} (as in file)`, value);
            warnings.push(`${col.header}: date not understood, kept in extra details`);
            value = "";
          }
          break;
        }
        case "phone":
          value = value.replace(/\.0$/, "");
          break;
        default:
          break;
      }

      const limit = target === "notes" ? MAX_NOTES : target === "businessName" ? MAX_NAME : MAX_TEXT;
      if (value.length > limit) {
        value = value.slice(0, limit);
        warnings.push(`${col.header}: very long text was shortened`);
      }
      if (value) lead[COLUMN_OF[target]] = value;
    }

    // ---- unmapped columns -> extra details (nothing is lost)
    for (const col of extras) addExtra(col.header, read(col));

    // ---- is there anything usable?
    const identity = [
      "business_name", "contact_person", "phone", "email", "website",
      "job_title", "business_linkedin", "personal_linkedin", "address",
    ];
    const hasIdentity = identity.some((k) => lead[k]);

    // fallback title so a missing business name never blocks a row
    let label = lead.business_name || "";
    if (!label && hasIdentity) {
      label =
        lead.contact_person ||
        (lead.website ? lead.website.replace(/^https?:\/\/(www\.)?/i, "").split("/")[0] : "") ||
        lead.email ||
        lead.phone ||
        "Unnamed lead";
      lead.business_name = label;
      warnings.push("No business name in this row, used contact details as the name");
    }

    if (!hasIdentity) {
      reasons.push("No business, contact, phone, email or website found in this row");
      rows.push({ rowNumber, status: "invalid", reasons, warnings, label: "(no data)", lead, customFields });
      totals.rows++;
      totals.invalid++;
      continue;
    }

    // ---- defaults (only when the sheet had nothing)
    if (!lead.status) lead.status = lead.follow_up_date ? "Follow-up" : "New";
    if (!lead.date_collected) lead.date_collected = todayIso;
    if (!lead.source) lead.source = "Excel import";
    if (lead.follow_up_date || lead.status === "Follow-up") lead.follow_up_required = "true";

    // ---- duplicates
    const pk = phoneKey(lead.phone || "");
    const ek = lead.email ? emailKey(lead.email) : "";
    const nk = !pk && !ek ? nameKey(lead.business_name, lead.city || "") : "";

    let dupReason = "";
    if (ek && existingEmail.has(ek)) dupReason = `Email already in your leads (${existingEmail.get(ek)})`;
    else if (pk && existingPhone.has(pk)) dupReason = `Phone already in your leads (${existingPhone.get(pk)})`;
    else if (nk && existingName.has(nk)) dupReason = `Same name and city already in your leads (${existingName.get(nk)})`;
    else if (ek && seenEmail.has(ek)) dupReason = `Same email as row ${seenEmail.get(ek)} in this file`;
    else if (pk && seenPhone.has(pk)) dupReason = `Same phone as row ${seenPhone.get(pk)} in this file`;
    else if (nk && seenName.has(nk)) dupReason = `Same name and city as row ${seenName.get(nk)} in this file`;

    totals.rows++;
    if (warnings.length) totals.warnings++;

    if (dupReason) {
      totals.duplicate++;
      rows.push({ rowNumber, status: "duplicate", reasons: [dupReason], warnings, label, lead, customFields });
      continue;
    }

    if (ek) seenEmail.set(ek, rowNumber);
    if (pk) seenPhone.set(pk, rowNumber);
    if (nk) seenName.set(nk, rowNumber);

    totals.valid++;
    rows.push({ rowNumber, status: "valid", reasons, warnings, label, lead, customFields });
  }

  return { rows, totals };
}

/** the exact object the backend expects for one lead (database column names) */
export function toPayloadRow(row: ImportRow) {
  const { follow_up_required, ...rest } = row.lead;
  return {
    ...rest,
    follow_up_required: follow_up_required === "true",
    custom_fields: row.customFields,
    row_number: row.rowNumber,
  };
}