// Fade the top edge over the first header-height of scrolling, including restored pages.
(() => {
  const root = document.documentElement;
  const mast = document.querySelector('.mast');
  let height = mast.offsetHeight;
  let frame = 0;
  let previous;
  function paint() {
    frame = 0;
    const strength = Math.min(1, Math.max(0, window.scrollY / Math.max(1, height)));
    if (strength !== previous) {
      root.style.setProperty('--edge-opacity', strength.toFixed(3));
      previous = strength;
    }
  }
  function schedule() {
    if (!frame) frame = requestAnimationFrame(paint);
  }
  window.addEventListener('scroll', schedule, {passive:true});
  window.addEventListener('resize', () => { height = mast.offsetHeight; schedule(); });
  window.addEventListener('pageshow', schedule);
  paint();
})();
