import {ease,frameCamera as previous,terraceIntro} from './original-direction.js';
import {overlook} from './reprise-direction.js';
export * from './original-direction.js';

export function frameCamera(camera,t,plane){
  const [start,end]=terraceIntro;
  if(t<start || t>=end)return previous(camera,t,plane);
  // A slow slide under the arch. The lamp passes the near palm in parallax.
  const u=.32*(t-start)/(end-start)+.68*ease(start,end,t);
  return overlook(camera,-.63+.56*u,1.45+.42*u,6.36-.48*u,
    -.04+.34*u,.91+1.21*u,-6.8-1.9*u,46.1-1.9*u,.52-.76*u);
}
