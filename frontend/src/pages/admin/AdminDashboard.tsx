import { useEffect, useMemo, useState } from "react";
import {
  Users,
  ClipboardList,
  CheckCircle2,
  Archive,
  Star,
  Clock,
  AlertTriangle,
  FileSpreadsheet,
  LogOut,
  ShieldCheck,
} from "lucide-react";

import { useAdminAuth } from "../../context/AdminAuthContext";
import {
  adminService,
  type ActivityRow,
  type AdminOverview,
  type ExecutiveStats,
  type ImportRow,
} from "../../services/adminService";

const fmt = (iso?: string | null) =>
  iso ? new Date(iso).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" }) : "-";

export default function AdminDashboard() {
  const { admin, logout } = useAdminAuth();

  const [overview, setOverview] = useState<AdminOverview | null>(null);
  const [executives, setExecutives] = useState<ExecutiveStats[]>([]);
  const [imports, setImports] = useState<ImportRow[]>([]);
  const [activities, setActivities] = useState<ActivityRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      adminService.overview(),
      adminService.executives(),
      adminService.recentImports(),
      adminService.recentActivities(),
    ])
      .then(([o, e, i, a]) => {
        if (cancelled) return;
        setOverview(o);
        setExecutives(e);
        setImports(i);
        setActivities(a);
      })
      .catch((err) => !cancelled && setError(err.message || "Failed to load admin data"))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, []);

  const nameOf = useMemo(() => {
    const map = new Map(executives.map((x) => [x.exec_id, x.full_name || x.email || "Unknown"]));
    return (id: string) => map.get(id) ?? "Unknown";
  }, [executives]);

  const cards = overview
    ? [
        { label: "Marketing executives", value: overview.total_executives, icon: Users },
        { label: "Total leads", value: overview.total_leads, icon: ClipboardList },
        { label: "Active leads", value: overview.active_leads, icon: CheckCircle2 },
        { label: "Archived leads", value: overview.archived_leads, icon: Archive },
        { label: "Interested clients", value: overview.interested_leads, icon: Star },
        { label: "Follow-ups pending", value: overview.followups_pending, icon: Clock },
        { label: "Follow-ups overdue", value: overview.followups_overdue, icon: AlertTriangle },
        { label: "Excel imports", value: overview.total_imports, icon: FileSpreadsheet },
      ]
    : [];

  return (
    <div className="min-h-screen bg-white">
      <header className="sticky top-0 z-10 border-b border-neutral-200 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-black text-white">
              <ShieldCheck size={18} />
            </div>
            <div>
              <p className="text-sm font-semibold leading-tight">Admin Console</p>
              <p className="text-xs text-neutral-500">Signed in as {admin?.username}</p>
            </div>
          </div>
          <button className="btn-secondary" onClick={() => void logout()}>
            <LogOut size={16} /> <span className="hidden sm:inline">Log out</span>
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-8 px-4 py-6">
        <div>
          <h1 className="page-title">Overview</h1>
          <p className="page-subtitle">All executives, leads and activity in one place.</p>
        </div>

        {error && (
          <div role="alert" className="rounded-lg border border-neutral-300 bg-neutral-50 p-3 text-sm">
            {error}
          </div>
        )}

        {loading ? (
          <div className="flex justify-center py-16">
            <div className="h-6 w-6 animate-spin rounded-full border-2 border-black border-t-transparent" />
          </div>
        ) : (
          <>
            <section className="grid grid-cols-2 gap-3 md:grid-cols-4">
              {cards.map(({ label, value, icon: Icon }) => (
                <div key={label} className="card p-4">
                  <Icon size={18} className="text-neutral-500" />
                  <p className="mt-3 text-2xl font-semibold">{value}</p>
                  <p className="text-xs text-neutral-500">{label}</p>
                </div>
              ))}
            </section>

            <section>
              <h2 className="mb-3 text-lg font-semibold">Executives</h2>
              <div className="card overflow-x-auto">
                <table className="w-full min-w-[720px] text-left text-sm">
                  <thead className="border-b border-neutral-200 text-xs text-neutral-500">
                    <tr>
                      <th className="p-3 font-medium">Executive</th>
                      <th className="p-3 font-medium">Leads</th>
                      <th className="p-3 font-medium">Active</th>
                      <th className="p-3 font-medium">Archived</th>
                      <th className="p-3 font-medium">Interested</th>
                      <th className="p-3 font-medium">Converted</th>
                      <th className="p-3 font-medium">Follow-ups</th>
                      <th className="p-3 font-medium">Imports</th>
                      <th className="p-3 font-medium">Last activity</th>
                    </tr>
                  </thead>
                  <tbody>
                    {executives.length === 0 && (
                      <tr>
                        <td colSpan={9} className="p-6 text-center text-neutral-500">
                          No executives registered yet.
                        </td>
                      </tr>
                    )}
                    {executives.map((x) => (
                      <tr key={x.exec_id} className="border-b border-neutral-100 last:border-0">
                        <td className="p-3">
                          <p className="font-medium">{x.full_name || x.email}</p>
                          {x.full_name && <p className="text-xs text-neutral-500">{x.email}</p>}
                        </td>
                        <td className="p-3">{x.total_leads}</td>
                        <td className="p-3">{x.active_leads}</td>
                        <td className="p-3">{x.archived_leads}</td>
                        <td className="p-3">{x.interested_leads}</td>
                        <td className="p-3">{x.converted_leads}</td>
                        <td className="p-3">{x.followups_pending}</td>
                        <td className="p-3">{x.imports_count}</td>
                        <td className="p-3 text-xs text-neutral-500">{fmt(x.last_activity_at)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            <div className="grid gap-6 lg:grid-cols-2">
              <section>
                <h2 className="mb-3 text-lg font-semibold">Recent Excel imports</h2>
                <div className="card divide-y divide-neutral-100">
                  {imports.length === 0 && (
                    <p className="p-6 text-center text-sm text-neutral-500">No imports yet.</p>
                  )}
                  {imports.map((i) => (
                    <div key={i.id} className="p-3 text-sm">
                      <p className="truncate font-medium">{i.file_name}</p>
                      <p className="text-xs text-neutral-500">
                        {nameOf(i.user_id)} · {fmt(i.created_at)}
                      </p>
                      <p className="mt-1 text-xs">
                        {i.imported_rows} imported · {i.duplicate_rows} duplicates · {i.invalid_rows} invalid ·{" "}
                        {i.status}
                      </p>
                    </div>
                  ))}
                </div>
              </section>

              <section>
                <h2 className="mb-3 text-lg font-semibold">Recent activity</h2>
                <div className="card divide-y divide-neutral-100">
                  {activities.length === 0 && (
                    <p className="p-6 text-center text-sm text-neutral-500">No activity yet.</p>
                  )}
                  {activities.map((a) => (
                    <div key={a.id} className="p-3 text-sm">
                      <p>{a.description}</p>
                      <p className="text-xs text-neutral-500">
                        {a.lead_title || "Lead"} · {nameOf(a.owner_id)} · {fmt(a.created_at)}
                      </p>
                    </div>
                  ))}
                </div>
              </section>
            </div>
          </>
        )}
      </main>
    </div>
  );
}
