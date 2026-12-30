/** Сигнальная лента над таймером отдыха: чем длиннее, тем больше отдыха прошло. */
export function RestBar({ progress }: { progress: number }) {
  const percent = Math.round(Math.max(0, Math.min(progress, 1)) * 100);

  return (
    <div
      role="progressbar"
      aria-label="Отдых"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={percent}
      className="h-2.5 bg-line"
    >
      <div className="hazard h-full" style={{ width: `${percent}%` }} />
    </div>
  );
}
