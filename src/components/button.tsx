import type { ComponentProps } from "react";

// Knöpfe – und dieselbe Optik für Links (`buttonStyles`), z. B. "Registrieren".
// Farben kommen aus den Design-Tokens (globals.css).

const variants = {
  primary:
    "bg-brand-fill text-on-brand-fill shadow-soft hover:bg-brand-fill-hover",
  // `btn`/`btn-secondary`: Haken für Farbschemata (globals.css), keine eigene Optik.
  secondary:
    "btn-secondary border border-line-strong bg-surface text-ink hover:border-ink-subtle hover:bg-surface-muted",
  ghost: "text-ink-muted hover:bg-surface-muted hover:text-ink",
  danger: "border border-danger/40 bg-surface text-danger hover:bg-danger-soft",
} as const;

const sizes = {
  sm: "min-h-9 gap-1.5 px-3 text-sm",
  md: "min-h-11 gap-2 px-4 text-sm",
  lg: "min-h-12 gap-2 px-6 text-base",
} as const;

export type ButtonVariant = keyof typeof variants;
export type ButtonSize = keyof typeof sizes;

export function buttonStyles(
  variant: ButtonVariant = "primary",
  size: ButtonSize = "md",
  className = "",
) {
  return `btn inline-flex items-center justify-center rounded-xl font-medium transition duration-150 active:scale-[0.98] disabled:pointer-events-none disabled:opacity-50 ${variants[variant]} ${sizes[size]} ${className}`;
}

type ButtonProps = ComponentProps<"button"> & {
  variant?: ButtonVariant;
  size?: ButtonSize;
};

export function Button({
  variant = "primary",
  size = "md",
  className = "",
  ...props
}: ButtonProps) {
  return (
    <button className={buttonStyles(variant, size, className)} {...props} />
  );
}
