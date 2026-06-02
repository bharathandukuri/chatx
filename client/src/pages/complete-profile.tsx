import { useGetMe, useCompleteProfile, useCheckUsername } from "@/api/hooks/user"
import { useAppForm } from "@/components/form/hooks"
import {
  completeProfileSchema,
  type CompleteProfileSchemaType,
} from "@/schema/user.schema"
import { toast } from "sonner"
import { useNavigate } from "react-router-dom"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { FieldGroup } from "@/components/ui/field"
import { Spinner } from "@/components/ui/spinner"
import { AtSign, MessageSquare, Sparkles, User, Camera } from "lucide-react"

export default function CompleteProfilePage() {
  const navigate = useNavigate()
  const { data: userData } = useGetMe()
  const { mutateAsync: completeProfile } = useCompleteProfile()

  const user = userData?.data?.user

  const form = useAppForm({
    defaultValues: {
      name: user?.name || "",
      username: user?.username || "",
      dob: user?.dob ? new Date(user.dob).toISOString().split("T")[0] : "",
      avatar: user?.avatar?.url || null,
    } satisfies CompleteProfileSchemaType as CompleteProfileSchemaType,

    validators: {
      onSubmit: completeProfileSchema,
      onBlur: completeProfileSchema,
    },

    onSubmit: async ({ value }) => {
      const formData = new FormData()
      formData.append("name", value.name)
      formData.append("username", value.username)
      formData.append("dob", value.dob)
      if (value.avatar instanceof File) {
        formData.append("avatar", value.avatar)
      } else if (value.avatar === null) {
        formData.append("removeAvatar", "true")
      }
      await completeProfile(formData, {
        onSuccess: () => {
          toast.success("Profile completed! Welcome to ChatX 🎉")
          navigate("/", { replace: true })
        },
        onError: (error) => {
          toast.error(error.response?.data?.message ?? "Failed to save profile")
        },
      })
    },
  })

  const usernameInput = form.state.values.username ?? ""

  const { data: usernameCheck, isFetching: checkingUsername } =
    useCheckUsername(usernameInput)

  const currentUsername = user?.username
  const isOwnUsername = usernameInput === currentUsername
  const usernameAvailable = isOwnUsername || usernameCheck?.data?.available
  const usernameUnavailableReason =
    !isOwnUsername && usernameInput.length >= 3 && !checkingUsername
      ? usernameCheck?.data?.available === false
        ? (usernameCheck?.data?.reason ?? "Username is already taken")
        : null
      : null

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-background px-4 py-8">
      {/* Background glows */}
      <div className="pointer-events-none absolute inset-0">
        <div className="absolute -top-40 left-1/2 h-150 w-150 -translate-x-1/2 rounded-full bg-primary/10 blur-[140px]" />
        <div className="absolute right-0 bottom-0 h-80 w-80 rounded-full bg-violet-500/6 blur-[100px]" />
      </div>

      <div className="relative w-full max-w-md">
        {/* Logo */}
        <div className="mb-8 flex flex-col items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-primary shadow-lg shadow-primary/30">
            <MessageSquare className="h-6 w-6 text-primary-foreground" />
          </div>
          <span className="text-2xl font-bold tracking-tight">ChatX</span>
        </div>

        <Card className="border-border/50 bg-card/80 shadow-2xl backdrop-blur-sm">
          <CardHeader className="pb-2 text-center">
            <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/10">
              <Sparkles className="h-6 w-6 text-primary" />
            </div>
            <CardTitle className="text-xl font-semibold">
              Complete your profile
            </CardTitle>
            <CardDescription>
              A few quick details before you start chatting
            </CardDescription>
          </CardHeader>

          <CardContent className="pt-4">
            <form.AppForm>
              <form
                onSubmit={(e) => {
                  e.preventDefault()
                  form.handleSubmit()
                }}
                className="space-y-5"
              >
                <FieldGroup>
                  {/* Avatar upload */}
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
                          helperText="Click to upload a profile photo"
                          placeholder={
                            <Camera className="h-8 w-8 opacity-40" />
                          }
                        />
                      )}
                    </form.AppField>
                  </div>

                  <form.AppField
                    name="name"
                    children={(field) => (
                      <field.Input
                        label="Full Name"
                        icon={User}
                        placeholder="Your display name"
                      />
                    )}
                  />

                  <form.AppField name="username">
                    {(field) => (
                      <div className="space-y-1">
                        <field.Input
                          label="Username"
                          icon={AtSign}
                          placeholder="yourhandle"
                        />
                        <div className="min-h-4 px-1 text-xs">
                          {checkingUsername && (
                            <span className="text-muted-foreground">
                              Checking…
                            </span>
                          )}
                          {!checkingUsername &&
                            usernameInput.length >= 3 &&
                            !isOwnUsername && (
                              <span
                                className={
                                  usernameAvailable
                                    ? "text-emerald-500"
                                    : "text-destructive"
                                }
                              >
                                {usernameAvailable
                                  ? "✓ Available"
                                  : (usernameUnavailableReason ??
                                    "Not available")}
                              </span>
                            )}
                        </div>
                      </div>
                    )}
                  </form.AppField>

                  <form.AppField name="dob">
                    {(field) => <field.Date label="Date of Birth" />}
                  </form.AppField>
                </FieldGroup>

                <form.Subscribe selector={(s) => [s.canSubmit, s.isSubmitting]}>
                  {([canSubmit, isSubmitting]) => (
                    <Button
                      type="submit"
                      size="lg"
                      className="w-full shadow-md shadow-primary/20"
                      disabled={
                        !canSubmit ||
                        isSubmitting ||
                        checkingUsername ||
                        (!isOwnUsername &&
                          usernameInput.length >= 3 &&
                          !usernameAvailable)
                      }
                    >
                      {isSubmitting ? (
                        <Spinner />
                      ) : (
                        <>
                          <Sparkles className="h-4 w-4" /> Complete Profile
                        </>
                      )}
                    </Button>
                  )}
                </form.Subscribe>
              </form>
            </form.AppForm>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
