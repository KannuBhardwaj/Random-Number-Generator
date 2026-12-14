// Observed one-bit statistics. Order-blind (histogram) vs order-aware (adjacent pairs).
export function stats(bits, n = bits.length) {
  n = Math.min(n, bits.length);
  let ones = 0; const pairs = [0, 0, 0, 0]; // 00,01,10,11 (first bit, next bit), overlapping pairs
  for (let i = 0; i < n; i++) { ones += bits[i]; if (i > 0) pairs[bits[i - 1] * 2 + bits[i]]++; }
  const zeros = n - ones, p = n ? ones / n : 0;
  const H = (p <= 0 || p >= 1) ? 0 : -(p * Math.log2(p) + (1 - p) * Math.log2(1 - p));
  const np = Math.max(0, n - 1);
  return { n, zeros, ones, H, pairs, pairShare: pairs.map(c => np ? c / np : 0) };
}
