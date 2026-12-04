const clips = Array.from(document.querySelectorAll('[data-motion]'));
const studies = clips.filter(clip => clip.hasAttribute('data-study'));
const sequence = document.getElementById('sequence');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const sceneButtons = Array.from(document.querySelectorAll('[data-scene]'));
let current = null;
let scrollingTo = null;
let scrollTimer;
let settleTimer;
let resumeOnReturn = false;
sequence.checked = !reduced.matches;

// Each atlas contains transparent versions of the same rendered frames. The wordmark
// stays vector-sharp while the superscript on the photograph follows the video clock.
function connectPhoto(clip, video) {
  const atlas = clip.querySelector('[data-atlas]');
  const rest = clip.querySelector('[data-rest]');
  const crop = clip.querySelector('[data-crop]');
  const unit = Number(atlas.dataset.unit);
  const count = Number(clip.dataset.frames);
  let ready = false;
  let frame = -1;
  let callback = null;
  let loading = false;

  function show(seconds) {
    if (!ready) return;
    const next = Math.min(count - 1, Math.max(0, Math.floor(seconds * 30 + 0.0001)));
    if (next === frame) return;
    frame = next;
    atlas.setAttribute('x', -(frame % 16) * unit);
    atlas.setAttribute('y', -Math.floor(frame / 16) * unit);
  }

  function load() {
    if (ready || loading) return;
    loading = true;
    atlas.addEventListener('load', () => {
      ready = true;
      show(video.currentTime);
      crop.setAttribute('visibility', 'visible');
      rest.setAttribute('visibility', 'hidden');
    }, {once:true});
    atlas.setAttribute('href', atlas.dataset.atlas);
  }

  function watch() {
    if (callback !== null || !video.requestVideoFrameCallback) return;
    callback = video.requestVideoFrameCallback((time, meta) => {
      callback = null;
      show(meta.mediaTime);
      if (!video.paused && !video.ended) watch();
    });
  }

  video.addEventListener('loadeddata', load);
  video.addEventListener('playing', () => { load(); watch(); });
  video.addEventListener('seeked', () => show(video.currentTime));
  video.addEventListener('timeupdate', () => {
    if (!video.requestVideoFrameCallback || video.paused) show(video.currentTime);
  });
}

function activate(clip) {
  current = clip;
  for (const other of clips) {
    if (other !== clip) other.querySelector('video').pause();
  }
}

function start(clip, fromStart = false) {
  activate(clip);
  const video = clip.querySelector('video');
  if (fromStart || video.ended) video.currentTime = 0;
  video.play().catch(() => {
    // Native controls stay available when the browser blocks autoplay.
  });
}

function visibleClip() {
  const centre = innerHeight / 2;
  let nearest = null;
  let best = Infinity;
  for (const clip of clips) {
    const {top, bottom, height} = clip.getBoundingClientRect();
    const shown = Math.min(bottom, innerHeight) - Math.max(top, 0);
    if (shown < Math.min(height, innerHeight) * .4) continue;
    const distance = Math.abs((top + bottom) / 2 - centre);
    if (distance < best) {
      best = distance;
      nearest = clip;
    }
  }
  return nearest;
}

function followViewport() {
  if (document.hidden || document.fullscreenElement || scrollingTo) return;
  if (current?.querySelector('video').webkitDisplayingFullscreen) return;
  const clip = visibleClip();
  if (clip === current) return;
  if (clip && sequence.checked) start(clip);
  else activate(clip);
}

function settle() {
  clearTimeout(scrollTimer);
  scrollTimer = setTimeout(followViewport, 90);
}

function cancelFollow() {
  scrollingTo = null;
  clearTimeout(settleTimer);
}

// Keep playback controls in the caption, so idle films show an uninterrupted colour field.
function addControls(clip, video) {
  const label = video.getAttribute('aria-label').split('.')[0];
  const bar = document.createElement('span');
  bar.className = 'transport';
  bar.innerHTML = '<button class="toggle-play" type="button">Play</button><input type="range" min="0" max="1" step=".001" value="0" disabled><button class="fullscreen" type="button" title="Full screen"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M1.5 6V1.5H6m4 0h4.5V6m0 4v4.5H10m-4 0H1.5V10"/></svg></button>';
  const toggle = bar.querySelector('.toggle-play');
  const scrub = bar.querySelector('input');
  const fullscreen = bar.querySelector('.fullscreen');
  let bufferingForSeek = false;
  let requestedTime = 0;
  scrub.setAttribute('aria-label', 'Seek ' + label);
  fullscreen.setAttribute('aria-label', 'Full screen for ' + label);

  function togglePlayback() {
    if (video.paused || video.ended) start(clip, video.ended);
    else video.pause();
    update();
  }
  function update() {
    const action = video.paused || video.ended ? 'Play' : 'Pause';
    toggle.textContent = action;
    toggle.setAttribute('aria-label', action + ' ' + label);
    if (Number.isFinite(video.duration) && video.duration > 0) {
      scrub.disabled = false;
      scrub.value = video.currentTime / video.duration;
      scrub.setAttribute('aria-valuetext', video.currentTime.toFixed(1) + ' of ' + video.duration + ' seconds');
    }
  }

  async function scrubVideo() {
    requestedTime = Number(scrub.value) * video.duration;
    video.pause();
    if (bufferingForSeek) return;
    const ranges = video.seekable;
    const source = video.currentSrc;
    if (!source.startsWith('http') || !requestedTime || (ranges.length && ranges.end(ranges.length - 1) >= requestedTime)) {
      video.currentTime = requestedTime;
      return;
    }
    // Some static hosts serve MP4s without byte ranges. A complete local copy
    // gives the browser a seekable source at the same resolution.
    bufferingForSeek = true;
    try {
      const response = await fetch(source);
      if (!response.ok) throw new Error('Video is unavailable');
      const url = URL.createObjectURL(await response.blob());
      video.addEventListener('loadedmetadata', () => {
        video.currentTime = requestedTime;
        bufferingForSeek = false;
      }, {once:true});
      video.src = url;
    } catch {
      bufferingForSeek = false;
      video.currentTime = requestedTime;
    }
  }

  video.controls = false;
  toggle.addEventListener('click', togglePlayback);
  video.addEventListener('click', () => { if (!document.fullscreenElement) togglePlayback(); });
  scrub.addEventListener('input', scrubVideo);
  fullscreen.addEventListener('click', async () => {
    if (video.requestFullscreen) {
      try { await video.requestFullscreen(); } catch { /* A browser can restrict fullscreen. */ }
    } else video.webkitEnterFullscreen?.();
  });
  if (!video.requestFullscreen && !video.webkitEnterFullscreen) fullscreen.hidden = true;
  document.addEventListener('fullscreenchange', () => { video.controls = document.fullscreenElement === video; });
  for (const event of ['loadedmetadata', 'play', 'pause', 'timeupdate', 'ended']) video.addEventListener(event, update);
  const caption = clip.querySelector('figcaption');
  caption.classList.add('with-controls');
  caption.firstElementChild.after(bar);
  update();
}

function finishAdvance() {
  const next = scrollingTo;
  cancelFollow();
  if (next && sequence.checked && !document.hidden && visibleClip() === next) start(next, true);
  else followViewport();
}

window.addEventListener('scroll', settle, {passive:true});
window.addEventListener('scrollend', () => { if (scrollingTo) finishAdvance(); });
window.addEventListener('resize', settle);
window.addEventListener('wheel', cancelFollow, {passive:true});
window.addEventListener('touchstart', cancelFollow, {passive:true});
window.addEventListener('keydown', event => {
  if (['PageUp','PageDown','ArrowUp','ArrowDown','Home','End'].includes(event.key)) cancelFollow();
});

for (const clip of clips) {
  const video = clip.querySelector('video');
  addControls(clip, video);
  if (clip.dataset.study) connectPhoto(clip, video);
  video.addEventListener('play', () => { if (!video.paused) activate(clip); });
  video.addEventListener('ended', () => {
    const index = studies.indexOf(clip);
    const next = index >= 0 && studies[index + 1];
    if (!next || !sequence.checked || current !== clip || document.hidden || visibleClip() !== clip) return;
    if (document.fullscreenElement || video.webkitDisplayingFullscreen) return;
    // Advance in reading order only while the viewer is watching this sequence.
    // A manual scroll takes priority over the automatic move.
    scrollingTo = next;
    next.scrollIntoView({block:'center', behavior:reduced.matches ? 'instant' : 'smooth'});
    clearTimeout(settleTimer);
    settleTimer = setTimeout(finishAdvance, 1100);
  });
}

sequence.addEventListener('change', () => {
  cancelFollow();
  const clip = visibleClip();
  if (sequence.checked && clip) start(clip);
  else {
    activate(null);
    followViewport();
  }
});
reduced.addEventListener('change', event => {
  if (event.matches) {
    sequence.checked = false;
    cancelFollow();
    activate(null);
  }
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    const video = current?.querySelector('video');
    resumeOnReturn = video && !video.paused;
    video?.pause();
  } else if (resumeOnReturn && current && current === visibleClip()) {
    start(current);
    resumeOnReturn = false;
  } else followViewport();
});
window.addEventListener('pageshow', settle);
settle();

sceneButtons.forEach(button => button.addEventListener('click', () => {
  const scene = button.dataset.scene;
  for (const backdrop of document.querySelectorAll('.backdrop')) {
    backdrop.src = 'assets/backdrops/' + scene + '.webp';
    backdrop.alt = 'Ex Sentient on ' + button.textContent.trim().toLowerCase();
  }
  sceneButtons.forEach(other => other.setAttribute('aria-pressed', String(other === button)));
}));
document.querySelectorAll('[data-color]').forEach(button => {
  button.addEventListener('click', async () => {
    const value = button.dataset.color;
    const status = document.getElementById('color-status');
    try {
      await navigator.clipboard.writeText(value);
      status.textContent = value + ' copied.';
    } catch {
      const range = document.createRange();
      range.selectNodeContents(button.querySelector('code'));
      const selection = window.getSelection();
      selection.removeAllRanges();
      selection.addRange(range);
      status.textContent = value + ' selected. Use your device’s copy command.';
    }
  });
});
