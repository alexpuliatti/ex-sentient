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

  if (video.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA) load();
  if (!video.paused) watch();
  video.addEventListener('loadeddata', load);
  video.addEventListener('playing', () => { load(); watch(); });
  video.addEventListener('seeked', () => show(video.currentTime));
  video.addEventListener('timeupdate', () => {
    if (!video.requestVideoFrameCallback || video.paused) show(video.currentTime);
  });
}

const videos = document.querySelectorAll('video');
const visibleVideos = new Set();
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

function syncPlayback(video) {
  if (visibleVideos.has(video) && !document.hidden && !reducedMotion.matches) {
    video.play().catch(() => {
      // The poster stays visible if the browser blocks autoplay.
    });
  } else {
    video.pause();
  }
}

const observer = new IntersectionObserver(entries => {
  for (const {target: video, isIntersecting} of entries) {
    if (isIntersecting) visibleVideos.add(video);
    else visibleVideos.delete(video);
    syncPlayback(video);
  }
});

for (const video of videos) {
  video.autoplay = !reducedMotion.matches;
  const study = video.closest('[data-study]');
  if (study) connectPhoto(study, video);
  observer.observe(video);
}

reducedMotion.addEventListener('change', () => {
  for (const video of videos) {
    video.autoplay = !reducedMotion.matches;
    syncPlayback(video);
  }
});
document.addEventListener('visibilitychange', () => visibleVideos.forEach(syncPlayback));

const sceneButtons = document.querySelectorAll('[data-scene]');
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
