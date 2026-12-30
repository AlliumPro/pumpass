const MAX_PLATES = 8;

/** Сколько блинов висит на стороне грифа и сколько из них уже «взято». */
export function platesPerSide(done: number, total: number): { plates: number; filled: number } {
  const plates = Math.max(0, Math.min(total, MAX_PLATES));
  const share = total > 0 ? Math.max(0, Math.min(done / total, 1)) : 0;
  return { plates, filled: Math.floor(share * plates) };
}
