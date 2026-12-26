// Shown inside the dashboard frame while a dashboard page loads its data, so
// switching pages on a slow connection shows progress instead of freezing.
export default function DashboardLoading() {
  return (
    <div role="status" aria-live="polite" className="flex h-full min-h-[50vh] items-center justify-center p-8">
      <span
        aria-hidden="true"
        className="h-8 w-8 animate-spin rounded-full border-2 border-muted-foreground/30 border-t-[#5b5bd6] motion-reduce:animate-none"
      />
      <span className="sr-only">Loading</span>
    </div>
  );
}
