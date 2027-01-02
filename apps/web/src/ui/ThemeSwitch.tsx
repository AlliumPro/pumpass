import {
  setThemePreference,
  themePreferences,
  useThemePreference,
  type ThemePreference,
} from '../theme.ts';
import { Icon, type IconName } from './Icon.tsx';
import { SlideTrack } from './SlideTrack.tsx';

const options: Record<ThemePreference, { label: string; icon: IconName }> = {
  light: { label: 'Light', icon: 'sun' },
  system: { label: 'Auto', icon: 'auto' },
  dark: { label: 'Dark', icon: 'moon' },
};

export function ThemeSwitch() {
  const preference = useThemePreference();

  return (
    <div role="radiogroup" aria-label="Theme">
      <SlideTrack
        count={themePreferences.length}
        index={themePreferences.indexOf(preference)}
        className="bg-raised"
      >
        {themePreferences.map((item) => (
          <label
            key={item}
            className={`relative flex min-h-12 cursor-pointer items-center justify-center gap-1.5 rounded-full font-bold has-focus-visible:outline-3 has-focus-visible:outline-ink ${
              item === preference ? 'text-on-accent' : 'text-muted'
            }`}
          >
            <input
              type="radio"
              name="theme"
              value={item}
              checked={item === preference}
              onChange={() => setThemePreference(item)}
              className="sr-only"
            />
            <Icon name={options[item].icon} className="size-5" />
            {options[item].label}
          </label>
        ))}
      </SlideTrack>
    </div>
  );
}
