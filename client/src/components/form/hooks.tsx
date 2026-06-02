import { createFormHook, createFormHookContexts } from "@tanstack/react-form"
import FormInput from "@/components/form/FormInput"
import FormTextarea from "@/components/form/FormTextarea"
import FormImageInput from "@/components/form/FormImageInput"
import FormDate from "@/components/form/FormDate"

const { fieldContext, formContext, useFieldContext, useFormContext } =
  createFormHookContexts()

const { useAppForm } = createFormHook({
  fieldComponents: {
    Input: FormInput,
    Textarea: FormTextarea,
    Image: FormImageInput,
    Date: FormDate,
  },
  formComponents: {},
  fieldContext,
  formContext,
})

export { useAppForm, useFieldContext, useFormContext }
