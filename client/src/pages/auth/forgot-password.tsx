import { useState } from "react";
import { AuthLayoutShell } from "@/components/auth/AuthLayoutShell";
import { ForgotPasswordForm } from "@/components/auth/ForgotPasswordForm";

export default function ForgotPasswordPage() {
  const [announcement, setAnnouncement] = useState<string | null>(null);

  return (
    <AuthLayoutShell announcement={announcement}>
      <ForgotPasswordForm onAnnouncement={setAnnouncement} />
    </AuthLayoutShell>
  );
}
