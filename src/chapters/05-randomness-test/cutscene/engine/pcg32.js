const MASK = (1n<<64n)-1n, MULT = 6364136223846793005n;
export class PCG32 {
  constructor(seed, seq=54n){ this.state=0n; this.inc=((BigInt(seq)<<1n)|1n)&MASK; this.next(); this.state=(this.state+BigInt(seed))&MASK; this.next(); }
  next(){ const old=this.state; this.state=(old*MULT+this.inc)&MASK;
    const xs=Number((((old>>18n)^old)>>27n)&0xffffffffn); const rot=Number(old>>59n);
    return ((xs>>>rot)|(xs<<((-rot)&31)))>>>0; }
  bit(){ return this.next()>>>31; }
}
