import { useMemo } from "react";
import { Link } from "react-router-dom";
import {
  Users,
  UserPlus,
  Clock,
  CheckCircle2,
  ArrowUpRight,
  FileSpreadsheet,
} from "lucide-react";

import { useClients } from "../hooks/useClients";
import { formatDate } from "../utils/helpers";

export default function Dashboard() {
  const { clients } = useClients();

  const active = clients.filter(
    (c) => !c.deleted && !c.archived
  );

  const stats = useMemo(
    () => [
      {
        label: "Total Clients",
        value: active.length,
        icon: Users,
      },
      {
        label: "New Clients",
        value: active.filter((c) => c.status === "New").length,
        icon: UserPlus,
      },
      {
        label: "Follow-ups",
        value: active.filter(
          (c) => c.status === "Follow-up"
        ).length,
        icon: Clock,
      },
      {
        label: "Converted",
        value: active.filter(
          (c) => c.status === "Converted"
        ).length,
        icon: CheckCircle2,
      },
    ],
    [clients.length]
  );

  const recent = [...active]
    .sort(
      (a, b) =>
        new Date(b.createdAt).getTime() -
        new Date(a.createdAt).getTime()
    )
    .slice(0, 5);

  return (
    <div className="space-y-7">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="page-title">Dashboard</h1>
          <p className="page-subtitle">
            Overview of your client research.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Link to="/import" className="btn-secondary">
            <FileSpreadsheet size={17} />
            Import leads
          </Link>

          <Link to="/clients" className="btn-primary">
            <UserPlus size={17} />
            Manage clients
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {stats.map((stat) => {
          const Icon = stat.icon;

          return (
            <div
              key={stat.label}
              className="card p-4 sm:p-5"
            >
              <div className="flex items-center justify-between">
                <span className="text-sm text-neutral-500">
                  {stat.label}
                </span>

                <Icon
                  size={18}
                  className="text-neutral-400"
                />
              </div>

              <p className="mt-4 text-3xl font-semibold tracking-tight">
                {stat.value}
              </p>
            </div>
          );
        })}
      </div>

      <div className="card overflow-hidden">
        <div className="flex items-center justify-between border-b p-4 sm:p-5">
          <div>
            <h2 className="font-semibold">Recent clients</h2>
            <p className="mt-1 text-sm text-neutral-500">
              Your latest research entries
            </p>
          </div>

          <Link
            to="/clients"
            className="flex items-center gap-1 text-sm underline underline-offset-4"
          >
            View all
            <ArrowUpRight size={15} />
          </Link>
        </div>

        {recent.length === 0 ? (
          <div className="p-10 text-center">
            <Users
              size={30}
              className="mx-auto text-neutral-300"
            />

            <p className="mt-3 font-medium">
              No clients yet
            </p>

            <p className="mt-1 text-sm text-neutral-500">
              Start building your research database.
            </p>

            <Link
              to="/clients"
              className="btn-primary mt-5"
            >
              Add your first client
            </Link>
          </div>
        ) : (
          <div className="divide-y">
            {recent.map((client) => (
              <div
                key={client.id}
                className="flex items-center justify-between gap-3 p-4"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">
                    {client.businessName}
                  </p>

                  <p className="mt-1 truncate text-xs text-neutral-500">
                    {client.contactPerson || client.industry || "No additional details"}
                  </p>
                </div>

                <div className="shrink-0 text-right">
                  <span className="rounded-full border px-2 py-1 text-xs">
                    {client.status}
                  </span>

                  <p className="mt-2 text-xs text-neutral-400">
                    {formatDate(client.dateCollected)}
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="card p-5">
        <h2 className="font-semibold">
          Quick note
        </h2>

        <p className="mt-2 text-sm leading-6 text-neutral-500">
          Keep your client research organized. Add company
          information, contact details, notes, and follow-up
          dates in one place.
        </p>
      </div>
    </div>
  );
}