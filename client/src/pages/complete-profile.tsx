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

function SectionHeader({
  step,
  title,
  subtitle,
}: {
  step: number;
  title: string;
  subtitle: string;
}) {
  return (
    <div className="flex items-start gap-2.5">
      <span
        aria-hidden="true"
        className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-[var(--bubble-sent-border)] bg-[var(--bubble-sent)] text-xs font-bold tabular-nums text-[var(--bubble-sent-foreground)]"
      >
        {step}
      </span>
      <div className="min-w-0">
        <h2 className="font-heading text-sm font-bold text-foreground">{title}</h2>
        <p className="text-xs text-muted-foreground">{subtitle}</p>
      </div>
    </div>
  );
}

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
        navigate("/chat", { replace: true });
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
  const isCheckingAvailability =
    checkingUsername || (isFormatValid && !isOwnUsername && isDebouncePending);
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
      containerClassName="max-w-[660px]"
      cardClassName="gap-3.5 py-5 sm:gap-4 sm:py-5"
    >
      <CardHeader className="pb-0 text-left">
        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:gap-3.5">
          <div className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-[var(--bubble-sent-border)] bg-[var(--bubble-sent)] text-[var(--bubble-quote-accent)] shadow-xs">
            <Sparkles className="h-5 w-5" />
          </div>
          <div className="space-y-0.5">
            <CardTitle className="font-heading text-2xl font-bold tracking-tight">
              Welcome to ChatX
            </CardTitle>
            <CardDescription className="leading-snug">
              Finish these three quick sections to set up your profile before jumping in.
            </CardDescription>
          </div>
        </div>
      </CardHeader>

      <CardContent className="space-y-3.5">
        {formError && (
          <Alert variant="destructive" className="border-destructive/40 bg-destructive-soft/80">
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
            onChange={() => {
              if (formError) setFormError(null);
            }}
            className="space-y-3.5"
          >
            {/* Section 1: Photo */}
            <section
              aria-label="Profile photo"
              className="space-y-2 rounded-2xl border border-border bg-muted/35 p-3 sm:p-3.5"
            >
              <SectionHeader
                step={1}
                title="Photo"
                subtitle="Optional — upload and crop a circular picture."
              />

              <form.AppField name="avatar">
                {(field) => (
                  <field.Image
                    label="Profile photo"
                    hideLabel
                    layout="responsive"
                    circular
                    aspect={1}
                    size="md"
                    align="center"
                    showActionButtons
                    showHelperText
                    helperText="JPG, PNG, or WEBP · square crop"
                    placeholder={
                      <div className="flex flex-col items-center gap-1">
                        <Camera className="h-6 w-6 opacity-60" />
                        <span className="text-[11px] font-medium">Add photo</span>
                      </div>
                    }
                  />
                )}
              </form.AppField>
            </section>

            {/* Section 2: About you */}
            <section
              aria-label="About you"
              className="space-y-2.5 rounded-2xl border border-border bg-muted/35 p-3 sm:p-3.5"
            >
              <SectionHeader
                step={2}
                title="About you"
                subtitle="Your display name and date of birth."
              />

              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                <form.AppField
                  name="name"
                  children={(field) => (
                    <field.Input
                      label="Full Name"
                      autoComplete="name"
                      icon={User}
                      placeholder="Alex Morgan"
                    />
                  )}
                />

                <form.AppField
                  name="dob"
                  children={(field) => <field.Date label="Date of Birth" />}
                />
              </div>
            </section>

            {/* Section 3: Username */}
            <section
              aria-label="Choose username"
              className="space-y-2 rounded-2xl border border-border bg-muted/35 p-3 sm:p-3.5"
            >
              <SectionHeader
                step={3}
                title="Username"
                subtitle="Pick a unique @handle so people can find you."
              />

              <form.AppField name="username">
                {(field) => {
                  const isUsernameTaken = showAvailabilityStatus && !usernameAvailable;
                  const isFormatError =
                    field.state.meta.isTouched && !field.state.meta.isValid;

                  return (
                    <div className="space-y-1.5">
                      <field.Input
                        label="Username"
                        autoComplete="username"
                        maxLength={20}
                        icon={AtSign}
                        placeholder="alex_morgan"
                        invalid={isUsernameTaken}
                      />

                      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 px-0.5 text-xs">
                        <div className="min-w-0 flex-1" aria-live="polite">
                          {isCheckingAvailability ? (
                            <span className="inline-flex items-center gap-1.5 text-muted-foreground">
                              <Spinner className="h-3 w-3 shrink-0" />
                              Checking availability…
                            </span>
                          ) : showAvailabilityStatus ? (
                            <span
                              className={
                                usernameAvailable
                                  ? "inline-flex items-center gap-1 font-medium text-teal-700 dark:text-teal-300"
                                  : "inline-flex items-center gap-1 font-medium text-destructive"
                              }
                            >
                              {usernameAvailable ? (
                                <>
                                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                                  Available
                                </>
                              ) : (
                                <>
                                  <XCircle className="h-3.5 w-3.5 shrink-0" />
                                  {usernameCheck?.data?.reason ??
                                    "Username is already taken"}
                                </>
                              )}
                            </span>
                          ) : !isFormatError ? (
                            <span className="text-muted-foreground">
                              3–20 characters: letters, numbers, underscores
                            </span>
                          ) : null}
                        </div>

                        <span className="shrink-0 tabular-nums text-muted-foreground">
                          {trimmedUsername.length}/20
                        </span>
                      </div>
                    </div>
                  );
                }}
              </form.AppField>
            </section>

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
                    className="h-10.5 w-full rounded-xl font-semibold shadow-md shadow-primary/20 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 motion-reduce:transition-none"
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
