function Block({ className }: { className: string }) {
  return <div className={`animate-pulse rounded-card bg-surface/70 ${className}`} />;
}

export default function AdminLoading() {
  return (
    <div className="flex flex-col gap-7" aria-busy="true">
      <div className="h-8 w-28 animate-pulse rounded-pill bg-surface/70" />
      <Block className="h-44" />
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
        <Block className="h-28" />
        <Block className="h-28" />
        <Block className="h-28" />
      </div>
      <Block className="h-20" />
      <Block className="h-40" />
    </div>
  );
}
