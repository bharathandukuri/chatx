import { useGetMe, useUpdateProfile } from "@/api/hooks/user";
import { useAppForm } from "@/components/form/hooks";
import { profileSchema, type ProfileSchemaType } from "@/schema/user.schema";
import { toast } from "sonner";
import { useEffect } from "react";
import { Spinner } from "@/components/ui/spinner";
import { Button } from "@/components/ui/button";
import { FieldGroup } from "../ui/field";
import { CheckCircle, Camera } from "lucide-react";

function ProfileTab() {
  const { data: userData, isLoading } = useGetMe();
  const updateProfile = useUpdateProfile();

  const form = useAppForm({
    defaultValues: {
      name: userData?.data?.user?.name || "",
      dob: userData?.data?.user?.dob
        ? new Date(userData.data.user.dob).toISOString().split("T")[0]
        : "",
      avatar: userData?.data?.user?.avatar?.url || null,
      bio: userData?.data?.user?.bio || "",
    } satisfies Omit<ProfileSchemaType, "username"> as Omit<
      ProfileSchemaType,
      "username"
    >,

    onSubmit: async ({ value }) => {
      const formData = new FormData();
      formData.append("name", value.name);
      formData.append("bio", value.bio || "");
      if (value.dob) formData.append("dob", value.dob);

      if (value.avatar instanceof File) {
        formData.append("avatar", value.avatar);
      } else if (value.avatar === null) {
        formData.append("removeAvatar", "true");
      }

      await updateProfile.mutateAsync(formData, {
        onSuccess: () => {
          toast.success("Profile updated successfully");
        },
        onError: (err) => {
          toast.error(
            err.response?.data?.message || "Failed to update profile"
          );
        },
      });
    },
    validators: {
      onSubmit: profileSchema.omit({ username: true }),
    },
  });

  useEffect(() => {
    if (userData?.data?.user) {
      const dobVal = userData.data.user.dob
        ? new Date(userData.data.user.dob).toISOString().split("T")[0]
        : "";
      form.reset({
        name: userData.data.user.name,
        dob: dobVal,
        avatar: userData.data.user.avatar?.url || null,
        bio: userData.data.user.bio || "",
      });
    }
  }, [userData, form]);

  if (isLoading) {
    return (
      <div className="flex h-40 items-center justify-center">
        <Spinner className="h-8 w-8" />
      </div>
    );
  }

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
            selector={(state) => [state.canSubmit, state.isSubmitting]}
          >
            {([canSubmit, isSubmitting]) => (
              <Button
                type="submit"
                disabled={!canSubmit || isSubmitting}
                className="min-w-30"
              >
                {isSubmitting ? (
                  <>
                    <Spinner className="mr-2 h-4 w-4" />
                    Saving...
                  </>
                ) : (
                  <>
                    <CheckCircle className="ml-2 h-4 w-4" />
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

export default ProfileTab;
