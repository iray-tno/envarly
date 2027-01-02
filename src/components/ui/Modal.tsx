import { Dialog, Heading, View } from "@hozo/core";
import { type ReactNode, useId } from "react";
import { createPortal } from "react-dom";
import { useI18n } from "../../hooks/useI18n";
import { usePresence } from "../../hooks/usePresence";
import { cn } from "../../lib/cn";
import { IconButton } from "./IconButton";

interface BaseProps {
  open: boolean;
  onClose: () => void;
  size?: "md" | "lg" | "xl" | "2xl";
  /** Make the body a flex column instead of overflow-y-auto. Use for panels that manage their own scrolling. */
  flex?: boolean;
  children: ReactNode;
}

type Props = BaseProps &
  ({ title: string; ariaLabel?: never } | { title?: undefined; ariaLabel: string });

const sizeCls = {
  md: "max-w-lg",
  lg: "max-w-2xl",
  xl: "max-w-4xl",
  "2xl": "max-w-[900px]",
};

/**
 * Hozo's `Dialog` is the browser's `<dialog>` opened with `showModal()`: focus
 * moves into it, the page behind is inert, and focus goes back to the opener
 * when it closes.
 *
 * The dialog itself is a see-through layer over the window. Hozo draws the scrim
 * in it, calls `onClose` for Escape and for a press on the scrim, and keeps the
 * dialog open until the scrim has faded out. The panel's exit takes as long.
 */
export function Modal({
  open,
  onClose,
  title,
  ariaLabel,
  size = "lg",
  flex = false,
  children,
}: Props) {
  const { t } = useI18n();
  const titleId = useId();
  const presence = usePresence(open);

  if (!presence.mounted) return null;

  return createPortal(
    <Dialog
      open={open}
      onClose={onClose}
      closeOnBackdropPress
      scrimClassName="motion-modal-backdrop bg-canvas/70 backdrop-blur-sm"
      accessibilityLabel={title ? undefined : ariaLabel}
      accessibilityLabelledBy={title ? titleId : undefined}
      className={cn(
        // Undo the UA's <dialog> box: it is a full-viewport layer, as the old div was.
        "fixed inset-0 z-50 m-0 h-full max-h-none w-full max-w-none overflow-visible border-0 bg-transparent p-6 text-inherit",
        "flex items-center justify-center backdrop:bg-transparent",
        presence.state === "closed" && "pointer-events-none",
      )}
    >
      <View
        className={cn(
          "relative w-full shrink flex flex-col bg-panel border border-rim rounded-lg shadow-xl",
          "max-h-[85vh] overflow-hidden",
          "motion-modal-panel",
          sizeCls[size],
        )}
        data-state={presence.state}
      >
        {title && (
          <View className="flex flex-row items-center justify-between px-6 py-4 border-b border-rim shrink-0">
            <Heading level={2} nativeID={titleId} className="text-base font-semibold text-fg">
              {title}
            </Heading>
            <IconButton aria-label={t("common.close")} icon="x" onClick={onClose} />
          </View>
        )}
        <View className={flex ? "flex-1 min-h-0 flex flex-col" : "block flex-1 overflow-y-auto"}>
          {children}
        </View>
      </View>
    </Dialog>,
    document.body,
  );
}
