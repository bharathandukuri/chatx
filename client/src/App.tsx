import { Navigate, Route, Routes, useLocation } from "react-router-dom";
import { useRouteFocus } from "@/hooks/use-route-focus";
import Login from "@/pages/auth/login";
import Register from "@/pages/auth/register";
import VerifyEmail from "@/pages/auth/verify-email";
import VerifyEmailPending from "@/pages/auth/verify-email-pending";
import ForgotPassword from "@/pages/auth/forgot-password";
import ResetPassword from "@/pages/auth/reset-password";
import VerifyEmailChange from "@/pages/auth/verify-email-change";
import Dashboard from "@/pages/dashboard/dashboard";
import CompleteProfile from "@/pages/complete-profile";
import SettingsLayout from "@/pages/settings/layout";
import SettingsIndexPage from "@/pages/settings/index";
import SettingsProfilePage from "@/pages/settings/profile";
import SettingsSessionsPage from "@/pages/settings/sessions";
import SettingsAccountPage from "@/pages/settings/account";
import SettingsNotificationsPage from "@/pages/settings/notifications";
import SettingsAppearancePage from "@/pages/settings/appearance";
import SettingsPrivacySecurityPage from "@/pages/settings/security";
import SettingsBlockedPage from "@/pages/settings/blocked";
import TermsOfService from "@/pages/legal/terms-of-service";
import PrivacyPolicy from "@/pages/legal/privacy-policy";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import { ProtectedRoute } from "@/components/ProtectedRoute";
import NotFoundPage from "@/pages/not-found";

function LegacyVerifyEmailRedirect() {
  const { search } = useLocation();
  return <Navigate to={{ pathname: "/auth/verify-email", search }} replace />;
}

export function App() {
  useRouteFocus();
  const location = useLocation();
  return (
    <ErrorBoundary level="route" resetKey={location.pathname}>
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
          <Route path="notifications" element={<SettingsNotificationsPage />} />
          <Route path="appearance" element={<SettingsAppearancePage />} />
          <Route path="security" element={<SettingsPrivacySecurityPage />} />
          <Route path="blocked" element={<SettingsBlockedPage />} />
        </Route>
      </Route>

      <Route path="/verify-email" element={<LegacyVerifyEmailRedirect />} />
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
    </ErrorBoundary>
  );
}

export default App;
