const tones = {
  neutral: "bg-surface-muted text-ink-muted",
  draft: "bg-warning-soft text-warning",
  preview: "bg-brand-soft text-brand",
  success: "bg-brand-soft text-brand",
} as const;

export function Badge({
  children,
  tone = "neutral",
}: {
  children: string;
  tone?: keyof typeof tones;
}) {
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium whitespace-nowrap ${tones[tone]}`}
    >
      {children}
    </span>
  );
}
