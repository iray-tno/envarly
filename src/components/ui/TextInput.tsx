import { TextInput as HozoTextInput } from "@hozo/core";
import { Field } from "@hozo/form";
import type { InputHTMLAttributes, KeyboardEvent } from "react";
import { cn } from "../../lib/cn";

interface Props
  extends Omit<
    InputHTMLAttributes<HTMLInputElement>,
    "size" | "value" | "onKeyDown" | "autoCorrect" | "style"
  > {
  label: string;
  labelHidden?: boolean;
  error?: string;
  value?: string;
  "data-testid"?: string;
  onKeyDown?: (event: KeyboardEvent<HTMLInputElement | HTMLTextAreaElement>) => void;
}

export function TextInput({
  label,
  labelHidden = false,
  error,
  className,
  id,
  onKeyDown,
  "data-testid": testID,
  ...props
}: Props) {
  const inputId = id ?? `ti-${label.toLowerCase().replace(/\W+/g, "-")}`;
  return (
    <Field
      label={label}
      controlId={inputId}
      error={error || undefined}
      className="relative flex min-w-0 shrink-0 flex-col gap-1"
      labelClassName={cn("text-sm font-medium text-muted", labelHidden && "sr-only")}
      errorClassName="block text-sm text-danger"
    >
      {(control) => (
        <HozoTextInput
          {...props}
          // Hozo writes `id` and `data-testid` from these, overriding props.
          nativeID={control.id}
          aria-describedby={control["aria-describedby"]}
          aria-invalid={control["aria-invalid"]}
          testID={testID}
          onKeyPress={onKeyDown}
          className={cn(
            "px-4 py-2 bg-surface border rounded text-fg text-sm transition-colors",
            "focus:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-1 focus-visible:ring-offset-canvas",
            error ? "border-danger" : "border-rim focus:border-accent",
            "placeholder:text-muted disabled:opacity-60 disabled:cursor-not-allowed",
            className,
          )}
        />
      )}
    </Field>
  );
}
