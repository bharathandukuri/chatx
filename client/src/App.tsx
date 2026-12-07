import { lazy, Suspense } from "react";
import { Navigate, Route, Routes, useLocation } from "react-router-dom";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import { ProtectedRoute } from "@/components/ProtectedRoute";
import { Spinner } from "@/components/ui/spinner";
import { useRouteFocus } from "@/hooks/use-route-focus";
import { useRouteTitle } from "@/hooks/use-route-title";

const Login = lazy(() => import("@/pages/auth/login"));
const Register = lazy(() => import("@/pages/auth/register"));
const VerifyEmail = lazy(() => import("@/pages/auth/verify-email"));
const VerifyEmailPending = lazy(() => import("@/pages/auth/verify-email-pending"));
const ForgotPassword = lazy(() => import("@/pages/auth/forgot-password"));
const ResetPassword = lazy(() => import("@/pages/auth/reset-password"));
const VerifyEmailChange = lazy(() => import("@/pages/auth/verify-email-change"));

const Dashboard = lazy(() => import("@/pages/dashboard/dashboard"));
const CompleteProfile = lazy(() => import("@/pages/complete-profile"));

const SettingsLayout = lazy(() => import("@/pages/settings/layout"));
const SettingsIndexPage = lazy(() => import("@/pages/settings/index"));
const SettingsProfilePage = lazy(() => import("@/pages/settings/profile"));
const SettingsSessionsPage = lazy(() => import("@/pages/settings/sessions"));
const SettingsAccountPage = lazy(() => import("@/pages/settings/account"));
const SettingsNotificationsPage = lazy(
  () => import("@/pages/settings/notifications")
);
const SettingsAppearancePage = lazy(() => import("@/pages/settings/appearance"));
const SettingsPrivacySecurityPage = lazy(
  () => import("@/pages/settings/security")
);
const SettingsBlockedPage = lazy(() => import("@/pages/settings/blocked"));

const TermsOfService = lazy(() => import("@/pages/legal/terms-of-service"));
const PrivacyPolicy = lazy(() => import("@/pages/legal/privacy-policy"));
const NotFoundPage = lazy(() => import("@/pages/not-found"));

function RouteLoadingFallback() {
  return (
    <div
      role="status"
      aria-label="Loading page"
      className="flex min-h-[100dvh] items-center justify-center bg-background"
    >
      <Spinner className="h-8 w-8 text-primary" />
    </div>
  );
}

function LegacyVerifyEmailRedirect() {
  const { search } = useLocation();
  return <Navigate to={{ pathname: "/auth/verify-email", search }} replace />;
}

export function App() {
  useRouteFocus();
  useRouteTitle();
  const location = useLocation();

  return (
    <ErrorBoundary level="route" resetKey={location.pathname}>
      <Suspense fallback={<RouteLoadingFallback />}>
        <Routes>
          <Route path="/auth/login" element={<Login />} />
          <Route path="/auth/register" element={<Register />} />
          <Route path="/auth/verify-email" element={<VerifyEmail />} />
          <Route
            path="/auth/verify-email-pending"
            element={<VerifyEmailPending />}
          />
          <Route path="/auth/forgot-password" element={<ForgotPassword />} />
          <Route path="/auth/reset-password" element={<ResetPassword />} />
          <Route
            path="/auth/verify-email-change"
            element={<VerifyEmailChange />}
          />
          <Route path="/terms" element={<TermsOfService />} />
          <Route path="/privacy" element={<PrivacyPolicy />} />

          <Route element={<ProtectedRoute />}>
            <Route path="/" element={<Navigate to="/chat" replace />} />
            <Route path="/chat" element={<Dashboard />} />
            <Route path="/chat/:conversationId" element={<Dashboard />} />
            <Route path="/complete-profile" element={<CompleteProfile />} />

            <Route path="/settings" element={<SettingsLayout />}>
              <Route index element={<SettingsIndexPage />} />
              <Route path="profile" element={<SettingsProfilePage />} />
              <Route path="sessions" element={<SettingsSessionsPage />} />
              <Route path="account" element={<SettingsAccountPage />} />
              <Route
                path="notifications"
                element={<SettingsNotificationsPage />}
              />
              <Route path="appearance" element={<SettingsAppearancePage />} />
              <Route path="security" element={<SettingsPrivacySecurityPage />} />
              <Route path="blocked" element={<SettingsBlockedPage />} />
            </Route>
          </Route>

          <Route path="/verify-email" element={<LegacyVerifyEmailRedirect />} />
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </Suspense>
    </ErrorBoundary>
  );
}

export default App;
