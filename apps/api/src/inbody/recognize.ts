import Anthropic from '@anthropic-ai/sdk';
import { zodOutputFormat } from '@anthropic-ai/sdk/helpers/zod';
import { inbodyReadingSchema, type InbodyReading } from '@pumpass/shared';

export type Recognizer = (image: ArrayBuffer, contentType: string) => Promise<InbodyReading>;

const PROMPT = `This is a photo of a printed InBody body composition result sheet. Copy these values from it:
- date: the test date as YYYY-MM-DD
- weightKg: weight
- muscleKg: skeletal muscle mass (SMM)
- fatKg: body fat mass
- fatPercent: percent body fat (PBF)
- bmi: body mass index
- visceralFat: visceral fat level, or visceral fat area if the sheet has no level
- basalMetabolicRate: basal metabolic rate in kcal
Masses are in kilograms: convert if the sheet prints pounds. Use the measured value, not the normal range printed next to it. Return null for anything that is missing or that you cannot read with certainty.`;

/** `null` без ключа API: тогда остаётся ручной ввод. */
export function claudeRecognizer(apiKey: string | undefined): Recognizer | null {
  if (!apiKey) return null;
  const client = new Anthropic({ apiKey });

  return async (image, contentType) => {
    const response = await client.messages.parse({
      model: 'claude-haiku-5-5',
      max_tokens: 16000,
      messages: [
        {
          role: 'user',
          content: [
            {
              type: 'image',
              source: {
                type: 'base64',
                media_type: contentType as 'image/jpeg' | 'image/png' | 'image/webp',
                data: Buffer.from(image).toString('base64'),
              },
            },
            { type: 'text', text: PROMPT },
          ],
        },
      ],
      output_config: { effort: 'medium', format: zodOutputFormat(inbodyReadingSchema) },
    });
    // Отказ или обрезанный ответ: цифрам из такого верить нельзя.
    if (response.stop_reason !== 'end_turn' || !response.parsed_output) {
      throw new Error(`No usable reading: ${response.stop_reason}`);
    }
    return response.parsed_output;
  };
}
