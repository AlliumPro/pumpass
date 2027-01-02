import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const css = readFileSync(fileURLToPath(new URL('./theme.css', import.meta.url)), 'utf8');

function readTokens(block: string): Record<string, string> {
  const pairs = block.matchAll(/--([\w-]+):\s*(#[0-9a-f]{6});/g);
  return Object.fromEntries([...pairs].map(([, name, value]) => [name, value]));
}

const [lightBlock = '', darkBlock = ''] = css.split('@theme')[0]!.split(":root[data-theme='dark']");
const light = readTokens(lightBlock);
const themes = { light, dark: { ...light, ...readTokens(darkBlock) } };

function luminance(hex: string): number {
  const [r = 0, g = 0, b = 0] = [1, 3, 5].map((start) => {
    const channel = parseInt(hex.slice(start, start + 2), 16) / 255;
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: string, b: string): number {
  const [high = 0, low = 0] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (high + 0.05) / (low + 0.05);
}

const kinds = ['push', 'pull', 'leg', 'upper', 'lower'];
// У градиента проверяются все его опорные цвета: подпись может лечь на любой.
const textPairs = [
  ...['ink', 'muted', 'ghost'].flatMap((text) => [
    [text, 'bg'],
    [text, 'card'],
  ]),
  ['ink', 'raised'],
  ['muted', 'raised'],
  ...['accent', 'sun', 'rose'].map((fill) => ['on-accent', fill]),
  ...kinds.flatMap((kind) => [
    [`on-${kind}`, kind],
    [`on-${kind}`, `${kind}-2`],
  ]),
];

describe.each(Object.entries(themes))('%s theme', (_, tokens) => {
  it.each(textPairs)('keeps %s on %s readable', (text = '', background = '') => {
    expect(contrast(tokens[text]!, tokens[background]!)).toBeGreaterThanOrEqual(4.5);
  });

  // Столбики и линии графиков — не текст, им достаточно 3:1.
  it.each(['chart-from', 'chart-to'])('keeps %s visible on a card', (mark) => {
    expect(contrast(tokens[mark]!, tokens.card!)).toBeGreaterThanOrEqual(3);
  });
});
