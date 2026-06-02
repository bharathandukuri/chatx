import { Card } from "@/components/ui/card";
import { MessageSquare } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { RegisterForm } from "@/components/auth/RegisterForm";

export default function RegisterPage() {
  const navigate = useNavigate();

  const handleSuccess = (email: string) => {
    navigate(`/auth/verify-email-pending?email=${encodeURIComponent(email)}`);
  };

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-background px-4">
      <div className="pointer-events-none absolute inset-0">
        <div className="absolute -top-40 left-1/2 h-125 w-125 -translate-x-1/2 rounded-full bg-primary/10 blur-[120px]" />
        <div className="absolute bottom-0 left-0 h-72 w-72 rounded-full bg-primary/8 blur-[100px]" />
        <div className="absolute top-1/2 right-0 h-72 w-72 rounded-full bg-violet-500/6 blur-[100px]" />
      </div>

      <div className="relative w-full max-w-md">
        <div className="mb-8 flex flex-col items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-primary shadow-lg shadow-primary/30">
            <MessageSquare className="h-6 w-6 text-primary-foreground" />
          </div>
          <span className="text-2xl font-bold tracking-tight">ChatX</span>
        </div>

        <Card className="border-border/50 bg-card/80 shadow-2xl backdrop-blur-sm">
          <RegisterForm onSuccess={handleSuccess} />
        </Card>
      </div>
    </div>
  );
}
