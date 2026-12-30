import { afterEach, describe, expect, it, vi } from 'vitest';
import { claudeRecognizer } from './recognize.ts';

const reading = {
  date: '2030-03-01',
  weightKg: 82,
  muscleKg: 38.5,
  fatKg: null,
  fatPercent: 14.6,
  bmi: null,
  visceralFat: 6,
  basalMetabolicRate: 1850,
};

/** Подменяет сеть: настоящий ключ и платные запросы тестам не нужны. */
function answer(stopReason: string, text: string) {
  const fetch = vi.fn(async (_url: unknown, init?: RequestInit) => {
    sent.push(JSON.parse(String(init?.body)));
    return Response.json({
      id: 'msg_test',
      type: 'message',
      role: 'assistant',
      model: 'claude-haiku-5-5',
      content: [{ type: 'text', text }],
      stop_reason: stopReason,
      stop_sequence: null,
      usage: { input_tokens: 1, output_tokens: 1 },
    });
  });
  vi.stubGlobal('fetch', fetch);
}
let sent: { model: string; messages: unknown; output_config: unknown }[] = [];

afterEach(() => {
  vi.unstubAllGlobals();
  sent = [];
});

const image = new Uint8Array([0xff, 0xd8, 0xff]).buffer;

describe('claudeRecognizer', () => {
  it('is off without a key', () => {
    expect(claudeRecognizer(undefined)).toBeNull();
  });

  it('sends the photo and returns the numbers', async () => {
    answer('end_turn', JSON.stringify(reading));
    await expect(claudeRecognizer('test-key')!(image, 'image/jpeg')).resolves.toEqual(reading);

    expect(sent[0]).toMatchObject({
      model: 'claude-haiku-5-5',
      output_config: { format: { type: 'json_schema' } },
      messages: [{ content: [{ type: 'image', source: { media_type: 'image/jpeg' } }, {}] }],
    });
  });

  it('does not trust a refusal', async () => {
    answer('refusal', '');
    await expect(claudeRecognizer('test-key')!(image, 'image/jpeg')).rejects.toThrow();
  });
});
