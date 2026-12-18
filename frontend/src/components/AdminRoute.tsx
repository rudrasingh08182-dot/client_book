import { Navigate } from "react-router-dom";
import { useAdminAuth } from "../context/AdminAuthContext";

/** Frontend guard only. Real protection = backend require_admin + database RLS. */
export default function AdminRoute({ children }: { children: React.ReactNode }) {
  const { admin, loading } = useAdminAuth();

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <div className="h-6 w-6 animate-spin rounded-full border-2 border-black border-t-transparent" />
      </div>
    );
  }

  if (!admin) return <Navigate to="/admin/login" replace />;
  return <>{children}</>;
}
