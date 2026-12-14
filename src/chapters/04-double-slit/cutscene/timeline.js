// Narration-driven timeline. Each entry: say (subtitle chunk), pause (seconds), mark (named time).
// Chunk duration ~ words/2.55 s + ellipsis pauses, so the team's voice-over drops in per block.
const L = [
 {block:1},
 {mark:'b1'},{pause:0.8},
 {say:'This pattern disappears… the moment you find out which way the light went.'},{mark:'hookClick'},{pause:1.2},
 {mark:'rewind'},{pause:0.5},{mark:'title'},{pause:1.1},{mark:'titleOut'},{pause:0.2},
 {block:2},
 {mark:'b2'},{mark:'pebble'},{pause:1.2},
 {mark:'wall'},{say:'Ripples through two gaps spread out and meet.'},{pause:0.3},
 {mark:'twoSources'},{pause:0.6},
 {mark:'crests'},{say:'Crest on crest: twice as high.'},
 {mark:'flat'},{say:'Crest on dip: flat.'},
 {mark:'farside'},{say:'So on the far side: stripes.'},{mark:'friend'},
 {block:3},
 {mark:'b3'},{say:'Now light, one photon at a time.'},
 {mark:'firstPhoton'},{say:'Each lands as one dot. Where will the next one hit? Nobody knows.'},
 {mark:'predict'},{pause:1.8},{mark:'predictOut'},
 {mark:'stream'},{say:'Keep firing…'},{pause:0.3},
 {mark:'beat'},{pause:0.7},{mark:'reveal'},{pause:1.0},
 {say:'Stripes again. But each photon was alone.'},
 {block:4},
 {mark:'b4'},{mark:'quote'},{say:'Einstein hoped each photon secretly picks a slit, like a hidden coin.'},
 {mark:'coin'},{pause:0.8},
 {block:5},
 {mark:'b5'},{mark:'eyeIn'},{say:'Let’s check. A detector records each photon’s slit.'},
 {mark:'predict2'},{pause:1.8},{mark:'predict2Out'},
 {mark:'beat2'},{pause:0.7},{mark:'peekClick'},{pause:0.4},
 {mark:'peekStream'},{pause:2.6},
 {say:'Stripes gone. Any record of the path is enough.'},
 {mark:'unpeek'},{say:'Turn it off…'},
 {mark:'back'},{say:'…and they’re back.'},{pause:0.4},
 {block:6},
 {mark:'b6'},{say:'A qubit does the same. The Hadamard gate is our beam splitter.'},
 {mark:'h1'},{pause:0.2},
 {mark:'predict3'},{pause:1.8},{mark:'predict3Out'},
 {mark:'h2'},{say:'Twice without looking, the two paths meet…'},
 {mark:'cancel'},{say:'…and the 1s cancel.'},
 {mark:'zeros'},{say:'Always 0.'},{pause:2.3},
 {mark:'predict4'},{pause:1.8},{mark:'predict4Out'},
 {mark:'halfway'},{say:'Peek in the middle: 0 or 1.'},
 {mark:'fifty'},{say:'Fifty-fifty.'},{pause:2.4},
 {block:7},
 {mark:'b7'},{say:'A hidden coin gives fifty-fifty both ways.'},
 {mark:'key'},{say:'Only one idea explains the certain 0:'},
 {say:'before we measure, there is no hidden answer.'},{pause:0.6},
 {mark:'handover'},{mark:'endcard'},{pause:0.6},{mark:'end'},
];
export function buildTimeline(){
  let t=0.4; const subs=[], M={}, blocks=[]; let blk=0;
  for(const e of L){
    if(e.block){ blk=e.block; blocks.push({n:blk,t0:t}); continue; }
    if(e.mark){ M[e.mark]=t; continue; }
    if(e.pause){ t+=e.pause; continue; }
    const words=e.say.split(/\s+/).length, ell=(e.say.match(/…/g)||[]).length;
    const d=Math.max(1.5, words/2.55+ell*0.45+0.25);
    subs.push({t0:t,t1:t+d-0.12,text:e.say,friend:!!e.friend,block:blk}); t+=d;
  }
  blocks.forEach((b,i)=>b.t1=i<blocks.length-1?blocks[i+1].t0:t);
  return {subs,M,blocks,end:M.end};
}
