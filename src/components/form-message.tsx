/** Meldung oberhalb eines Formulars: Fehler (rot) oder Erfolg (grün). */
export function FormMessage({
  message,
  success,
}: {
  message?: string;
  success?: string;
}) {
  const text = message ?? success;
  return (
    <p
      aria-live="polite"
      className={`rounded-xl px-4 py-3 text-sm empty:hidden ${
        message ? "bg-danger-soft text-danger" : "bg-brand-soft text-brand"
      }`}
    >
      {text}
    </p>
  );
}
