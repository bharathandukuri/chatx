import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useStore } from "@tanstack/react-form";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { FieldGroup } from "@/components/ui/field";
import { Spinner } from "@/components/ui/spinner";
import { useAppForm } from "@/components/form/hooks";
import { AuthLayoutShell } from "@/components/auth/AuthLayoutShell";
import {
  useCheckUsername,
  useCompleteProfile,
  useGetMe,
} from "@/api/hooks/user";
import { getAuthErrorMessage } from "@/lib/auth-feedback";
import { getAvatarUrl } from "@/lib/chat-utils";
import { normalizeStoredDobToYmd } from "@/lib/dob";
import {
  completeProfileSchema,
  type CompleteProfileSchemaType,
} from "@/schema/user.schema";
import {
  AlertCircle,
  AtSign,
  Camera,
  CheckCircle2,
  Sparkles,
  User,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";

const USERNAME_PATTERN = /^[a-zA-Z0-9_]{3,20}$/;

export default function CompleteProfilePage() {
  const navigate = useNavigate();
  const { data: userData } = useGetMe();
  const { mutateAsync: completeProfile } = useCompleteProfile();

  const [formError, setFormError] = useState<string | null>(null);
  const [announcement, setAnnouncement] = useState<string | null>(null);

  const user = userData?.data?.user;

  const form = useAppForm({
    defaultValues: {
      name: user?.name || "",
      username: user?.username || "",
      dob: normalizeStoredDobToYmd(user?.dob),
      avatar: getAvatarUrl(user?.avatar) || null,
    } satisfies CompleteProfileSchemaType as CompleteProfileSchemaType,

    validators: {
      onChange: completeProfileSchema,
      onBlur: completeProfileSchema,
      onSubmit: completeProfileSchema,
    },

    onSubmit: async ({ value }) => {
      setFormError(null);
      const formData = new FormData();
      formData.append("name", value.name.trim());
      formData.append("username", value.username.trim());
      formData.append("dob", value.dob.trim());
      if (value.avatar instanceof File) {
        formData.append("avatar", value.avatar);
      } else if (value.avatar === null) {
        formData.append("removeAvatar", "true");
      }

      try {
        await completeProfile(formData);
        toast.success("Profile completed! Welcome to ChatX.");
        navigate("/", { replace: true });
      } catch (err) {
        const msg = getAuthErrorMessage(err, "Failed to save profile details.");
        setFormError(msg);
        setAnnouncement(msg);
      }
    },
  });

  const usernameInput = useStore(form.store, (s) => s.values.username ?? "");
  const trimmedUsername = usernameInput.trim();
  const [debouncedUsername, setDebouncedUsername] = useState(trimmedUsername);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedUsername(trimmedUsername);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [trimmedUsername]);

  const currentUsername = user?.username?.trim() ?? "";
  const isOwnUsername =
    Boolean(currentUsername) &&
    trimmedUsername.toLowerCase() === currentUsername.toLowerCase();
  const isFormatValid = USERNAME_PATTERN.test(trimmedUsername);
  const isDebouncedFormatValid = USERNAME_PATTERN.test(debouncedUsername);
  const isDebouncePending = trimmedUsername !== debouncedUsername;

  const queryUsername =
    isDebouncedFormatValid && !isOwnUsername ? debouncedUsername : "";
  const { data: usernameCheck, isFetching: checkingUsername } =
    useCheckUsername(queryUsername);

  const usernameAvailable =
    isOwnUsername || Boolean(usernameCheck?.data?.available);
  const showAvailabilityStatus =
    isFormatValid &&
    !isOwnUsername &&
    !isDebouncePending &&
    !checkingUsername &&
    usernameCheck?.data !== undefined;

  return (
    <AuthLayoutShell
      announcement={announcement}
      tagline="Set up your display name, handle, and photo so friends recognize you right away."
    >
      <CardHeader className="space-y-2 pb-4 text-left">
        <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
          <Sparkles className="h-5 w-5" />
        </div>
        <CardTitle className="font-heading text-2xl font-bold tracking-tight">
          Complete your profile
        </CardTitle>
        <CardDescription>
          A few quick details before you join the conversation.
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-5">
        {formError && (
          <Alert variant="destructive" className="border-destructive/40 bg-destructive/5">
            <AlertCircle className="h-4 w-4" />
            <AlertTitle>Couldn&apos;t save profile</AlertTitle>
            <AlertDescription>{formError}</AlertDescription>
          </Alert>
        )}

        <form.AppForm>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              form.handleSubmit();
            }}
            className="space-y-5"
          >
            <FieldGroup className="gap-4">
              <div className="flex flex-col items-center gap-2 pb-1">
                <form.AppField name="avatar">
                  {(field) => (
                    <field.Image
                      label="Profile Photo"
                      circular
                      aspect={1}
                      size="lg"
                      align="center"
                      showHelperText
                      helperText="Click to upload and crop your avatar"
                      placeholder={<Camera className="h-7 w-7 opacity-40" />}
                    />
                  )}
                </form.AppField>
              </div>

              <form.AppField
                name="name"
                children={(field) => (
                  <field.Input
                    label="Full Name"
                    autoComplete="name"
                    icon={User}
                    placeholder="Your display name"
                  />
                )}
              />

              <form.AppField name="username">
                {(field) => (
                  <div className="space-y-1.5">
                    <field.Input
                      label="Username"
                      autoComplete="username"
                      maxLength={20}
                      icon={AtSign}
                      placeholder="your_handle"
                    />
                    <div className="flex min-h-4 items-center justify-between px-1 text-xs">
                      <div>
                        {(checkingUsername || (isFormatValid && !isOwnUsername && isDebouncePending)) && (
                          <span className="inline-flex items-center gap-1.5 text-muted-foreground">
                            <Spinner className="h-3 w-3" /> Checking availability…
                          </span>
                        )}
                        {showAvailabilityStatus && (
                          <span
                            className={
                              usernameAvailable
                                ? "inline-flex items-center gap-1 font-medium text-emerald-600 dark:text-emerald-400"
                                : "inline-flex items-center gap-1 font-medium text-destructive"
                            }
                          >
                            {usernameAvailable ? (
                              <>
                                <CheckCircle2 className="h-3.5 w-3.5" /> Available
                              </>
                            ) : (
                              <>
                                <XCircle className="h-3.5 w-3.5" />
                                {usernameCheck?.data?.reason ??
                                  "Username is already taken"}
                              </>
                            )}
                          </span>
                        )}
                      </div>
                      <span className="tabular-nums text-muted-foreground">
                        {trimmedUsername.length}/20
                      </span>
                    </div>
                  </div>
                )}
              </form.AppField>

              <form.AppField
                name="dob"
                children={(field) => <field.Date label="Date of Birth" />}
              />
            </FieldGroup>

            <form.Subscribe
              selector={(s) => [
                s.canSubmit,
                s.isSubmitting,
                s.values.name,
                s.values.username,
                s.values.dob,
              ]}
            >
              {([canSubmit, isSubmitting, name, username, dob]) => {
                const hasRequired = Boolean(name) && Boolean(username) && Boolean(dob);
                const usernameBlocked =
                  !isOwnUsername &&
                  (!isFormatValid ||
                    isDebouncePending ||
                    checkingUsername ||
                    !usernameAvailable);

                return (
                  <Button
                    type="submit"
                    size="lg"
                    className="h-10 w-full rounded-xl shadow-md shadow-primary/20 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 motion-reduce:transition-none"
                    disabled={
                      !hasRequired ||
                      !canSubmit ||
                      Boolean(isSubmitting) ||
                      usernameBlocked
                    }
                  >
                    {isSubmitting ? (
                      <>
                        <Spinner className="h-4 w-4" /> Saving profile…
                      </>
                    ) : (
                      <>
                        <Sparkles className="h-4 w-4" /> Complete profile
                      </>
                    )}
                  </Button>
                );
              }}
            </form.Subscribe>
          </form>
        </form.AppForm>
      </CardContent>
    </AuthLayoutShell>
  );
}
