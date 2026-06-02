import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { useState } from "react";
import type { FormControlProps } from "@/components/form/FormBase";
import FormBase from "@/components/form/FormBase";
import { useFormContext, useFieldContext } from "@/components/form/hooks";

function FormDate(props: FormControlProps) {
  const field = useFieldContext<Date | undefined | string>();
  const form = useFormContext();

  const [open, setOpen] = useState(false);

  return (
    <FormBase {...props}>
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button
            variant="outline"
            id="date"
            className="justify-start font-normal"
            disabled={form.state.isSubmitting}
          >
            {field.state.value
              ? field.state.value instanceof Date
                ? field.state.value.toLocaleDateString()
                : field.state.value
              : "Select date"}
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-auto overflow-hidden p-0" align="start">
          <Calendar
            mode="single"
            selected={
              field.state.value instanceof Date ? field.state.value : undefined
            }
            defaultMonth={
              field.state.value instanceof Date ? field.state.value : undefined
            }
            captionLayout="dropdown"
            onSelect={(date) => {
              field.handleChange(date?.toISOString().split("T")[0]);
              setOpen(false);
            }}
          />
        </PopoverContent>
      </Popover>
    </FormBase>
  );
}

export default FormDate;
