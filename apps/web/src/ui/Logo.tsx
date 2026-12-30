export function Logo({ compact = false }: { compact?: boolean }) {
  return (
    <span className="flex items-center gap-3">
      <img src="/icon.svg" alt="" className={compact ? 'size-10' : 'size-14'} />
      <span
        className={`font-display leading-none font-black uppercase ${compact ? 'text-4xl' : 'text-5xl'}`}
      >
        PumpAss
      </span>
    </span>
  );
}
