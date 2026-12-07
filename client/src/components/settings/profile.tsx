import { useMemo } from "react";
import { useGetMe, useUpdateProfile } from "@/api/hooks/user";
import { useAppForm } from "@/components/form/hooks";
import { showApiError } from "@/lib/api-error";
import { normalizeStoredDobToYmd } from "@/lib/dob";
import {
  createProfileSettingsSchema,
  type ProfileSchemaType,
} from "@/schema/user.schema";
import type { User } from "@/types/user";
import { toast } from "sonner";
import { Spinner } from "@/components/ui/spinner";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { FieldGroup } from "../ui/field";
import { CheckCircle, Camera, RefreshCw } from "lucide-react";

function ProfileForm({ user }: { user: User }) {
  const updateProfile = useUpdateProfile();

  const dobVal = normalizeStoredDobToYmd(user.dob);
  const profileSettingsSchema = useMemo(
    () => createProfileSettingsSchema(dobVal),
    [dobVal]
  );

  const form = useAppForm({
    defaultValues: {
      name: user.name || "",
      dob: dobVal,
      avatar: user.avatar?.url || null,
      bio: user.bio || "",
    } satisfies Omit<ProfileSchemaType, "username"> as Omit<
      ProfileSchemaType,
      "username"
    >,

    onSubmit: async ({ value }) => {
      const formData = new FormData();
      formData.append("name", value.name);
      formData.append("bio", value.bio || "");
      const trimmedDob = value.dob.trim();
      if (trimmedDob && trimmedDob !== dobVal) {
        formData.append("dob", trimmedDob);
      }

      if (value.avatar instanceof File) {
        formData.append("avatar", value.avatar);
      } else if (value.avatar === null) {
        formData.append("removeAvatar", "true");
      }

      await updateProfile.mutateAsync(formData, {
        onSuccess: () => {
          form.reset(value);
          toast.success("Profile updated successfully");
        },
        onError: (err) => {
          showApiError(err, "Failed to update profile");
        },
      });
    },
    validators: {
      onChange: profileSettingsSchema,
      onBlur: profileSettingsSchema,
      onSubmit: profileSettingsSchema,
    },
  });

  return (
    <form.AppForm>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          e.stopPropagation();
          form.handleSubmit();
        }}
      >
        <FieldGroup>
          <form.AppField name="avatar">
            {(field) => (
              <field.Image
                label="Profile Picture"
                circular
                aspect={1}
                size="lg"
                align="center"
                showHelperText
                helperText="Click to change your profile photo"
                placeholder={<Camera className="h-8 w-8 opacity-40" />}
              />
            )}
          </form.AppField>

          <form.AppField name="name">
            {(field) => (
              <field.Input label="Full Name" placeholder="Your name" />
            )}
          </form.AppField>

          <form.AppField name="dob">
            {(field) => <field.Date label="Date of Birth" />}
          </form.AppField>

          <form.AppField name="bio">
            {(field) => (
              <field.Textarea
                label="Bio"
                placeholder="Tell us about yourself"
              />
            )}
          </form.AppField>
        </FieldGroup>

        <div className="flex justify-end pt-6">
          <form.Subscribe
            selector={(state) => [
              state.canSubmit,
              state.isSubmitting,
              state.isDirty,
            ]}
          >
            {([canSubmit, isSubmitting, isDirty]) => (
              <Button
                type="submit"
                disabled={!isDirty || !canSubmit || isSubmitting}
                className="min-w-32"
              >
                {isSubmitting ? (
                  <>
                    <Spinner className="mr-2 h-4 w-4" />
                    Saving...
                  </>
                ) : (
                  <>
                    <CheckCircle className="mr-2 h-4 w-4" />
                    Save Changes
                  </>
                )}
              </Button>
            )}
          </form.Subscribe>
        </div>
      </form>
    </form.AppForm>
  );
}

function ProfileSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading profile" className="space-y-6">
      <div className="flex flex-col items-center gap-3 pb-2">
        <Skeleton className="h-24 w-24 rounded-full" />
        <Skeleton className="h-3 w-28" />
      </div>
      <div className="space-y-4">
        <Skeleton className="h-10 w-full rounded-xl" />
        <Skeleton className="h-10 w-full rounded-xl" />
        <Skeleton className="h-24 w-full rounded-xl" />
      </div>
    </div>
  );
}

function ProfileTab() {
  const { data: userData, isLoading, isError, refetch } = useGetMe();
  const user = userData?.data?.user;

  if (isLoading) {
    return <ProfileSkeleton />;
  }

  if (isError || !user) {
    return (
      <div
        role="alert"
        className="flex flex-col items-center justify-center gap-3 py-10 text-center"
      >
        <p className="text-sm font-medium text-foreground">
          Could not load profile details
        </p>
        <p className="text-xs text-muted-foreground">
          Please check your connection and try again.
        </p>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => refetch()}
          className="gap-1.5"
        >
          <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
          Try again
        </Button>
      </div>
    );
  }

  return (
    <ProfileForm
      key={`${user._id}:${user.name}:${user.dob ?? ""}:${user.bio ?? ""}:${user.avatar?.url ?? ""}`}
      user={user}
    />
  );
}

export default ProfileTab;
