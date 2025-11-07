import { Route, Routes, Navigate } from "react-router-dom";
import { useAuth } from "@src/hooks/useAuth";
import { ProtectedRoute } from "../components/ProtectedRoute";
import App from "../App";
import LoginPage from "@src/pages/LoginPage";
import LandingPage from "@src/pages/LandingPage";
import type { ReactNode } from "react";
import { LoadingSpinner } from "@src/components/LoadingSpinner";
import DashboardPage from "@src/pages/DashboardPage";
import { Component1 } from "@src/components/Component1";
import { Component2 } from "@src/components/Component2";
import { Component3 } from "@src/components/Component3";

/**
 * PublicRoute - redirects authenticated users to /dashboard
 * Shows a loading state while auth is resolving.
 */
function PublicRoute({ children }: { children: ReactNode }) {
  const { session, loading } = useAuth();
  if (loading) return <LoadingSpinner />;
  if (session) return <Navigate to="/dashboard" replace />;
  return children;
}

/**
 * CatchAll - redirect based on auth state (authenticated -> /dashboard, else -> /)
 */
function CatchAll() {
  const { session, loading } = useAuth();
  if (loading) return <LoadingSpinner />;
  return <Navigate to={session ? "/dashboard" : "/"} replace />;
}

export const AppRouter = () => {
  return (
    <Routes>
      {/* Public Routes - no layout wrapper */}
      <Route path="/" element={<LandingPage />} />
      <Route
        path="/login"
        element={
          <PublicRoute>
            <LoginPage />
          </PublicRoute>
        }
      />

      {/* Protected Routes - wrapped in App layout */}
      <Route
        element={
          <ProtectedRoute>
            <App />
          </ProtectedRoute>
        }
      >
        <Route path="/dashboard" element={<DashboardPage />} />
        <Route path="/link-1" element={<Component1 />} />
        <Route path="/link-2" element={<Component2 />} />
        <Route path="/link-3" element={<Component3 />} />
      </Route>

      {/* Catch-all: redirect based on auth */}
      <Route path="*" element={<CatchAll />} />
    </Routes>
  );
};
