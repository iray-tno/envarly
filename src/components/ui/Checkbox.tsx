import { Checkbox as HozoCheckbox } from "@hozo/patterns";
import { cn } from "../../lib/cn";

interface Props {
  /** `"mixed"` for a parent over a partly chosen list. */
  checked: boolean | "mixed";
  /** Called with the new state, which is never `"mixed"`. */
  onChange: (checked: boolean) => void;
  "aria-label": string;
  disabled?: boolean;
  className?: string;
}

/**
 * Hozo's Checkbox is a `<button role="checkbox">` and ships no CSS, so the box
 * is drawn here from the state it hands to `indicator`. Unlike a native
 * checkbox it can show `mixed` as an attribute (`aria-checked="mixed"`).
 */
export function Checkbox({ checked, onChange, "aria-label": label, disabled, className }: Props) {
  return (
    <HozoCheckbox
      checked={checked}
      onCheckedChange={onChange}
      accessibilityLabel={label}
      disabled={disabled}
      className={cn(
        "group inline-flex shrink-0 items-center justify-center rounded-sm",
        "focus:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-1 focus-visible:ring-offset-canvas",
        "disabled:cursor-not-allowed disabled:opacity-50",
        className,
      )}
      indicator={({ checked: state }) => ({
        className: cn(
          "flex h-3.5 w-3.5 items-center justify-center rounded-sm border transition-colors",
          state === false
            ? "border-muted bg-canvas group-hover:border-fg"
            : "border-accent bg-accent group-hover:bg-accent-hi",
        ),
        markClassName:
          state === true
            ? "-mt-0.5 block h-2 w-1 rotate-45 border-b-2 border-r-2 border-canvas"
            : state === "mixed"
              ? "block h-0.5 w-2 rounded-full bg-canvas"
              : "hidden",
      })}
    />
  );
}
