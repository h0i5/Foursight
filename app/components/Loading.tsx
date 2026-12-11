export default function Loading() {
  return (
    <div className="grid place-items-center py-24" role="status" aria-label="Loading">
      <span className="h-6 w-6 rounded-full border-2 border-muted border-t-brand animate-spin" />
    </div>
  );
}
