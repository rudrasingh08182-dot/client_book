import type { ClientStatus } from "../types/client";

export function formatDate(date?: string) {
  if (!date) return "-";

  const parsed = new Date(date);

  if (Number.isNaN(parsed.getTime())) {
    return date;
  }

  return parsed.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

export function getStatusClass(status: ClientStatus) {
  const classes: Record<ClientStatus, string> = {
    New: "bg-neutral-100 text-neutral-700",
    Pending: "bg-neutral-200 text-neutral-700",
    Contacted: "bg-neutral-100 text-neutral-800",
    Interested: "bg-neutral-200 text-neutral-900",
    "Follow-up": "bg-neutral-100 text-black",
    Converted: "bg-black text-white",
    Rejected: "bg-neutral-300 text-neutral-800",
  };

  return classes[status];
}

export function downloadCSV(
  clients: Record<string, unknown>[],
  filename = "clientdesk-export.csv"
) {
  if (!clients.length) {
    alert("No records to export.");
    return;
  }

  const headers = Object.keys(clients[0]);

  const escapeValue = (value: unknown) => {
    const text = String(value ?? "").replace(/"/g, '""');
    return `"${text}"`;
  };

  const csv = [
    headers.map(escapeValue).join(","),
    ...clients.map((client) =>
      headers.map((header) => escapeValue(client[header])).join(",")
    ),
  ].join("\n");

  const blob = new Blob(
    ["\uFEFF" + csv],
    { type: "text/csv;charset=utf-8;" }
  );

  const url = URL.createObjectURL(blob);

  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();

  URL.revokeObjectURL(url);
}

export function createId() {
  return crypto.randomUUID();
}