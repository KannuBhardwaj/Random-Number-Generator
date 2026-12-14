// PCG32 (pcg32_random_r, O'Neill). Same generator + mapping as the live demo:
// one bit per peg = top bit of each 32-bit output, 1 = right, 0 = left.
const MASK = (1n << 64n) - 1n;
const MULT = 6364136223846793005n;

export class PCG32 {
  private state = 0n;
  private inc: bigint;
  constructor(seed: bigint | number, stream: bigint | number = 54n) {
    this.inc = ((BigInt(stream) << 1n) | 1n) & MASK;
    this.next();
    this.state = (this.state + BigInt(seed)) & MASK;
    this.next();
  }
  next(): number {
    const old = this.state;
    this.state = (old * MULT + this.inc) & MASK;
    const xs = Number((((old >> 18n) ^ old) >> 27n) & 0xffffffffn);
    const rot = Number(old >> 59n);
    return ((xs >>> rot) | (xs << ((-rot) & 31))) >>> 0;
  }
  bit(): 0 | 1 {
    return (this.next() >>> 31) as 0 | 1;
  }
}
