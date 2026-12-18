import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Eye, EyeOff, NotebookPen } from "lucide-react";
import { useAuth } from "../context/AuthContext";

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      await login(email, password);
      navigate("/");
    } catch (err: any) {
      setError(err.message || "Invalid email or password.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-white px-4">
      <div className="w-full max-w-md">
        <div className="mb-8 text-center">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-black text-white">
            <NotebookPen size={22} />
          </div>

          <h1 className="text-2xl font-semibold tracking-tight">
            ClientDesk
          </h1>

          <p className="mt-2 text-sm text-neutral-500">
            Your personal client research notebook.
          </p>
        </div>

        <div className="card p-6 sm:p-8">
          <h2 className="text-xl font-semibold">
            Welcome back
          </h2>

          <p className="mt-1 text-sm text-neutral-500">
            Sign in to your personal workspace.
          </p>

          {error && (
            <div className="mt-4 rounded-lg border border-neutral-300 bg-neutral-50 p-3 text-sm text-neutral-800">
              {error}
            </div>
          )}

          <form
            onSubmit={handleSubmit}
            className="mt-6 space-y-4"
          >
            <div>
              <label className="mb-1.5 block text-sm font-medium">
                Email address
              </label>

              <input
                type="email"
                className="input"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>

            <div>
              <label className="mb-1.5 block text-sm font-medium">
                Password
              </label>

              <div className="relative">
                <input
                  type={showPassword ? "text" : "password"}
                  className="input pr-11"
                  placeholder="Enter your password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />

                <button
                  type="button"
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-neutral-500"
                  onClick={() => setShowPassword(!showPassword)}
                >
                  {showPassword ? (
                    <EyeOff size={18} />
                  ) : (
                    <Eye size={18} />
                  )}
                </button>
              </div>
            </div>

            <div className="text-right">
              <Link
                to="/forgot-password"
                className="text-sm underline underline-offset-4"
              >
                Forgot password?
              </Link>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="btn-primary w-full"
            >
              {loading ? "Signing in..." : "Sign in"}
            </button>
          </form>

          <div className="mt-6 border-t border-neutral-100 pt-5 text-center text-sm text-neutral-500">
            Don't have an account?{" "}
            <Link
              to="/signup"
              className="font-medium text-black underline underline-offset-4"
            >
              Create account
            </Link>
          </div>

          <div className="mt-3 text-center text-xs text-muted">
            <Link to="/admin/login" className="underline underline-offset-4">
              Admin login
            </Link>
          </div>
        </div>

        <p className="mt-6 text-center text-xs text-neutral-400">
          Personal workspace · Private client records
        </p>
      </div>
    </div>
  );
}
