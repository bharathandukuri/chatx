import { useMemo, useRef, useState } from "react";
import { Calendar as CalendarIcon, X } from "lucide-react";
import type { FormControlProps } from "@/components/form/FormBase";
import FormBase from "@/components/form/FormBase";
import { useFieldContext, useFormContext } from "@/components/form/hooks";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from "@/components/ui/input-group";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  MAX_DOB_AGE_YEARS,
  applyDateFieldChange,
  formatLocalDateToYmd,
  parseYmdToLocalDate,
} from "@/lib/dob";

function FormDate(props: FormControlProps) {
  const field = useFieldContext<string | undefined>();
  const form = useFormContext();
  const [open, setOpen] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const rawValue = typeof field.state.value === "string" ? field.state.value : "";
  const isInvalid = field.state.meta.isTouched && !field.state.meta.isValid;
  const selectedDate = useMemo(() => parseYmdToLocalDate(rawValue), [rawValue]);

  const today = useMemo(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), now.getDate());
  }, []);

  const startMonth = useMemo(
    () => new Date(today.getFullYear() - MAX_DOB_AGE_YEARS, 0),
    [today]
  );
  const endMonth = useMemo(
    () => new Date(today.getFullYear(), today.getMonth()),
    [today]
  );

  const commitValue = (nextValue: string, forceTouch: boolean) => {
    applyDateFieldChange(field, nextValue, forceTouch);
  };

  return (
    <FormBase {...props}>
      <Popover
        open={open}
        onOpenChange={(nextOpen) => {
          setOpen(nextOpen);
          if (!nextOpen) {
            field.handleBlur();
          }
        }}
      >
        <div className="flex items-center gap-2">
          <InputGroup className="h-10 flex-1 rounded-xl border border-border/80 bg-background/75 transition-[color,border-color,box-shadow,background-color] hover:border-border focus-within:border-primary/70 focus-within:ring-3 focus-within:ring-primary/15 motion-reduce:transition-none">
            <InputGroupAddon align="inline-start">
              <CalendarIcon className="h-4 w-4 text-muted-foreground" />
            </InputGroupAddon>

            <InputGroupInput
              ref={inputRef}
              id={field.name}
              name={field.name}
              type="text"
              inputMode="numeric"
              autoComplete="bday"
              maxLength={10}
              placeholder="YYYY-MM-DD"
              value={rawValue}
              disabled={form.state.isSubmitting}
              onChange={(e) => {
                const next = e.target.value;
                const shouldForceTouch =
                  next.trim().length >= 10 ||
                  rawValue.trim().length >= 10 ||
                  (rawValue.trim().length > 0 && next.trim() === "");
                commitValue(next, shouldForceTouch);
              }}
              onBlur={() => {
                const trimmed = rawValue.trim();
                if (trimmed !== rawValue) {
                  field.handleChange(trimmed);
                }
                field.handleBlur();
              }}
              aria-invalid={isInvalid}
              aria-describedby={isInvalid ? `${field.name}-error` : undefined}
            />

            {rawValue.length > 0 && (
              <InputGroupAddon align="inline-end">
                <InputGroupButton
                  type="button"
                  size="icon-xs"
                  onClick={() => {
                    commitValue("", true);
                    inputRef.current?.focus();
                  }}
                  disabled={form.state.isSubmitting}
                  aria-label="Clear date"
                  className="rounded-lg text-muted-foreground hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <X className="h-3.5 w-3.5" />
                </InputGroupButton>
              </InputGroupAddon>
            )}
          </InputGroup>

          <PopoverTrigger asChild>
            <Button
              type="button"
              variant="outline"
              size="icon"
              disabled={form.state.isSubmitting}
              aria-label="Pick date from calendar"
              className="h-10 w-10 shrink-0 rounded-xl border-border/80 bg-background/75"
            >
              <CalendarIcon className="h-4 w-4" />
            </Button>
          </PopoverTrigger>
        </div>

        <PopoverContent className="w-auto overflow-hidden p-0" align="end">
          <Calendar
            key={open ? rawValue || "empty" : "closed"}
            mode="single"
            selected={selectedDate}
            defaultMonth={selectedDate ?? new Date(2000, 0, 1)}
            captionLayout="dropdown"
            startMonth={startMonth}
            endMonth={endMonth}
            disabled={{ after: today }}
            onSelect={(date) => {
              const nextYmd = date ? formatLocalDateToYmd(date) : "";
              commitValue(nextYmd, true);
              setOpen(false);
            }}
          />
        </PopoverContent>
      </Popover>
    </FormBase>
  );
}

export default FormDate;
