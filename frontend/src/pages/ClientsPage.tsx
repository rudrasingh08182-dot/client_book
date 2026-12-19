import { useState } from "react";
import { Link } from "react-router-dom";

import {
  Plus,
  FileSpreadsheet,
  Search,
  Download,
  FileText,
  Pencil,
  Trash2,
  Archive,
  Phone,
  X,
} from "lucide-react";

import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";

import ClientForm from "../components/ClientForm";

import {
  clientService,
} from "../services/clientService";
import { useClients } from "../hooks/useClients";

import {
  CLIENT_STATUSES,
  EMPTY_CLIENT,
  type Client,
  type ClientFormData,
} from "../types/client";

import {
  downloadCSV,
  formatDate,
  getStatusClass,
} from "../utils/helpers";

export default function ClientsPage() {
  const { clients, act } = useClients();

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");

  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<Client | null>(null);

  const activeClients = clients.filter(
    (client) => !client.deleted && !client.archived
  );

  const filtered = activeClients.filter((client) => {
    const searchable = [
      client.businessName,
      client.contactPerson,
      client.email,
      client.phone,
      client.country,
      client.city,
      client.industry,
    ]
      .join(" ")
      .toLowerCase();

    const matchesSearch = searchable.includes(
      search.toLowerCase()
    );

    const matchesStatus =
      statusFilter === "All" ||
      client.status === statusFilter;

    return matchesSearch && matchesStatus;
  });

  async function handleSave(data: ClientFormData) {
    const ok = await act(() =>
      editing
        ? clientService.update(editing.id, data)
        : clientService.create(data)
    );

    if (ok) {
      setEditing(null);
      setShowForm(false);
    }
  }

  function editClient(client: Client) {
    setEditing(client);
    setShowForm(true);
  }

  function deleteClient(client: Client) {
    if (
      confirm(
        `Move "${client.businessName}" to trash?`
      )
    ) {
      void act(() => clientService.softDelete(client.id));
    }
  }

  function archiveClient(client: Client) {
    if (
      confirm(
        `Archive "${client.businessName}"?`
      )
    ) {
      void act(() => clientService.archive(client.id));
    }
  }

  function exportCSV() {
    downloadCSV(
      filtered.map((c) => ({
        Business: c.businessName,
        Website: c.website,
        Country: c.country,
        City: c.city,
        Industry: c.industry,
        Contact: c.contactPerson,
        JobTitle: c.jobTitle,
        Phone: c.phone,
        Email: c.email,
        Status: c.status,
        Source: c.source,
        Project: c.project,
        Notes: c.notes,
        CollectedDate: c.dateCollected,
        FollowUpDate: c.followUpDate,
      }))
    );
  }

  function exportPDF() {
    const doc = new jsPDF({
      orientation: "landscape",
    });

    doc.setFontSize(18);
    doc.text("ClientDesk — Client Report", 14, 15);

    doc.setFontSize(10);
    doc.text(
      `Generated: ${new Date().toLocaleDateString()}`,
      14,
      22
    );

    autoTable(doc, {
      startY: 28,
      head: [[
        "Business",
        "Contact",
        "Phone",
        "Email",
        "Country",
        "Industry",
        "Status",
      ]],
      body: filtered.map((client) => [
        client.businessName,
        client.contactPerson,
        client.phone || "-",
        client.email,
        client.country,
        client.industry,
        client.status,
      ]),
      styles: {
        fontSize: 8,
        cellPadding: 3,
      },
      headStyles: {
        fillColor: [0, 0, 0],
      },
    });

    doc.save("clientdesk-report.pdf");
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="page-title">Clients</h1>

          <p className="page-subtitle">
            Manage your collected client information.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Link to="/import" className="btn-secondary">
            <FileSpreadsheet size={17} />
            Import from Excel
          </Link>

          <button
            className="btn-primary"
            onClick={() => {
              setEditing(null);
              setShowForm(true);
            }}
          >
            <Plus size={17} />
            Add client
          </button>
        </div>
      </div>

      <div className="card p-4">
        <div className="flex flex-col gap-3 lg:flex-row">
          <div className="relative flex-1">
            <Search
              size={17}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-neutral-400"
            />

            <input
              className="input pl-10"
              placeholder="Search company, contact, email, phone, city..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          <select
            className="input lg:w-48"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="All">All statuses</option>

            {CLIENT_STATUSES.map((status) => (
              <option key={status} value={status}>
                {status}
              </option>
            ))}
          </select>

          <button
            className="btn-secondary"
            onClick={exportCSV}
          >
            <Download size={16} />
            CSV
          </button>

          <button
            className="btn-secondary"
            onClick={exportPDF}
          >
            <FileText size={16} />
            PDF
          </button>
        </div>

        <div className="mt-4 flex items-center justify-between text-sm text-neutral-500">
          <span>
            {filtered.length} record(s)
          </span>

          {(search || statusFilter !== "All") && (
            <button
              className="underline underline-offset-4"
              onClick={() => {
                setSearch("");
                setStatusFilter("All");
              }}
            >
              Clear filters
            </button>
          )}
        </div>
      </div>

      {/* Desktop spreadsheet table */}
      <div className="card hidden overflow-hidden md:block">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[1000px] text-left text-sm">
            <thead className="border-b bg-neutral-50 text-xs text-neutral-500">
              <tr>
                <th className="px-4 py-3">Business</th>
                <th className="px-4 py-3">Contact</th>
                <th className="px-4 py-3">Phone</th>
                <th className="px-4 py-3">Email</th>
                <th className="px-4 py-3">Country</th>
                <th className="px-4 py-3">Industry</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Collected</th>
                <th className="px-4 py-3">Actions</th>
              </tr>
            </thead>

            <tbody className="divide-y">
              {filtered.map((client) => (
                <tr
                  key={client.id}
                  className="hover:bg-neutral-50"
                >
                  <td className="px-4 py-3 font-medium">
                    {client.businessName}
                    {client.website && (
                      <a
                        href={
                          client.website.startsWith("http")
                            ? client.website
                            : `https://${client.website}`
                        }
                        target="_blank"
                        rel="noreferrer"
                        className="mt-1 block text-xs text-neutral-400 underline"
                      >
                        Website
                      </a>
                    )}
                  </td>

                  <td className="px-4 py-3">
                    {client.contactPerson || "-"}
                  </td>

                  <td className="px-4 py-3 font-mono text-xs text-neutral-700">
                    {client.phone ? (
                      <a
                        href={`tel:${client.phone}`}
                        className="hover:underline hover:text-black"
                      >
                        {client.phone}
                      </a>
                    ) : (
                      <span className="text-neutral-400">-</span>
                    )}
                  </td>

                  <td className="px-4 py-3">
                    {client.email ? (
                      <a
                        href={`mailto:${client.email}`}
                        className="hover:underline"
                      >
                        {client.email}
                      </a>
                    ) : (
                      "-"
                    )}
                  </td>

                  <td className="px-4 py-3">
                    {client.country || "-"}
                  </td>

                  <td className="px-4 py-3">
                    {client.industry || "-"}
                  </td>

                  <td className="px-4 py-3">
                    <span
                      className={`rounded-full px-2 py-1 text-xs ${getStatusClass(client.status)}`}
                    >
                      {client.status}
                    </span>
                  </td>

                  <td className="px-4 py-3 text-neutral-500">
                    {formatDate(client.dateCollected)}
                  </td>

                  <td className="px-4 py-3">
                    <div className="flex items-center gap-1">
                      <button
                        title="Edit"
                        className="rounded-md p-2 hover:bg-neutral-100"
                        onClick={() => editClient(client)}
                      >
                        <Pencil size={15} />
                      </button>

                      <button
                        title="Archive"
                        className="rounded-md p-2 hover:bg-neutral-100"
                        onClick={() => archiveClient(client)}
                      >
                        <Archive size={15} />
                      </button>

                      <button
                        title="Trash"
                        className="rounded-md p-2 hover:bg-neutral-100"
                        onClick={() => deleteClient(client)}
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {filtered.length === 0 && (
          <div className="p-12 text-center text-sm text-neutral-500">
            No clients found.
          </div>
        )}
      </div>

      {/* Mobile cards */}
      <div className="space-y-3 md:hidden">
        {filtered.map((client) => (
          <div
            key={client.id}
            className="card p-4"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <h3 className="break-words font-semibold">
                  {client.businessName}
                </h3>

                <p className="mt-1 text-sm text-neutral-500">
                  {client.contactPerson || "Contact not added"}
                </p>
              </div>

              <span
                className={`shrink-0 rounded-full px-2 py-1 text-xs ${getStatusClass(client.status)}`}
              >
                {client.status}
              </span>
            </div>

            <div className="mt-3 space-y-1.5 text-sm text-neutral-500">
              {client.phone && (
                <p className="flex items-center gap-1.5 font-mono text-xs text-neutral-700">
                  <Phone size={13} className="text-neutral-400 shrink-0" />
                  <a href={`tel:${client.phone}`} className="hover:underline">
                    {client.phone}
                  </a>
                </p>
              )}

              {client.email && (
                <p className="break-all">
                  {client.email}
                </p>
              )}

              {(client.city || client.country) && (
                <p>
                  {[client.city, client.country]
                    .filter(Boolean)
                    .join(", ")}
                </p>
              )}

              {client.industry && (
                <p>{client.industry}</p>
              )}
            </div>

            <div className="mt-4 flex gap-2 border-t pt-3">
              <button
                className="btn-secondary flex-1"
                onClick={() => editClient(client)}
              >
                <Pencil size={15} />
                Edit
              </button>

              <button
                className="btn-secondary"
                onClick={() => archiveClient(client)}
              >
                <Archive size={15} />
              </button>

              <button
                className="btn-secondary"
                onClick={() => deleteClient(client)}
              >
                <Trash2 size={15} />
              </button>
            </div>
          </div>
        ))}

        {filtered.length === 0 && (
          <div className="card p-10 text-center text-sm text-neutral-500">
            No clients found.
          </div>
        )}
      </div>

      {/* Add/Edit form modal */}
      {showForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-3 sm:p-6">
          <div className="flex max-h-[95vh] w-full max-w-3xl flex-col rounded-xl bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b p-4 sm:p-5">
              <div>
                <h2 className="text-lg font-semibold">
                  {editing ? "Edit client" : "Add new client"}
                </h2>

                <p className="mt-1 text-xs text-neutral-500">
                  Enter the information you have collected.
                </p>
              </div>

              <button
                className="rounded-lg p-2 hover:bg-neutral-100"
                onClick={() => {
                  setShowForm(false);
                  setEditing(null);
                }}
              >
                <X size={20} />
              </button>
            </div>

            <div className="overflow-y-auto p-4 sm:p-6">
              <ClientForm
                initialData={
                  editing
                    ? {
                        businessName: editing.businessName,
                        website: editing.website,
                        country: editing.country,
                        city: editing.city,
                        industry: editing.industry,
                        companySize: editing.companySize,
                        address: editing.address,
                        businessLinkedIn: editing.businessLinkedIn,
                        contactPerson: editing.contactPerson,
                        jobTitle: editing.jobTitle,
                        email: editing.email,
                        phone: editing.phone,
                        personalLinkedIn: editing.personalLinkedIn,
                        source: editing.source,
                        project: editing.project,
                        dateCollected: editing.dateCollected,
                        status: editing.status,
                        followUpDate: editing.followUpDate,
                        rejectionReason: editing.rejectionReason,
                        rejectionDate: editing.rejectionDate,
                        notes: editing.notes,
                      }
                    : { ...EMPTY_CLIENT }
                }
                onSubmit={handleSave}
                onCancel={() => {
                  setShowForm(false);
                  setEditing(null);
                }}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
