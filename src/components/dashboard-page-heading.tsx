export function DashboardPageHeading({
  title,
  description,
}: {
  title: string;
  description: string;
}) {
  return (
    <header className="border-b border-[var(--border-subtle)] pb-5">
      <h1 className="font-display text-2xl font-bold tracking-tight text-[var(--text-primary)] sm:text-3xl">
        {title}
      </h1>
      <p className="mt-1 max-w-3xl text-sm text-[var(--text-secondary)]">{description}</p>
    </header>
  );
}
