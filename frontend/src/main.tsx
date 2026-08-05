import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import "./index.css";
import { AuthProvider } from "./context/AuthProvider.tsx";
import { AppRouter } from "./router/router.tsx";
import { ThemeProvider } from "./context/ThemeProvider.tsx";
import { ErrorBoundary } from "./components/ErrorBoundary.tsx";

// Two boundaries, deliberately. This outer one is the last resort: it catches failures in
// the providers themselves, which the router-level boundary sits below and cannot see.
// The inner one (in AppRouter) is keyed by route so a crashing page keeps the app chrome
// and recovers on navigation.
createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <ErrorBoundary>
      <ThemeProvider>
        <AuthProvider>
          <BrowserRouter>
            <AppRouter />
          </BrowserRouter>
        </AuthProvider>
      </ThemeProvider>
    </ErrorBoundary>
  </StrictMode>,
);
