import {film} from './movie.js';
import {makeGlass} from './glass.js';
import {makeScore, readScore} from './score.js';

const el = id => document.getElementById(id);
const app = el('v5'), start = el('start'), toggle = el('toggle');
const progress = el('seek'), volume = el('volume');
const trackButton = el('track'), trackMenu = el('track-menu');
const trackOptions = trackMenu.querySelectorAll('[role=menuitemradio]');
const duration = Number(progress.max);
const recordings = {bells: './bells.m4a', strings: './strings.m4a'};
let current, audio, score, glass, pending, playbackFrame, idleTimer, messageTimer;
let ready = false, stopped = false, preview = true;

function clock(value) {
  const seconds = Math.floor(value);
  return Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0');
}
function notice(message, delay = 4000) {
  clearTimeout(messageTimer);
  el('notice').hidden = !message;
  el('notice').textContent = message;
  if (delay) messageTimer = setTimeout(() => { el('notice').hidden = true; }, delay);
}
function failure(error) {
  if (stopped) return;
  stopped = true;
  console.error(error);
  audio?.pause();
  notice('场景加载失败，请检查网络和浏览器的 WebGL 2 硬件加速。', 0);
  start.disabled = false;
  el('prompt').textContent = '重新加载';
  app.classList.add('cover');
  start.onclick = () => location.reload();
}
function showControls() {
  clearTimeout(idleTimer);
  app.classList.remove('quiet');
  if (trackMenu.hidden && !preview && audio && !audio.ended) {
    idleTimer = setTimeout(() => app.classList.add('quiet'), audio.paused ? 3000 : 1700);
  }
}
function draw(time) {
  if (stopped || !ready) return;
  try {
    const t = Math.min(duration, time);
    glass(t, score(t));
    progress.value = t;
    progress.style.setProperty('--fill', (100 * t / duration) + '%');
    el('elapsed').textContent = clock(t);
    progress.setAttribute('aria-valuetext', clock(t));
  } catch (error) {
    failure(error);
  }
}
function update() {
  // The media clock owns both image layers, even after a stalled tab or seek.
  playbackFrame = 0;
  if (preview || !ready || stopped) return;
  draw(audio.currentTime);
  if (!audio.paused) playbackFrame = requestAnimationFrame(update);
}
function schedule() {
  if (!playbackFrame) playbackFrame = requestAnimationFrame(update);
}
function reveal() {
  if (!preview) return;
  preview = false;
  app.classList.remove('cover');
  draw(audio.currentTime);
  showControls();
}
function syncUI() {
  const playing = !audio.paused;
  app.classList.toggle('playing', playing);
  toggle.setAttribute('aria-label', playing ? '暂停' : '播放');
  showControls();
  schedule();
}
function setVolume() {
  audio.volume = Number(volume.value);
  volume.style.setProperty('--fill', 100 * audio.volume + '%');
  const muted = audio.muted || !audio.volume;
  el('sound').classList.toggle('muted', muted);
  el('sound').setAttribute('aria-label', muted ? '取消静音' : '静音');
}
async function play() {
  if (!ready || stopped) return;
  reveal();
  const active = audio;
  if (active.ended || active.currentTime >= duration) active.currentTime = 0;
  try {
    await active.play();
  } catch (error) {
    if (active === audio && error.name !== 'AbortError') notice('音频未能播放，请选择另一条音轨或重新点击播放。');
  }
}
function pauseOrPlay() {
  if (!ready) return;
  if (audio.paused) play();
  else audio.pause();
}
function seek(seconds) {
  if (!ready) return;
  reveal();
  audio.currentTime = Math.max(0, Math.min(seconds, duration, audio.duration));
  schedule();
}

function displayTrack(id) {
  for (const option of trackOptions) {
    const selected = option.value === id;
    option.setAttribute('aria-checked', String(selected));
    if (selected) {
      const label = option.querySelector('span');
      el('track-name').replaceChildren(label.cloneNode(true));
      trackButton.setAttribute('aria-label', '选择音轨，当前为' + label.textContent);
    }
  }
}
function showTrackMenu(open, restoreFocus = false) {
  trackMenu.hidden = !open;
  trackButton.setAttribute('aria-expanded', String(open));
  if (open) {
    const active = trackMenu.querySelector('[aria-checked=true]') || trackMenu.querySelector('button:not([hidden])');
    active.focus();
  } else if (restoreFocus) trackButton.focus();
  showControls();
}
trackButton.onclick = () => showTrackMenu(trackMenu.hidden, true);
trackMenu.onclick = event => {
  const option = event.target.closest('button');
  if (!option) return;
  showTrackMenu(false, true);
  if (option.value === 'file') el('local').click();
  else if (option.value !== current || pending) changeTrack(option.value);
};
el('tracks').onkeydown = event => {
  if (!trackMenu.hidden && (event.key === 'Escape' || event.key === 'Tab')) {
    showTrackMenu(false, true);
    if (event.key === 'Escape') event.preventDefault();
    return;
  }
  if (!['ArrowUp', 'ArrowDown', 'Home', 'End'].includes(event.key)) return;
  event.preventDefault();
  const items = [...trackMenu.querySelectorAll('button:not([hidden])')];
  const index = items.indexOf(event.target);
  if (trackMenu.hidden) showTrackMenu(true);
  if (event.key === 'Home') items[0].focus();
  else if (event.key === 'End') items.at(-1).focus();
  else if (index >= 0) {
    const step = event.key === 'ArrowDown' ? 1 : -1;
    items[(index + step + items.length) % items.length].focus();
  }
};
function dismissTrackMenu(event) {
  if (!trackMenu.hidden && !el('tracks').contains(event.target)) showTrackMenu(false);
}
document.addEventListener('click', dismissTrackMenu);
document.addEventListener('focusin', dismissTrackMenu);

async function changeTrack(id, file) {
  const candidate = new Audio();
  if (pending) {
    if (pending.src.startsWith('blob:') && !Object.values(recordings).includes(pending.src)) {
      URL.revokeObjectURL(pending.src);
    }
    pending.removeAttribute('src');
    pending.load();
  }
  pending = candidate;
  candidate.preload = 'auto';
  let url = recordings[id];
  const abandon = message => {
    pending = null;
    if (file) URL.revokeObjectURL(url);
    notice(message, 6500);
  };
  // A plain static server may not implement byte ranges. Load each selected
  // recording once so that precise forward and backward seeks always work.
  if (file) url = URL.createObjectURL(file);
  else if (!url.startsWith('blob:')) {
    try {
      const response = await fetch(url);
      if (!response.ok) throw Error(response.status);
      const bytes = await response.blob();
      if (pending !== candidate) return;
      url = recordings[id] = URL.createObjectURL(bytes);
    } catch {
      if (pending === candidate) abandon('音频加载失败，请选择其他音轨或重新加载页面。');
      return;
    }
  }
  candidate.onerror = () => {
    if (candidate === pending) abandon('这条音轨无法读取，请切换听法或重新选择音频。');
    else if (candidate === audio) notice('音频加载中断，请切换音轨后重试。');
  };
  candidate.onloadedmetadata = () => {
    if (candidate !== pending) return;
    if (!Number.isFinite(candidate.duration) || Math.abs(candidate.duration - duration) > 2) {
      abandon('请选取约 4:24 的《快晴》初音ミク版录音。');
      return;
    }
    const resume = audio && !audio.paused;
    const position = audio?.currentTime ?? 0;
    const previous = audio;
    audio = candidate;
    pending = null;
    current = id;
    if (previous) {
      previous.pause();
      audio.muted = previous.muted;
      previous.removeAttribute('src');
      previous.load();
    }
    if (file) {
      if (recordings.custom) URL.revokeObjectURL(recordings.custom);
      trackMenu.querySelector('[value=custom]').hidden = false;
      recordings.custom = url;
    }
    displayTrack(id);
    notice('');
    setVolume();
    audio.currentTime = Math.min(position, audio.duration);
    audio.onplay = audio.onpause = audio.onended = () => { if (audio === candidate) syncUI(); };
    audio.onseeked = schedule;
    if (resume) play();
    syncUI();
    enable();
  };
  candidate.src = url;
}

function enable() {
  if (ready || !audio || !glass || stopped) return;
  ready = true;
  start.disabled = toggle.disabled = progress.disabled = false;
  el('prompt').textContent = '播放全曲';
}
function fullScreen() {
  const action = document.fullscreenElement ? document.exitFullscreen() : app.requestFullscreen?.();
  action?.catch(() => notice('浏览器无法进入全屏。'));
}
function mute() {
  if (!audio) return;
  if (Number(volume.value) === 0) {
    volume.value = .8;
    audio.muted = false;
  } else audio.muted = !audio.muted;
  setVolume();
}

toggle.onclick = start.onclick = pauseOrPlay;
el('stage').onclick = () => { if (trackMenu.hidden) pauseOrPlay(); };
el('sound').onclick = mute;
el('expand').onclick = fullScreen;
if (!document.fullscreenEnabled) el('expand').hidden = true;
volume.oninput = () => {
  if (!audio) return;
  audio.muted = false;
  setVolume();
};
progress.oninput = () => seek(Number(progress.value));
progress.onpointermove = event => {
  const rect = progress.getBoundingClientRect();
  const fraction = Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width));
  el('tip').value = clock(duration * fraction);
  el('tip').style.left = (fraction * 100) + '%';
  el('tip').hidden = false;
};
progress.onpointerleave = () => { el('tip').hidden = true; };
el('local').onchange = () => {
  const file = el('local').files[0];
  if (file) changeTrack('custom', file);
  el('local').value = '';
};
app.onpointermove = app.onpointerdown = app.onfocusin = showControls;
document.addEventListener('visibilitychange', () => { if (!document.hidden) schedule(); });
document.addEventListener('keydown', event => {
  if (event.ctrlKey || event.altKey || event.metaKey || !ready || !trackMenu.hidden || event.target === trackButton) return;
  if (event.code === 'Space' && event.target.tagName === 'BUTTON') return;
  if (event.code === 'Space') pauseOrPlay();
  else if (event.code === 'ArrowLeft') seek(audio.currentTime - 5);
  else if (event.code === 'ArrowRight') seek(audio.currentTime + 5);
  else if (event.code === 'KeyM') mute();
  else if (event.code === 'KeyF') fullScreen();
  else return;
  showControls();
  event.preventDefault();
});

async function json(file) {
  const response = await fetch('./' + file);
  if (!response.ok) throw Error(file + ' ' + response.status);
  return response.json();
}
async function init() {
  const [edition, timing] = await Promise.all([json('edition.json'), json('timing.json')]);
  if (edition.local) {
    recordings.original = './original.mp3';
    trackMenu.querySelector('[value=original]').hidden = false;
  }
  trackButton.disabled = false;
  changeTrack(edition.local ? 'original' : 'bells');
  el('prompt').textContent = '载入场景…';
  const mobile = matchMedia('(pointer:coarse)').matches;
  const height = mobile ? 540 : 720, harbourHeight = mobile ? 432 : 576;
  const [world, data] = await Promise.all([
    film(height * 16 / 9, height, timing, {first: 0, fps: 60, count: 15859, harbourHeight}), readScore(),
  ]);
  world.canvas.addEventListener('webglcontextlost', () => failure(Error('WebGL context lost')));
  score = makeScore(el('score'), timing.lines, data);
  el('prompt').textContent = '准备放映…';
  const compose = makeGlass(world, harbourHeight);
  // Warm the rain, terrace, flying type, sea and reflections while off stage.
  for (const t of [60, 50, 94, 101.3, 103.5, 142, 260, 2]) {
    await new Promise(requestAnimationFrame);
    compose(t, score(t));
  }
  await new Promise(requestAnimationFrame);
  glass = compose;
  el('prompt').textContent = '载入音轨…';
  enable();
}
init().catch(failure);
