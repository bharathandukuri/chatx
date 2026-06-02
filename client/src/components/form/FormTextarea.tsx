import FormBase, { type FormControlProps } from "./FormBase"
import { useFieldContext } from "@/components/form/hooks"
import { Textarea } from "@/components/ui/textarea"

function FormTextarea(
  props: FormControlProps & {
    placeholder?: string
  }
) {
  const field = useFieldContext<string>()
  const isInvalid = field.state.meta.isTouched && !field.state.meta.isValid

  return (
    <FormBase {...props}>
      <Textarea
        id={field.name}
        name={field.name}
        value={field.state.value}
        onChange={(e) => field.handleChange(e.target.value)}
        aria-invalid={isInvalid}
        onBlur={field.handleBlur}
        placeholder={props.placeholder}
      />
    </FormBase>
  )
}
export default FormTextarea
