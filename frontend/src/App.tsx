
import { type ReactNode } from "react";
import { Routes, Route, Navigate, Outlet } from "react-router-dom";

import { AuthProvider } from "./context/AuthContext";
import { AdminAuthProvider } from "./context/AdminAuthContext";

import ProtectedRoute from "./components/ProtectedRoute";
import AdminRoute from "./components/AdminRoute";
import AppLayout from "./layouts/AppLayout";

import Login from "./pages/Login";
import Signup from "./pages/Signup";
import Dashboard from "./pages/Dashboard";
import ClientsPage from "./pages/ClientsPage";
import ImportLeadsPage from "./pages/ImportLeadsPage";
import AdminLogin from "./pages/admin/AdminLogin";
import AdminDashboard from "./pages/admin/AdminDashboard";

import {
  FollowUpsPage,
  RejectedPage,
  ArchivedPage,
  ResetPasswordPage,
  TrashPage,
  SettingsPage,
  ForgotPasswordPage,
} from "./pages/OtherPages";

// Protected layout for all authenticated pages
function PrivateLayout({ children }: { children: ReactNode }) {
  return (
    <ProtectedRoute>
      <AppLayout>{children}</AppLayout>
    </ProtectedRoute>
  );
}

// Admin area has its own, separate auth provider (own session; executive login untouched)
function AdminShell() {
  return (
    <AdminAuthProvider>
      <Outlet />
    </AdminAuthProvider>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <Routes>
        {/* Public Routes */}
        <Route path="/login" element={<Login />} />
        <Route path="/signup" element={<Signup />} />

        <Route
          path="/forgot-password"
          element={<ForgotPasswordPage />}
        />

        <Route
          path="/reset-password"
          element={<ResetPasswordPage />}
        />

        {/* Protected Routes */}
        <Route
          path="/"
          element={
            <PrivateLayout>
              <Dashboard />
            </PrivateLayout>
          }
        />

        <Route
          path="/clients"
          element={
            <PrivateLayout>
              <ClientsPage />
            </PrivateLayout>
          }
        />

        <Route
          path="/follow-ups"
          element={
            <PrivateLayout>
              <FollowUpsPage />
            </PrivateLayout>
          }
        />

        <Route
          path="/rejected"
          element={
            <PrivateLayout>
              <RejectedPage />
            </PrivateLayout>
          }
        />

        <Route
          path="/archived"
          element={
            <PrivateLayout>
              <ArchivedPage />
            </PrivateLayout>
          }
        />

        <Route
          path="/trash"
          element={
            <PrivateLayout>
              <TrashPage />
            </PrivateLayout>
          }
        />

        <Route
          path="/settings"
          element={
            <PrivateLayout>
              <SettingsPage />
            </PrivateLayout>
          }
        />

        <Route
          path="/import"
          element={
            <PrivateLayout>
              <ImportLeadsPage />
            </PrivateLayout>
          }
        />

        {/* Admin area (no registration route exists) */}
        <Route element={<AdminShell />}>
          <Route path="/admin/login" element={<AdminLogin />} />
          <Route
            path="/admin"
            element={
              <AdminRoute>
                <AdminDashboard />
              </AdminRoute>
            }
          />
          <Route path="/admin/*" element={<Navigate to="/admin" replace />} />
        </Route>

        {/* Redirect unknown routes */}
        <Route
          path="*"
          element={<Navigate to="/" replace />}
        />
      </Routes>
    </AuthProvider>
  );
}
