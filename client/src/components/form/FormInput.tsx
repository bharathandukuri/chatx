import { Eye, EyeClosed, type LucideIcon } from "lucide-react"
import FormBase, { type FormControlProps } from "@/components/form/FormBase"
import { useFieldContext, useFormContext } from "@/components/form/hooks"
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from "@/components/ui/input-group"
import { useState } from "react"

type FormInputType = "text" | "password" | "number" | "email"

type FormInputProps = FormControlProps & {
  icon?: LucideIcon
  placeholder?: string
  type?: FormInputType
  autoComplete?: string
}

function FormInput({
  icon: Icon,
  placeholder,
  type = "text",
  autoComplete,
  ...props
}: FormInputProps) {
  const field = useFieldContext<string | number>()
  const form = useFormContext()

  const isInvalid = field.state.meta.isTouched && !field.state.meta.isValid

  const [show, setShow] = useState(false)

  return (
    <FormBase {...props}>
      <InputGroup>
        {Icon && (
          <InputGroupAddon>
            <Icon className="h-5 w-5" />
          </InputGroupAddon>
        )}

        <InputGroupInput
          id={field.name}
          name={field.name}
          type={show ? "text" : type}
          autoComplete={autoComplete}
          value={field.state.value ?? ""}
          disabled={form.state.isSubmitting}
          onChange={(e) => {
            const value =
              type === "number"
                ? e.target.value === ""
                  ? ""
                  : Number(e.target.value)
                : e.target.value

            field.handleChange(value)
          }}
          onBlur={field.handleBlur}
          aria-invalid={isInvalid}
          placeholder={placeholder}
        />
        {type === "password" && (
          <InputGroupButton onClick={() => setShow(!show)} asChild>
            {show ? (
              <EyeClosed className="h-8 w-8" />
            ) : (
              <Eye className="h-8 w-8" />
            )}
          </InputGroupButton>
        )}
      </InputGroup>
    </FormBase>
  )
}

export default FormInput
