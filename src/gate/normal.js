// The same tidy-up runs when the page is built and when she types, so both
// sides agree on what counts as the same answer.
const FILLER = new Set(['the', 'a', 'my', 'our', 'cafe', 'coffee', 'restaurant']);
const LETTERS = { ß: 'ss', ø: 'o', đ: 'd', ł: 'l', æ: 'ae', œ: 'oe', ı: 'i' };

export function normal(text) {
  const plain = String(text).normalize('NFKD').toLowerCase().replace(/[\u0300-\u036f]/g, '').replace(/[ßøđłæœı]/g, (c) => LETTERS[c]).replace(/['’‘`´]/g, '').normalize('NFC');
  const words = plain.match(/[\p{L}\p{M}\p{N}]+/gu) || [];
  const kept = words.filter((w) => !FILLER.has(w));
  return (kept.length ? kept : words).join('');
}
