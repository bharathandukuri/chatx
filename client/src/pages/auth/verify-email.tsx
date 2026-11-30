import { useEffect, useRef, useState } from "react"
import { useNavigate, useSearchParams, Link } from "react-router-dom"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Spinner } from "@/components/ui/spinner"
import { CheckCircle, Clock, MessageSquare, RefreshCw, XCircle } from "lucide-react"
import { useResendVerification, useVerifyEmail } from "@/api/hooks/auth"
import { RESPONSE_CODE } from "@/types/api"
import { toast } from "sonner"

export default function VerifyEmailPage() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const token = searchParams.get("token") ?? ""

  const triggeredTokenRef = useRef<string | null>(null)
  const [resendEmail, setResendEmail] = useState("")

  const {
    mutate: verifyEmail,
    isSuccess,
    isError,
    error,
    data,
  } = useVerifyEmail()
  const { mutate: resend, isPending: isResending } = useResendVerification()

  useEffect(() => {
    if (!token || triggeredTokenRef.current === token) return
    triggeredTokenRef.current = token
    verifyEmail(token, {
      onSuccess: (res) => {
        toast.success(res.message ?? "Email verified successfully!")
      },
    })
  }, [token, verifyEmail])

  const errorCode = error?.response?.data?.code
  const isExpiredToken = errorCode === RESPONSE_CODE.VERIFICATION_TOKEN_EXPIRED
  const isVerifying = Boolean(token) && !isSuccess && !isError

  const handleResend = (e: React.FormEvent) => {
    e.preventDefault()
    const target = resendEmail.trim()
    if (!target) {
      toast.error("Please enter your email address.")
      return
    }
    resend(target, {
      onSuccess: (res) => {
        toast.success(res.message ?? "Verification email resent!")
        navigate(`/auth/verify-email-pending?email=${encodeURIComponent(target)}`)
      },
      onError: (err) => {
        toast.error(err.response?.data?.message ?? "Failed to resend email")
      },
    })
  }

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
            {isVerifying && (
              <>
                <Spinner className="mx-auto mb-3 h-10 w-10" />
                <CardTitle className="text-xl">Verifying your email…</CardTitle>
                <CardDescription>Please wait a moment.</CardDescription>
              </>
            )}
            {token && isSuccess && (
              <>
                <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-full bg-emerald-500/10">
                  <CheckCircle className="h-7 w-7 text-emerald-500" />
                </div>
                <CardTitle className="text-xl">
                  {data?.data?.alreadyVerified ? "Already Verified" : "Email Verified!"}
                </CardTitle>
                <CardDescription>
                  {data?.data?.alreadyVerified
                    ? "Your email is already verified. You can sign in."
                    : "Your email has been verified. You can now sign in."}
                </CardDescription>
              </>
            )}
            {token && isError && isExpiredToken && (
              <>
                <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-full bg-amber-500/10">
                  <Clock className="h-7 w-7 text-amber-500" />
                </div>
                <CardTitle className="text-xl">Verification Link Expired</CardTitle>
                <CardDescription>
                  Your verification link has expired. Enter your email below to receive a fresh link.
                </CardDescription>
              </>
            )}
            {token && isError && !isExpiredToken && (
              <>
                <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-full bg-destructive/10">
                  <XCircle className="h-7 w-7 text-destructive" />
                </div>
                <CardTitle className="text-xl">Verification Failed</CardTitle>
                <CardDescription>
                  {error?.response?.data?.message ??
                    "This verification link is invalid or has already been replaced."}
                </CardDescription>
              </>
            )}
          </CardHeader>

          <CardContent className="space-y-3">
            {token && isError && isExpiredToken && (
              <form onSubmit={handleResend} className="space-y-2.5 text-left">
                <Input
                  type="email"
                  required
                  placeholder="Enter your email address"
                  value={resendEmail}
                  onChange={(e) => setResendEmail(e.target.value)}
                  disabled={isResending}
                />
                <Button type="submit" className="w-full gap-2" disabled={isResending}>
                  {isResending ? (
                    <Spinner />
                  ) : (
                    <>
                      <RefreshCw className="h-4 w-4" /> Send New Verification Link
                    </>
                  )}
                </Button>
              </form>
            )}

            {(!token || isError) && (
              <Button variant="outline" className="w-full" asChild>
                <Link to="/auth/login">Back to Login</Link>
              </Button>
            )}
            {isSuccess && (
              <Button
                className="w-full shadow-md shadow-primary/20"
                onClick={() => navigate("/auth/login")}
              >
                Go to Login
              </Button>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
