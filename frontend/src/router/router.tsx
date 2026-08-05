import { lazy, Suspense } from "react";
import { Route, Routes, Navigate, useLocation } from "react-router-dom";
import { useAuth } from "@src/hooks/useAuth";
import { ProtectedRoute } from "../components/ProtectedRoute";
import { ErrorBoundary } from "../components/ErrorBoundary";
import App from "../App";
import type { ReactNode } from "react";
import { LoadingSpinner } from "@src/components/LoadingSpinner";

// Route-level code splitting. Each page ships in its own chunk, so the first heavy
// dependency a project adds (charts, maps, an editor) lands off the initial bundle by
// default. Retrofitting this later means auditing every route and CSS side-effect import by
// hand; starting lazy costs nothing.
//
// `App` is imported eagerly on purpose: it is the layout shell that wraps the lazy pages,
// so splitting it would only add a waterfall.
const LandingPage = lazy(() => import("@src/pages/LandingPage"));
const LoginPage = lazy(() => import("@src/pages/LoginPage"));
const DashboardPage = lazy(() => import("@src/pages/DashboardPage"));
const Component1 = lazy(() =>
  import("@src/components/Component1").then((m) => ({ default: m.Component1 })),
);
const Component2 = lazy(() =>
  import("@src/components/Component2").then((m) => ({ default: m.Component2 })),
);
const Component3 = lazy(() =>
  import("@src/components/Component3").then((m) => ({ default: m.Component3 })),
);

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
  // Keyed by pathname so a crashed page clears itself on navigation rather than wedging
  // the app until a reload.
  const { pathname } = useLocation();

  return (
    <ErrorBoundary resetKey={pathname}>
      <Suspense fallback={<LoadingSpinner />}>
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
      </Suspense>
    </ErrorBoundary>
  );
};
