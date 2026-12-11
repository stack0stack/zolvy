import { TokenSkeleton } from "@/components/page-loading";

/** Shown the moment a token is opened, so the tap is answered at once while its check is put together. */
export default function Loading() {
  return (
    <main className="mx-auto w-full max-w-[1320px] flex-1 px-4 pt-4 pb-10 lg:px-6">
      <TokenSkeleton />
    </main>
  );
}
