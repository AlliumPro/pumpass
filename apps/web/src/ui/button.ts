const base =
  'inline-flex items-center justify-center gap-2 rounded-control px-6 text-center transition-transform active:scale-[0.98] disabled:opacity-50 motion-reduce:transition-none';

const variants = {
  primary:
    'grad-accent min-h-15 font-display text-2xl font-black text-on-accent uppercase shadow-card',
  secondary: 'surface min-h-12 font-bold text-ink',
};

export type ButtonVariant = keyof typeof variants;

/** Классы кнопки отдельно от компонента, чтобы так же оформлять ссылки. */
export function buttonClass(variant: ButtonVariant = 'primary'): string {
  return `${base} ${variants[variant]}`;
}
