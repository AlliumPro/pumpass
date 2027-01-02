type Props = { value: string; gyms: string[]; onChange: (value: string) => void };

/** Зал необязателен. Уже известные — кнопками, новый вписывается рукой. */
export function GymField({ value, gyms, onChange }: Props) {
  return (
    <div className="flex flex-col gap-1.5">
      <input
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder="Gym (optional)"
        aria-label="Gym"
        maxLength={80}
        className="field"
      />
      {gyms.length > 0 && (
        <div role="group" aria-label="Known gyms" className="flex flex-wrap gap-1.5">
          {gyms.map((gym) => (
            <button
              key={gym}
              type="button"
              aria-pressed={gym === value}
              onClick={() => onChange(gym === value ? '' : gym)}
              className={`min-h-12 rounded-full px-4 font-bold ${
                gym === value ? 'grad-accent text-on-accent' : 'surface'
              }`}
            >
              {gym}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
