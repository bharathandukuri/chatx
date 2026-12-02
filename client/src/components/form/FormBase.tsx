import { type ReactNode } from "react";
import { useFieldContext } from "@/components/form/hooks";
import {
  Field,
  FieldContent,
  FieldDescription,
  FieldError,
  FieldLabel,
} from "@/components/ui/field";

export type FormControlProps = {
  label: string;
  description?: string;
  invalid?: boolean;
};

export type FormBaseProps = FormControlProps & {
  children?: ReactNode;
  horizantal?: boolean;
  controlFirst?: boolean;
};

function FormBase({
  label,
  description,
  invalid,
  children,
  horizantal,
  controlFirst,
}: FormBaseProps) {
  const field = useFieldContext();

  const isInvalid =
    Boolean(invalid) || (field.state.meta.isTouched && !field.state.meta.isValid);
  const errorId = `${field.name}-error`;

  const labelElement = (
    <>
      <FieldLabel htmlFor={field.name}>{label}</FieldLabel>
      {description && <FieldDescription>{description}</FieldDescription>}
    </>
  );

  const errorElement = isInvalid && (
    <FieldError id={errorId} errors={field.state.meta.errors} />
  );

  return (
    <Field
      orientation={horizantal ? "horizontal" : undefined}
      data-invalid={isInvalid}
      className="gap-1.5"
    >
      {controlFirst ? (
        <>
          {children}
          <FieldContent>
            {labelElement}
            {errorElement}
          </FieldContent>
        </>
      ) : (
        <>
          <FieldContent>{labelElement}</FieldContent>
          {children}
          {errorElement}
        </>
      )}
    </Field>
  );
}
export default FormBase;
