import { useSearchParams, Link } from "react-router-dom"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { MailOpen, MessageSquare, RefreshCw } from "lucide-react"
import { useResendVerification } from "@/api/hooks/auth"
import { toast } from "sonner"
import { Spinner } from "@/components/ui/spinner"

export default function VerifyEmailPendingPage() {
  const [searchParams] = useSearchParams()
  const email = searchParams.get("email") ?? ""
  const { mutate: resend, isPending } = useResendVerification()

  const handleResend = () => {
    if (!email) {
      toast.error("No email address found. Please register again.")
      return
    }
    resend(email, {
      onSuccess: (data) =>
        toast.success(data.message ?? "Verification email resent!"),
      onError: (err) =>
        toast.error(err.response?.data?.message ?? "Failed to resend email"),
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
            <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-full bg-primary/10">
              <MailOpen className="h-7 w-7 text-primary" />
            </div>
            <CardTitle className="text-xl font-semibold">
              Check your inbox
            </CardTitle>
            <CardDescription>
              We sent a verification link to{" "}
              <span className="font-medium text-foreground">
                {email || "your email"}
              </span>
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <Button
              className="w-full"
              variant="outline"
              onClick={handleResend}
              disabled={isPending}
            >
              {isPending ? (
                <Spinner />
              ) : (
                <>
                  <RefreshCw className="h-4 w-4" /> Resend verification email
                </>
              )}
            </Button>
            <p className="text-sm text-muted-foreground">
              Already verified?{" "}
              <Link to="/auth/login">
                <Button
                  variant="link"
                  className="h-auto p-0 text-sm font-medium text-primary"
                >
                  Sign in
                </Button>
              </Link>
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
