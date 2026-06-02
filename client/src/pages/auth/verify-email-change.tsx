import { useEffect } from "react"
import { useNavigate, useSearchParams, Link } from "react-router-dom"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Spinner } from "@/components/ui/spinner"
import { CheckCircle, MessageSquare, XCircle } from "lucide-react"
import { useVerifyEmailChange } from "@/api/hooks/auth"
import { toast } from "sonner"
import useAuth from "@/context/auth.context"

export default function VerifyEmailChangePage() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const token = searchParams.get("token") ?? ""
  const { isLoading, isSuccess, isError, error } = useVerifyEmailChange(token)
  const { isAuthenticated } = useAuth()

  useEffect(() => {
    if (isSuccess) {
      toast.success("Email address updated successfully!")
    }
  }, [isSuccess])

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-background px-4">
      <div className="pointer-events-none absolute inset-0">
        <div className="absolute -top-40 left-1/2 h-125 w-125 -translate-x-1/2 rounded-full bg-primary/10 blur-[120px]" />
      </div>

      <div className="relative w-full max-w-md">
        <div className="mb-8 flex flex-col items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-primary shadow-lg shadow-primary/30">
            <MessageSquare className="h-6 w-6 text-primary-foreground" />
          </div>
          <span className="text-2xl font-bold tracking-tight">ChatX</span>
        </div>

        <Card className="border-border/50 bg-card/80 text-center shadow-2xl backdrop-blur-sm">
          <CardHeader className="pb-3">
            {!token && (
              <>
                <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-full bg-destructive/10">
                  <XCircle className="h-7 w-7 text-destructive" />
                </div>
                <CardTitle className="text-xl">Invalid Link</CardTitle>
                <CardDescription>
                  This verification link is invalid or missing a token.
                </CardDescription>
              </>
            )}
            {token && isLoading && (
              <>
                <Spinner className="mx-auto mb-3 h-10 w-10" />
                <CardTitle className="text-xl">Verifying your new email…</CardTitle>
                <CardDescription>Please wait a moment.</CardDescription>
              </>
            )}
            {token && isSuccess && (
              <>
                <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-full bg-emerald-500/10">
                  <CheckCircle className="h-7 w-7 text-emerald-500" />
                </div>
                <CardTitle className="text-xl">Email Updated!</CardTitle>
                <CardDescription>
                  Your new email address has been verified and successfully updated.
                </CardDescription>
              </>
            )}
            {token && isError && (
              <>
                <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-full bg-destructive/10">
                  <XCircle className="h-7 w-7 text-destructive" />
                </div>
                <CardTitle className="text-xl">Verification Failed</CardTitle>
                <CardDescription>
                  {error?.response?.data?.message ??
                    "The link may have expired or already been used."}
                </CardDescription>
              </>
            )}
          </CardHeader>

          <CardContent className="space-y-3">
            {(!token || isError) && (
              <Link to={isAuthenticated ? "/" : "/auth/login"}>
                <Button variant="outline" className="w-full">
                  {isAuthenticated ? "Go to Dashboard" : "Back to Login"}
                </Button>
              </Link>
            )}
            {isSuccess && (
              <Button
                className="w-full shadow-md shadow-primary/20"
                onClick={() => navigate(isAuthenticated ? "/settings/account" : "/auth/login")}
              >
                {isAuthenticated ? "Go to Account Settings" : "Go to Login"}
              </Button>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
