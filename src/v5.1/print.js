import * as THREE from 'three';
import {makeScore, readScore} from './score.js';
import {makeGlass} from './glass.js';
import {makeGrade} from './grade.js';

export async function composite(world, timing) {
  const [data, grade] = await Promise.all([readScore(), makeGrade(world)]);
  if (timing.cleanScene) return time => grade(time, null);
  const ink = document.createElement('canvas');
  ink.width = 1920;
  ink.height = 1080;
  const score = makeScore(ink, timing.lines, data);
  const texture = new THREE.CanvasTexture(ink);
  texture.premultiplyAlpha = true;
  texture.generateMipmaps = false;
  texture.minFilter = texture.magFilter = THREE.NearestFilter;
  const glass = makeGlass(world, ink.height, grade, texture);
  return (time, videoRange = false) => {
    const layout = score(time);
    texture.needsUpdate = true;
    glass(time, layout, videoRange);
  };
}

// Encode directly from the WebGL output. There is no screen recording, wall
// clock, or intermediate JPEG. Consecutive timestamps are checked before muxing.
export async function recordFrames(renderer, draw, job, post) {
  const {width, height, first, count, fps} = job;
  const config = {
    codec: 'avc1.64002a', width, height, framerate: fps,
    bitrateMode: 'quantizer', latencyMode: 'quality',
    hardwareAcceleration: 'prefer-hardware',
    avc: {format: 'annexb'},
  };
  const {supported} = await VideoEncoder.isConfigSupported(config);
  if (!supported) throw Error('Unsupported AVC encoder: ' + config.hardwareAcceleration);
  let failure, delivered = 0, pending = Promise.resolve();
  const packets = [];
  const stamp = i => Math.round(i*1000000/fps);
  const encoder = new VideoEncoder({
    error(error) { failure = error; },
    output(chunk) {
      if (chunk.timestamp !== stamp(delivered)) {
        failure = Error('Unexpected frame order at ' + (first+delivered));
        return;
      }
      const bytes = new Uint8Array(chunk.byteLength);
      chunk.copyTo(bytes);
      packets.push(bytes);
      delivered++;
      if (packets.length === 12 || delivered === count) {
        const url = '/packet?from=' + (delivered-packets.length) + '&frames=' + delivered;
        const payload = new Blob(packets);
        pending = pending.then(() => post(url, payload)).catch(error => { failure = error; });
        packets.length = 0;
      }
    },
  });
  encoder.configure(config);
  await post('/begin');
  for (let i = 0; i < count; i++) {
    while (!failure && encoder.encodeQueueSize >= 5) {
      await new Promise(resolve => setTimeout(resolve, 2));
    }
    if (failure) throw failure;
    draw((first+i)/fps, true);
    const frame = new VideoFrame(renderer.domElement, {timestamp: stamp(i), duration: stamp(i+1)-stamp(i)});
    encoder.encode(frame, {keyFrame: i % (2*fps) === 0, avc: {quantizer: 18}});
    frame.close();
    if (i % 60 === 59) await pending;
  }
  await encoder.flush();
  encoder.close();
  await pending;
  if (failure) throw failure;
  if (delivered !== count) throw Error('Missing frames, received ' + delivered + ' of ' + count);
  await post('/complete');
}
