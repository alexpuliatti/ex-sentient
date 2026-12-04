// Fade the top edge over the first header-height of scrolling, including restored pages.
(() => {
  const root = document.documentElement;
  const mast = document.querySelector('.mast');
  const page = document.querySelector('.frame');
  let height = mast.offsetHeight;
  let frame = 0;
  let previous;
  function paint() {
    frame = 0;
    const distance = Math.max(0, window.scrollY, page.scrollTop);
    const strength = Math.min(1, distance / Math.max(1, height));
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
  // The mobile gallery scrolls inside the safe area. Keep its offset with this history entry.
  let saveTimer;
  function rememberScroll() {
    clearTimeout(saveTimer);
    if (page.scrollHeight > page.clientHeight && history.state?.galleryScrollTop !== page.scrollTop) {
      history.replaceState({...history.state, galleryScrollTop:page.scrollTop}, '');
    }
  }
  page.addEventListener('scroll', () => {
    schedule();
    clearTimeout(saveTimer);
    saveTimer = setTimeout(rememberScroll, 250);
  }, {passive:true});
  page.addEventListener('click', event => {
    if (event.target.closest('a[href]')) rememberScroll();
  });
  window.addEventListener('pageshow', event => {
    const navigation = performance.getEntriesByType('navigation')[0];
    if (!event.persisted && navigation?.type !== 'navigate' && Number.isFinite(history.state?.galleryScrollTop)) {
      page.scrollTop = history.state.galleryScrollTop;
    }
    schedule();
  });
  paint();
})();
