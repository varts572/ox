export function PropertyCardSkeleton() {
  return (
    <article
      aria-hidden="true"
      className="bg-surface rounded-[22px] border border-line-subtle shadow-card flex flex-col overflow-hidden"
    >
      <div className="aspect-[16/10] w-full animate-pulse bg-surface-subtle" />

      <div className="p-4 sm:p-5 flex flex-col flex-1">
        <div className="flex items-center gap-2">
          <div className="h-6 w-20 rounded-sm animate-pulse bg-surface-subtle" />
          <div className="h-5 w-32 rounded-sm animate-pulse bg-surface-subtle" />
        </div>

        <div className="mt-3 space-y-2">
          <div className="h-6 w-11/12 rounded-sm animate-pulse bg-surface-subtle" />
          <div className="h-6 w-2/3 rounded-sm animate-pulse bg-surface-subtle" />
        </div>

        <div className="mt-2.5 h-6 w-36 rounded-sm animate-pulse bg-surface-subtle" />

        <div className="mt-4 p-3 rounded-xl bg-surface-subtle/60 grid grid-cols-2 gap-2.5">
          <div className="h-5 rounded-sm animate-pulse bg-surface-subtle" />
          <div className="h-5 rounded-sm animate-pulse bg-surface-subtle" />
          <div className="h-5 rounded-sm animate-pulse bg-surface-subtle" />
          <div className="h-5 rounded-sm animate-pulse bg-surface-subtle" />
        </div>

        <div className="mt-5 pt-1 flex items-center gap-2.5">
          <div className="h-[48px] flex-1 rounded-pill animate-pulse bg-surface-subtle" />
          <div className="h-[48px] w-32 rounded-pill animate-pulse bg-surface-subtle" />
        </div>
      </div>
    </article>
  );
}
