/** The skeletons a page shows while it is on its way, shared by each route's loading state and the page itself. */

export function TokenSkeleton() {
  return (
    <div aria-label="Loading token" className="flex flex-col gap-4">
      <div className="flex items-center gap-3">
        <div className="skeleton size-12 rounded-full" />
        <div className="flex-1">
          <div className="skeleton h-5 w-24" />
          <div className="skeleton mt-2 h-4 w-40" />
        </div>
      </div>
      <div className="skeleton h-10 w-48" />
      <div className="skeleton h-28 w-full rounded-[14px]" />
      <div className="skeleton h-[340px] w-full rounded-[14px]" />
    </div>
  );
}

/** A page's frame with one block standing in for its content. */
export function PageLoading({ width, label, height = "h-[560px]" }: { width: string; label: string; height?: string }) {
  return (
    <main className={`mx-auto w-full ${width} flex-1 px-4 pt-4 pb-10 lg:px-6`}>
      <div aria-label={label} className="flex flex-col gap-4">
        <div className="skeleton h-7 w-56 max-w-full" />
        <div className={`skeleton ${height} w-full rounded-[14px]`} />
      </div>
    </main>
  );
}
