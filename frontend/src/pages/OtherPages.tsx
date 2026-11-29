import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { supabase } from "../services/supabase";
import {
  RotateCcw,
  Trash2,
  ArchiveRestore,
  Mail,
  KeyRound,
  Eye,
  EyeOff,
  CheckCircle2,
} from "lucide-react";

import { clientService } from "../services/clientService";
import { useAuth } from "../context/AuthContext";
import { formatDate } from "../utils/helpers";

import type { Client } from "../types/client";

/* ---------------- FOLLOW-UPS ---------------- */

export function FollowUpsPage() {
  const clients = clientService.getAll();

  const followUps = clients.filter(
    (c) =>
      !c.deleted &&
      !c.archived &&
      (c.status === "Follow-up" || c.followUpDate)
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="page-title">Follow-ups</h1>
        <p className="page-subtitle">
          Clients you need to contact again.
        </p>
      </div>

      <div className="space-y-3">
        {followUps.map((client) => (
          <div
            key={client.id}
            className="card flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between"
          >
            <div>
              <p className="font-medium">
                {client.businessName}
              </p>

              <p className="mt-1 text-sm text-neutral-500">
                {client.contactPerson || client.email || "No contact details"}
              </p>
            </div>

            <div className="text-sm sm:text-right">
              <p className="text-neutral-500">
                Follow-up date
              </p>

              <p className="mt-1 font-medium">
                {formatDate(client.followUpDate)}
              </p>
            </div>
          </div>
        ))}

        {followUps.length === 0 && (
          <div className="card p-10 text-center text-sm text-neutral-500">
            No follow-ups scheduled.
          </div>
        )}
      </div>
    </div>
  );
}

/* ---------------- REJECTED ---------------- */

export function RejectedPage() {
  const [clients, setClients] = useState(
    clientService.getAll()
  );

  const rejected = clients.filter(
    (c) => !c.deleted && !c.archived && c.status === "Rejected"
  );

  function reactivate(client: Client) {
    clientService.update(client.id, {
      businessName: client.businessName,
      website: client.website,
      country: client.country,
      city: client.city,
      industry: client.industry,
      companySize: client.companySize,
      address: client.address,
      businessLinkedIn: client.businessLinkedIn,
      contactPerson: client.contactPerson,
      jobTitle: client.jobTitle,
      email: client.email,
      phone: client.phone,
      personalLinkedIn: client.personalLinkedIn,
      source: client.source,
      project: client.project,
      dateCollected: client.dateCollected,
      status: "New",
      followUpDate: "",
      rejectionReason: "",
      rejectionDate: "",
      notes: client.notes,
    });

    setClients(clientService.getAll());
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="page-title">Rejected clients</h1>
        <p className="page-subtitle">
          Review rejected records or reactivate them.
        </p>
      </div>

      <div className="space-y-3">
        {rejected.map((client) => (
          <div
            key={client.id}
            className="card p-4"
          >
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h3 className="font-medium">
                  {client.businessName}
                </h3>

                <p className="mt-1 text-sm text-neutral-500">
                  {client.contactPerson || client.email || "No contact details"}
                </p>

                {client.rejectionReason && (
                  <p className="mt-2 text-sm">
                    Reason: {client.rejectionReason}
                  </p>
                )}

                {client.rejectionDate && (
                  <p className="mt-1 text-xs text-neutral-500">
                    Rejected: {formatDate(client.rejectionDate)}
                  </p>
                )}
              </div>

              <button
                className="btn-secondary"
                onClick={() => reactivate(client)}
              >
                <RotateCcw size={16} />
                Reactivate
              </button>
            </div>
          </div>
        ))}

        {rejected.length === 0 && (
          <div className="card p-10 text-center text-sm text-neutral-500">
            No rejected clients.
          </div>
        )}
      </div>
    </div>
  );
}

/* ---------------- ARCHIVED ---------------- */

export function ArchivedPage() {
  const [clients, setClients] = useState(
    clientService.getAll()
  );

  const archived = clients.filter(
    (c) => c.archived && !c.deleted
  );

  function restore(id: string) {
    clientService.unarchive(id);
    setClients(clientService.getAll());
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="page-title">Archived</h1>
        <p className="page-subtitle">
          Records hidden from your active workspace.
        </p>
      </div>

      <div className="space-y-3">
        {archived.map((client) => (
          <div
            key={client.id}
            className="card flex items-center justify-between gap-3 p-4"
          >
            <div className="min-w-0">
              <p className="font-medium">
                {client.businessName}
              </p>

              <p className="mt-1 text-sm text-neutral-500">
                {client.email || client.contactPerson || "No contact details"}
              </p>
            </div>

            <button
              className="btn-secondary shrink-0"
              onClick={() => restore(client.id)}
            >
              <ArchiveRestore size={16} />
              Restore
            </button>
          </div>
        ))}

        {archived.length === 0 && (
          <div className="card p-10 text-center text-sm text-neutral-500">
            No archived records.
          </div>
        )}
      </div>
    </div>
  );
}

/* ---------------- TRASH ---------------- */

export function TrashPage() {
  const [clients, setClients] = useState(
    clientService.getAll()
  );

  const trash = clients.filter((c) => c.deleted);

  function refresh() {
    setClients(clientService.getAll());
  }

  function restore(id: string) {
    clientService.restore(id);
    refresh();
  }

  function permanentlyDelete(id: string) {
    if (
      confirm(
        "Permanently delete this client? This action cannot be undone."
      )
    ) {
      clientService.permanentlyDelete(id);
      refresh();
    }
  }

  function emptyTrash() {
    if (
      confirm(
        "Permanently delete ALL items in trash?"
      )
    ) {
      trash.forEach((client) =>
        clientService.permanentlyDelete(client.id)
      );

      refresh();
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="page-title">Trash</h1>

          <p className="page-subtitle">
            Restore deleted records or permanently remove them.
          </p>
        </div>

        {trash.length > 0 && (
          <button
            className="btn-secondary"
            onClick={emptyTrash}
          >
            <Trash2 size={16} />
            Empty trash
          </button>
        )}
      </div>

      <div className="space-y-3">
        {trash.map((client) => (
          <div
            key={client.id}
            className="card flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between"
          >
            <div>
              <p className="font-medium">
                {client.businessName}
              </p>

              <p className="mt-1 text-sm text-neutral-500">
                {client.email || client.contactPerson || "No contact details"}
              </p>
            </div>

            <div className="flex gap-2">
              <button
                className="btn-secondary"
                onClick={() => restore(client.id)}
              >
                <RotateCcw size={15} />
                Restore
              </button>

              <button
                className="btn-secondary"
                onClick={() => permanentlyDelete(client.id)}
              >
                <Trash2 size={15} />
              </button>
            </div>
          </div>
        ))}

        {trash.length === 0 && (
          <div className="card p-10 text-center text-sm text-neutral-500">
            Trash is empty.
          </div>
        )}
      </div>
    </div>
  );
}

/* ---------------- SETTINGS ---------------- */

export function SettingsPage() {
  const { user, logout } = useAuth();

  function clearDemoData() {
    if (
      confirm(
        "Delete all locally stored demo client records?"
      )
    ) {
      clientService.clearDemoData();
      window.location.reload();
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="page-title">Settings</h1>
        <p className="page-subtitle">
          Your personal workspace preferences.
        </p>
      </div>

      <div className="card p-5">
        <h2 className="font-semibold">
          Account
        </h2>

        <div className="mt-4">
          <label className="text-sm text-neutral-500">
            Email address
          </label>

          <p className="mt-1 break-all font-medium">
            {user?.email || "Not available"}
          </p>
        </div>

        <button
          className="btn-secondary mt-5"
          onClick={logout}
        >
          Sign out
        </button>
      </div>

      <div className="card p-5">
        <h2 className="font-semibold">
          Demo data
        </h2>

        <p className="mt-2 text-sm text-neutral-500">
          This preview stores records in this browser.
          Clear the demo records when needed.
        </p>

        <button
          className="btn-secondary mt-4"
          onClick={clearDemoData}
        >
          Clear demo records
        </button>
      </div>

      <div className="card p-5">
        <h2 className="font-semibold">
          About ClientDesk
        </h2>

        <p className="mt-2 text-sm text-neutral-500">
          ClientDesk is a personal research notebook
          for collecting, organizing, and managing
          client information.
        </p>

        <p className="mt-3 text-xs text-neutral-400">
          Frontend preview version
        </p>
      </div>
    </div>
  );
}

/* ---------------- FORGOT PASSWORD ---------------- */

export function ForgotPasswordPage() {
  const { resetPassword } = useAuth();

  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();

    setError("");
    setLoading(true);

    try {
      await resetPassword(email);
      setSent(true);
    } catch (err: any) {
      setError(err.message || "Unable to send password reset email.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-white px-4">
      <div className="w-full max-w-md">
        <div className="card p-6 sm:p-8">
          <div className="mb-5 flex h-12 w-12 items-center justify-center rounded-xl bg-black text-white">
            <Mail size={22} />
          </div>

          <h1 className="text-xl font-semibold">
            Forgot password?
          </h1>

          <p className="mt-2 text-sm text-neutral-500">
            Enter your email address. We'll send you a link to reset your password.
          </p>

          {sent ? (
            <div className="mt-6 space-y-4">
              <div className="rounded-lg border border-neutral-300 bg-neutral-50 p-4 text-sm text-neutral-800">
                <p className="font-medium text-black">Reset link sent!</p>
                <p className="mt-1 text-xs text-neutral-600">
                  If an account exists for <strong>{email}</strong>, a password reset link has been dispatched. Please check your inbox and spam folder.
                </p>
              </div>

              <Link
                to="/login"
                className="btn-primary flex w-full items-center justify-center"
              >
                Back to Sign in
              </Link>
            </div>
          ) : (
            <>
              {error && (
                <div className="mt-4 rounded-lg border border-neutral-300 bg-neutral-50 p-3 text-sm text-neutral-800">
                  {error}
                </div>
              )}

              <form
                onSubmit={submit}
                className="mt-6 space-y-4"
              >
                <div>
                  <label className="mb-1.5 block text-sm font-medium">
                    Email address
                  </label>
                  <input
                    className="input"
                    type="email"
                    placeholder="you@example.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                  />
                </div>

                <button
                  className="btn-primary w-full"
                  disabled={loading}
                >
                  {loading ? "Sending reset link..." : "Send reset link"}
                </button>
              </form>

              <div className="mt-6 border-t border-neutral-100 pt-5 text-center">
                <Link
                  to="/login"
                  className="text-sm underline underline-offset-4"
                >
                  Back to Sign in
                </Link>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

/* ---------------- RESET PASSWORD ---------------- */

export function ResetPasswordPage() {
  const navigate = useNavigate();

  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");

    if (password.length < 6) {
      setError("Password must be at least 6 characters.");
      return;
    }

    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    if (!supabase) {
      setError("Supabase configuration is required for password update.");
      return;
    }

    setLoading(true);

    try {
      const { error: updateError } = await supabase.auth.updateUser({
        password,
      });

      if (updateError) {
        throw updateError;
      }

      setSuccess(true);
    } catch (err: any) {
      setError(err.message || "Failed to update password. Your reset link may have expired.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-white px-4">
      <div className="w-full max-w-md">
        <div className="card p-6 sm:p-8">
          <div className="mb-5 flex h-12 w-12 items-center justify-center rounded-xl bg-black text-white">
            <KeyRound size={22} />
          </div>

          <h1 className="text-xl font-semibold">
            Set new password
          </h1>

          <p className="mt-2 text-sm text-neutral-500">
            Create a secure password for your ClientDesk account.
          </p>

          {success ? (
            <div className="mt-6 space-y-4">
              <div className="flex items-center gap-2 rounded-lg border border-neutral-300 bg-neutral-50 p-4 text-sm text-neutral-800">
                <CheckCircle2 size={18} className="text-black shrink-0" />
                <span>Password updated successfully! You can now sign in with your new credentials.</span>
              </div>

              <button
                onClick={() => navigate("/login")}
                className="btn-primary w-full"
              >
                Go to Sign in
              </button>
            </div>
          ) : (
            <>
              {error && (
                <div className="mt-4 rounded-lg border border-neutral-300 bg-neutral-50 p-3 text-sm text-neutral-800">
                  {error}
                </div>
              )}

              <form
                onSubmit={submit}
                className="mt-6 space-y-4"
              >
                <div>
                  <label className="mb-1.5 block text-sm font-medium">
                    New password
                  </label>
                  <div className="relative">
                    <input
                      className="input pr-11"
                      type={showPassword ? "text" : "password"}
                      minLength={6}
                      placeholder="At least 6 characters"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      required
                    />
                    <button
                      type="button"
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-neutral-500"
                      onClick={() => setShowPassword(!showPassword)}
                    >
                      {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                    </button>
                  </div>
                </div>

                <div>
                  <label className="mb-1.5 block text-sm font-medium">
                    Confirm new password
                  </label>
                  <input
                    className="input"
                    type={showPassword ? "text" : "password"}
                    minLength={6}
                    placeholder="Repeat new password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    required
                  />
                </div>

                <button
                  className="btn-primary w-full"
                  disabled={loading}
                >
                  {loading ? "Updating password..." : "Update password"}
                </button>
              </form>

              <div className="mt-6 border-t border-neutral-100 pt-5 text-center">
                <Link
                  to="/login"
                  className="text-sm underline underline-offset-4"
                >
                  Back to Sign in
                </Link>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
