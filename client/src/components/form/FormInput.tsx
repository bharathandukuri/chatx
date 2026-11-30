import { useState, type HTMLAttributes } from "react";
import { Eye, EyeOff, type LucideIcon } from "lucide-react";
import FormBase, { type FormControlProps } from "@/components/form/FormBase";
import { useFieldContext, useFormContext } from "@/components/form/hooks";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from "@/components/ui/input-group";

type FormInputType = "text" | "password" | "number" | "email";

type FormInputProps = FormControlProps & {
  icon?: LucideIcon;
  placeholder?: string;
  type?: FormInputType;
  autoComplete?: string;
  maxLength?: number;
  autoFocus?: boolean;
  inputMode?: HTMLAttributes<HTMLInputElement>["inputMode"];
};

function FormInput({
  icon: Icon,
  placeholder,
  type = "text",
  autoComplete,
  maxLength,
  autoFocus,
  inputMode,
  ...props
}: FormInputProps) {
  const field = useFieldContext<string | number>();
  const form = useFormContext();

  const isInvalid = field.state.meta.isTouched && !field.state.meta.isValid;
  const [show, setShow] = useState(false);

  const effectiveType = type === "password" && show ? "text" : type;

  return (
    <FormBase {...props}>
      <InputGroup className="h-10 rounded-xl border border-border/80 bg-background/75 transition-[color,border-color,box-shadow,background-color] hover:border-border focus-within:border-primary/70 focus-within:ring-3 focus-within:ring-primary/15 motion-reduce:transition-none">
        {Icon && (
          <InputGroupAddon align="inline-start">
            <Icon className="h-4 w-4 text-muted-foreground" />
          </InputGroupAddon>
        )}

        <InputGroupInput
          id={field.name}
          name={field.name}
          type={effectiveType}
          autoComplete={autoComplete}
          maxLength={maxLength}
          autoFocus={autoFocus}
          inputMode={inputMode}
          value={field.state.value ?? ""}
          disabled={form.state.isSubmitting}
          onChange={(e) => {
            const value =
              type === "number"
                ? e.target.value === ""
                  ? ""
                  : Number(e.target.value)
                : e.target.value;

            field.handleChange(value);
          }}
          onBlur={field.handleBlur}
          aria-invalid={isInvalid}
          aria-describedby={isInvalid ? `${field.name}-error` : undefined}
          placeholder={placeholder}
        />

        {type === "password" && (
          <InputGroupAddon align="inline-end">
            <InputGroupButton
              type="button"
              size="icon-xs"
              onClick={() => setShow((prev) => !prev)}
              aria-label={show ? "Hide password" : "Show password"}
              aria-pressed={show}
              className="rounded-lg text-muted-foreground hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
            >
              {show ? (
                <EyeOff className="h-4 w-4" />
              ) : (
                <Eye className="h-4 w-4" />
              )}
            </InputGroupButton>
          </InputGroupAddon>
        )}
      </InputGroup>
    </FormBase>
  );
}

export default FormInput;
