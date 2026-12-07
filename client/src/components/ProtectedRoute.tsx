import useAuth from "@/context/auth.context";
import { useGetMe } from "@/api/hooks/user";
import { Navigate, Outlet, useLocation } from "react-router-dom";
import { ConnectionBanner } from "@/components/ConnectionBanner";
import { Spinner } from "@/components/ui/spinner";

export function ProtectedRoute() {
  const { isAuthenticated, authLoading } = useAuth();
  const location = useLocation();

  const { data: meData, isLoading: meLoading, isError: meError } = useGetMe();

  if (authLoading || (isAuthenticated && meLoading)) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <Spinner className="h-10 w-10" />
      </div>
    );
  }

  if (!isAuthenticated) {
    const requestedPath = `${location.pathname}${location.search}${location.hash}`;
    const state =
      requestedPath && !requestedPath.startsWith("/auth")
        ? { from: requestedPath }
        : undefined;
    return <Navigate to="/auth/login" state={state} replace />;
  }

  // Keep user on current route on transient /user/me errors instead of misrouting to profile completion
  if (meError || !meData?.data) {
    return (
      <div className="flex h-dvh flex-col overflow-hidden bg-background">
        <ConnectionBanner />
        <div className="min-h-0 flex-1 overflow-y-auto">
          <Outlet />
        </div>
      </div>
    );
  }

  const isProfileComplete = meData.data.isProfileComplete;
  const onCompleteProfilePage = location.pathname === "/complete-profile";

  if (!isProfileComplete && !onCompleteProfilePage) {
    return <Navigate to="/complete-profile" replace />;
  }

  if (isProfileComplete && onCompleteProfilePage) {
    return <Navigate to="/chat" replace />;
  }

  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-background">
      <ConnectionBanner />
      <div className="min-h-0 flex-1 overflow-y-auto">
        <Outlet />
      </div>
    </div>
  );
}
