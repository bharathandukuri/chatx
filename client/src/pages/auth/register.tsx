import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { AuthLayoutShell } from "@/components/auth/AuthLayoutShell";
import { RegisterForm } from "@/components/auth/RegisterForm";

export default function RegisterPage() {
  const navigate = useNavigate();
  const [announcement, setAnnouncement] = useState<string | null>(null);

  const handleSuccess = (email: string) => {
    navigate("/auth/verify-email-pending", {
      state: { email },
    });
  };

  return (
    <AuthLayoutShell
      announcement={announcement}
      cardClassName="rounded-3xl gap-5 py-5"
    >
      <RegisterForm onSuccess={handleSuccess} onAnnouncement={setAnnouncement} />
    </AuthLayoutShell>
  );
}
