import {
  useState,
  type ReactNode,
} from "react";

import {
  NavLink,
  useNavigate,
} from "react-router-dom";

import {
  LayoutDashboard,
  Users,
  Clock,
  Archive,
  Trash2,
  Settings,
  Menu,
  X,
  LogOut,
  NotebookPen,
  UserX,
  FileSpreadsheet,
} from "lucide-react";

import { useAuth } from "../context/AuthContext";

const navigation = [
  {
    label: "Dashboard",
    path: "/",
    icon: LayoutDashboard,
  },
  {
    label: "All Clients",
    path: "/clients",
    icon: Users,
  },
  {
    label: "Import Leads",
    path: "/import",
    icon: FileSpreadsheet,
  },
  {
    label: "Follow-ups",
    path: "/follow-ups",
    icon: Clock,
  },
  {
    label: "Rejected",
    path: "/rejected",
    icon: UserX,
  },
  {
    label: "Archived",
    path: "/archived",
    icon: Archive,
  },
  {
    label: "Trash",
    path: "/trash",
    icon: Trash2,
  },
  {
    label: "Settings",
    path: "/settings",
    icon: Settings,
  },
];

export default function AppLayout({
  children,
}: {
  children: ReactNode;
}) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const [mobileOpen, setMobileOpen] = useState(false);

  async function handleLogout() {
    await logout();
    navigate("/login");
  }

  const sidebar = (
    <div className="flex h-full flex-col bg-white">
      <div className="flex h-16 items-center gap-3 border-b px-5">
        <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-black text-white">
          <NotebookPen size={18} />
        </div>

        <span className="font-semibold tracking-tight">
          ClientDesk
        </span>

        {mobileOpen && (
          <button
            className="ml-auto"
            onClick={() => setMobileOpen(false)}
          >
            <X size={20} />
          </button>
        )}
      </div>

      <div className="px-3 py-5">
        <p className="mb-3 px-3 text-xs font-medium uppercase tracking-wider text-neutral-400">
          Workspace
        </p>

        <nav className="space-y-1">
          {navigation.map((item) => {
            const Icon = item.icon;

            return (
              <NavLink
                key={item.path}
                to={item.path}
                onClick={() => setMobileOpen(false)}
                end={item.path === "/"}
                className={({ isActive }) =>
                  `flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm transition ${
                    isActive
                      ? "bg-black text-white"
                      : "text-neutral-600 hover:bg-neutral-100 hover:text-black"
                  }`
                }
              >
                <Icon size={18} />
                {item.label}
              </NavLink>
            );
          })}
        </nav>
      </div>

      <div className="mt-auto border-t p-4">
        <div className="mb-3 truncate text-xs text-neutral-500">
          {user?.email}
        </div>

        <button
          onClick={handleLogout}
          className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm text-neutral-600 hover:bg-neutral-100 hover:text-black"
        >
          <LogOut size={18} />
          Sign out
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-neutral-50">
      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 hidden w-64 border-r bg-white md:block">
        {sidebar}
      </aside>

      {/* Mobile sidebar */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 md:hidden">
          <div
            className="absolute inset-0 bg-black/40"
            onClick={() => setMobileOpen(false)}
          />

          <aside className="absolute inset-y-0 left-0 w-72 bg-white shadow-xl">
            {sidebar}
          </aside>
        </div>
      )}

      <div className="md:pl-64">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b bg-white px-4 sm:px-6">
          <button
            className="md:hidden"
            onClick={() => setMobileOpen(true)}
          >
            <Menu size={22} />
          </button>

          <div className="hidden text-sm text-neutral-500 md:block">
            Personal workspace
          </div>

          <div className="ml-auto flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-full border border-neutral-200 bg-neutral-100 text-xs font-medium">
              {user?.email?.[0]?.toUpperCase() ?? "U"}
            </div>
          </div>
        </header>

        <main className="mx-auto max-w-[1600px] p-4 sm:p-6 lg:p-8">
          {children}
        </main>
      </div>
    </div>
  );
}