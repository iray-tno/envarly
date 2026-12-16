import { Icon as HozoIcon } from "@hozo/svg";
import { cn } from "../../lib/cn";
import { iconShapes } from "./iconShapes";

export type IconName = keyof typeof iconShapes;

export const iconNames = Object.keys(iconShapes) as IconName[];

interface IconProps {
  name: IconName;
  size?: 12 | 14 | 16 | 18 | 20 | 24 | 32 | 48;
  className?: string;
}

export function Icon({ name, size = 16, className }: IconProps) {
  return (
    <HozoIcon
      icon={iconShapes[name]}
      viewBox="0 0 16 16"
      size={size}
      strokeWidth={1.8}
      className={cn("inline-block shrink-0", className)}
    />
  );
}
