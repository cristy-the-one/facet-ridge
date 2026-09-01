export function BootScreen() {
  return (
    <main className="flex h-dvh flex-col justify-end bg-bg p-6 md:justify-center md:p-10">
      <p className="mb-3 text-xs font-medium tracking-[0.22em] text-moss uppercase">
        Low-poly overflight
      </p>
      <h1 className="font-display text-5xl leading-[0.9] font-bold tracking-tight text-fg">
        Facet Ridge
      </h1>
      <p className="mt-4 max-w-sm text-sm text-muted">Preparing the ridge…</p>
    </main>
  );
}
