export function Skeleton({ lines = 4, label }: { lines?: number; label: string }) {
  return (
    <div aria-busy="true">
      <p className="mb-3 text-sm text-muted">{label}</p>
      <div className="space-y-3">
        {Array.from({ length: lines }, (_, i) => (
          <div key={i} className="wr-skel h-4" style={{ width: `${95 - i * 9}%` }} />
        ))}
      </div>
    </div>
  );
}
