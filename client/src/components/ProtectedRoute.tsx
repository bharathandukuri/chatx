import useAuth from "@/context/auth.context"
import { useGetMe } from "@/api/hooks/user"
import { Navigate, Outlet, useLocation } from "react-router-dom"
import { Spinner } from "@/components/ui/spinner"

export function ProtectedRoute() {
  const { isAuthenticated, authLoading } = useAuth()
  const location = useLocation()

  const { data: meData, isLoading: meLoading } = useGetMe()

  if (authLoading || (isAuthenticated && meLoading)) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <Spinner className="h-10 w-10" />
      </div>
    )
  }

  if (!isAuthenticated) {
    return <Navigate to="/auth/login" replace />
  }

  const isProfileComplete = meData?.data?.isProfileComplete ?? false
  const onCompleteProfilePage = location.pathname === "/complete-profile"

  if (!isProfileComplete && !onCompleteProfilePage) {
    return <Navigate to="/complete-profile" replace />
  }

  if (isProfileComplete && onCompleteProfilePage) {
    return <Navigate to="/" replace />
  }

  return <Outlet />
}
