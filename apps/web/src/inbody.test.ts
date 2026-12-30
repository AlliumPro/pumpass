import { describe, expect, it } from 'vitest';
import { applyReading, toInbodyInput, type InbodyDraft } from './inbody.ts';

const empty: InbodyDraft = { date: '2030-03-01', photoId: null, values: {}, note: '' };

describe('toInbodyInput', () => {
  it('accepts a comma and leaves missing values empty', () => {
    expect(toInbodyInput({ ...empty, values: { weightKg: '82,4', bmi: '' } })).toMatchObject({
      weightKg: 82.4,
      bmi: null,
      note: null,
    });
  });

  it('rejects an empty result and text instead of a number', () => {
    expect(toInbodyInput(empty)).toBeNull();
    expect(toInbodyInput({ ...empty, values: { weightKg: 'eighty' } })).toBeNull();
  });
});

describe('applyReading', () => {
  it('keeps what the photo does not show', () => {
    const draft = { ...empty, values: { bmi: '24', weightKg: '80' } };
    const reading = {
      date: 'March',
      weightKg: 82,
      muscleKg: null,
      fatKg: null,
      fatPercent: null,
      bmi: null,
      visceralFat: null,
      basalMetabolicRate: null,
    };
    expect(applyReading(draft, reading)).toMatchObject({
      date: '2030-03-01',
      values: { bmi: '24', weightKg: '82' },
    });
  });
});
