import type { ComponentProps, ReactNode } from "react";

// Optik zentral in globals.css (Klasse `field`).
const controlClass = "field";

type FieldShellProps = {
  id: string;
  label: string;
  hint?: string;
  errors?: string[];
  children: (describedBy: string | undefined, invalid: boolean) => ReactNode;
};

// Gemeinsamer Rahmen: Beschriftung, Eingabe, Hinweis und Fehler – sauber per
// aria-describedby verknüpft, damit Screenreader Hinweis und Fehler vorlesen.
function FieldShell({ id, label, hint, errors, children }: FieldShellProps) {
  const hasErrors = errors !== undefined && errors.length > 0;
  const hintId = hint ? `${id}-hint` : undefined;
  const errorId = hasErrors ? `${id}-error` : undefined;
  const describedBy = [hintId, errorId].filter(Boolean).join(" ") || undefined;
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-medium text-ink">
        {label}
      </label>
      {children(describedBy, hasErrors)}
      {hint && (
        <p id={hintId} className="text-xs text-ink-subtle">
          {hint}
        </p>
      )}
      {hasErrors && (
        <p id={errorId} className="text-sm text-danger">
          {errors.join(" ")}
        </p>
      )}
    </div>
  );
}

type CommonProps = {
  label: string;
  name: string;
  hint?: string;
  errors?: string[];
};

/** Beschriftetes Eingabefeld mit Hinweis und Fehlermeldungen. */
export function FormField({
  label,
  name,
  hint,
  errors,
  className,
  ...inputProps
}: ComponentProps<"input"> & CommonProps) {
  const id = `field-${name}`;
  return (
    <FieldShell id={id} label={label} hint={hint} errors={errors}>
      {(describedBy, invalid) => (
        <input
          id={id}
          name={name}
          aria-invalid={invalid || undefined}
          aria-describedby={describedBy}
          className={className ? `${controlClass} ${className}` : controlClass}
          {...inputProps}
        />
      )}
    </FieldShell>
  );
}

/** Mehrzeiliges Textfeld. */
export function TextAreaField({
  label,
  name,
  hint,
  errors,
  className,
  ...textareaProps
}: ComponentProps<"textarea"> & CommonProps) {
  const id = `field-${name}`;
  return (
    <FieldShell id={id} label={label} hint={hint} errors={errors}>
      {(describedBy, invalid) => (
        <textarea
          id={id}
          name={name}
          aria-invalid={invalid || undefined}
          aria-describedby={describedBy}
          className={className ? `${controlClass} ${className}` : controlClass}
          {...textareaProps}
        />
      )}
    </FieldShell>
  );
}

/** Auswahlliste. */
export function SelectField({
  label,
  name,
  hint,
  errors,
  options,
  className,
  ...selectProps
}: ComponentProps<"select"> &
  CommonProps & { options: { value: string; label: string }[] }) {
  const id = `field-${name}`;
  return (
    <FieldShell id={id} label={label} hint={hint} errors={errors}>
      {(describedBy, invalid) => (
        <select
          id={id}
          name={name}
          aria-invalid={invalid || undefined}
          aria-describedby={describedBy}
          className={className ? `${controlClass} ${className}` : controlClass}
          {...selectProps}
        >
          {options.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      )}
    </FieldShell>
  );
}
