import type {
  Client,
  ClientFormData,
  ClientStatus,
} from "../types/client";

import { createId } from "../utils/helpers";
import { isSupabaseConfigured, supabase } from "./supabase";

/* ------------------------------------------------------------------ */
/*  Public API (same method names as before, but now async)            */
/* ------------------------------------------------------------------ */

export interface ClientService {
  getAll(): Promise<Client[]>;
  create(data: ClientFormData): Promise<Client>;
  update(id: string, data: Partial<ClientFormData>): Promise<void>;
  softDelete(id: string): Promise<void>;
  restore(id: string): Promise<void>;
  permanentlyDelete(id: string): Promise<void>;
  permanentlyDeleteMany(ids: string[]): Promise<void>;
  archive(id: string): Promise<void>;
  unarchive(id: string): Promise<void>;
  clearDemoData(): void;
}

/* ------------------------------------------------------------------ */
/*  Field mapping: app (camelCase)  <->  database (snake_case)         */
/* ------------------------------------------------------------------ */

const FIELD_MAP: Record<string, string> = {
  businessName: "business_name",
  website: "website",
  country: "country",
  city: "city",
  industry: "industry",
  companySize: "company_size",
  address: "address",
  businessLinkedIn: "business_linkedin",
  contactPerson: "contact_person",
  jobTitle: "job_title",
  email: "email",
  phone: "phone",
  personalLinkedIn: "personal_linkedin",
  source: "source",
  project: "project",
  dateCollected: "date_collected",
  status: "status",
  followUpDate: "follow_up_date",
  rejectionReason: "rejection_reason",
  rejectionDate: "rejection_date",
  notes: "notes",
  state: "state",
  clientRequirement: "client_requirement",
  followUpRequired: "follow_up_required",
};

// Empty date inputs must be stored as NULL, not "".
const DATE_COLUMNS = new Set([
  "date_collected",
  "follow_up_date",
  "rejection_date",
]);

const PAGE_SIZE = 1000; // Supabase returns max 1000 rows per request
const MAX_ROWS = 50000;
const DELETE_CHUNK = 200;

type Row = Record<string, any>;

function toRow(data: Partial<ClientFormData>): Row {
  const row: Row = {};

  for (const [key, column] of Object.entries(FIELD_MAP)) {
    const value = (data as Record<string, unknown>)[key];
    if (value === undefined) continue; // not provided -> leave column untouched

    const cleaned = typeof value === "string" ? value.trim() : value;
    row[column] =
      DATE_COLUMNS.has(column) && cleaned === "" ? null : cleaned;
  }

  return row;
}

function fromRow(row: Row): Client {
  const text = (v: unknown) =>
    v === null || v === undefined ? "" : String(v);
  const day = (v: unknown) => (v ? String(v).slice(0, 10) : "");

  return {
    id: row.id,

    businessName: text(row.business_name),
    website: text(row.website),
    country: text(row.country),
    city: text(row.city),
    industry: text(row.industry),
    companySize: text(row.company_size),
    address: text(row.address),
    businessLinkedIn: text(row.business_linkedin),

    contactPerson: text(row.contact_person),
    jobTitle: text(row.job_title),
    email: text(row.email),
    phone: text(row.phone),
    personalLinkedIn: text(row.personal_linkedin),

    source: text(row.source),
    project: text(row.project),
    dateCollected: day(row.date_collected),

    status: (row.status || "New") as ClientStatus,
    followUpDate: day(row.follow_up_date),

    rejectionReason: text(row.rejection_reason),
    rejectionDate: day(row.rejection_date),

    notes: text(row.notes),

    state: text(row.state),
    clientRequirement: text(row.client_requirement),
    followUpRequired: Boolean(row.follow_up_required),
    importId: row.import_id ?? null,

    archived: Boolean(row.archived),
    deleted: Boolean(row.deleted),

    createdAt: text(row.created_at),
    updatedAt: text(row.updated_at),
  };
}

/* ------------------------------------------------------------------ */
/*  Supabase implementation (used when Supabase is configured)         */
/*  Ownership is NEVER sent from the browser: the database fills       */
/*  user_id from the logged-in session and RLS enforces it.            */
/* ------------------------------------------------------------------ */

function db() {
  if (!supabase) throw new Error("Supabase is not configured.");
  return supabase;
}

function fail(error: { message: string } | null) {
  if (error) throw new Error(error.message);
}

async function patch(id: string, values: Row) {
  const { error } = await db().from("clients").update(values).eq("id", id);
  fail(error);
}

const remote: ClientService = {
  async getAll() {
    const all: Client[] = [];

    for (let from = 0; from < MAX_ROWS; from += PAGE_SIZE) {
      const { data, error } = await db()
        .from("clients")
        .select("*")
        .order("created_at", { ascending: false })
        .order("id")
        .range(from, from + PAGE_SIZE - 1);

      fail(error);

      const rows = data ?? [];
      all.push(...rows.map(fromRow));

      if (rows.length < PAGE_SIZE) break;
    }

    return all;
  },

  async create(data) {
    const { data: row, error } = await db()
      .from("clients")
      .insert({ ...toRow(data), archived: false, deleted: false })
      .select()
      .single();

    fail(error);
    return fromRow(row);
  },

  async update(id, data) {
    await patch(id, toRow(data));
  },

  async softDelete(id) {
    await patch(id, { deleted: true });
  },

  async restore(id) {
    await patch(id, { deleted: false });
  },

  async archive(id) {
    await patch(id, { archived: true });
  },

  async unarchive(id) {
    await patch(id, { archived: false });
  },

  async permanentlyDelete(id) {
    const { error } = await db().from("clients").delete().eq("id", id);
    fail(error);
  },

  async permanentlyDeleteMany(ids) {
    for (let i = 0; i < ids.length; i += DELETE_CHUNK) {
      const { error } = await db()
        .from("clients")
        .delete()
        .in("id", ids.slice(i, i + DELETE_CHUNK));
      fail(error);
    }
  },

  clearDemoData() {
    // Nothing to clear: real data lives in Supabase, never wiped from here.
  },
};

/* ------------------------------------------------------------------ */
/*  Local demo implementation (only when Supabase is NOT configured)   */
/* ------------------------------------------------------------------ */

function getStorageKey() {
  const session = localStorage.getItem("clientdesk_demo_session");

  if (session) {
    try {
      const user = JSON.parse(session);
      return `clientdesk_demo_clients_${user.id}`;
    } catch {
      // fall back to default demo key
    }
  }

  return "clientdesk_demo_clients";
}

function readClients(): Client[] {
  try {
    const data = localStorage.getItem(getStorageKey());
    return data ? JSON.parse(data) : [];
  } catch {
    return [];
  }
}

function saveClients(clients: Client[]) {
  localStorage.setItem(getStorageKey(), JSON.stringify(clients));
}

function mapClient(id: string, change: Partial<Client>) {
  saveClients(
    readClients().map((c) => (c.id === id ? { ...c, ...change } : c))
  );
}

const local: ClientService = {
  async getAll() {
    return readClients();
  },

  async create(data) {
    const now = new Date().toISOString();

    const client: Client = {
      ...data,
      id: createId(),
      createdAt: now,
      updatedAt: now,
      archived: false,
      deleted: false,
    };

    saveClients([client, ...readClients()]);
    return client;
  },

  async update(id, data) {
    mapClient(id, { ...data, updatedAt: new Date().toISOString() });
  },

  async softDelete(id) {
    mapClient(id, { deleted: true });
  },

  async restore(id) {
    mapClient(id, { deleted: false });
  },

  async archive(id) {
    mapClient(id, { archived: true });
  },

  async unarchive(id) {
    mapClient(id, { archived: false });
  },

  async permanentlyDelete(id) {
    saveClients(readClients().filter((c) => c.id !== id));
  },

  async permanentlyDeleteMany(ids) {
    const set = new Set(ids);
    saveClients(readClients().filter((c) => !set.has(c.id)));
  },

  clearDemoData() {
    localStorage.removeItem(getStorageKey());
  },
};

export const clientService: ClientService =
  isSupabaseConfigured && supabase ? remote : local;