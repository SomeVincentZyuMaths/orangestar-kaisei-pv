import {buildAirType as setType} from './score-airtype.js';

const unit=v=>Math.max(0,Math.min(1,v));
const smooth=v=>v*v*(3-2*v);
const entrance={
  lead:hero=>hero?.34:.62,
  sample(p,t){
    // The lens sees a smaller print nearer its vanishing point during the fade.
    // By the first sung vowel the print is legible and still moving forward.
    const approachEnd=p.start+(p.hero?.16:.26);
    const cut=1-unit((p.start-p.enter)/p.lead);
    const remaining=1-unit((t-p.enter)/(approachEnd-p.enter));
    const extra=(p.hero?.51:.65)*(1-.64*cut);
    const fade=unit((t-p.enter)/(p.hero?.27:.47));
    return {depth:1+extra*remaining*remaining,opacity:.83*cut+(1-.83*cut)*smooth(fade)};
  }
};
export function buildAirType(scene,lines,aspect,linearScene,softSides=false){
  return setType(scene,lines,aspect,linearScene,entrance,softSides);
}
