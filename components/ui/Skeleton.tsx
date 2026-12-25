export function Skeleton({ label }: { label: string }) {
  return (
    <div role="status" aria-label={label} className="curio-panel rounded-[20px] p-6 sm:p-10 space-y-4">
      {['h-4 w-24', 'h-10 w-2/3', 'h-4 w-full', 'h-4 w-5/6', 'h-14 w-full'].map((c) => (
        <div key={c} className={`curio-skeleton rounded-xl ${c}`} />
      ))}
    </div>
  );
}
