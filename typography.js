(() => {
  const text = document.getElementById('type-input');
  const size = document.getElementById('type-size');
  const value = document.getElementById('size-value');
  const tester = text.closest('.tester');
  let customSize = false;
  let width = 0;

  function fitText() {
    text.style.height = 'auto';
    const line = parseFloat(getComputedStyle(text).lineHeight);
    text.style.height = Math.min(text.scrollHeight + 2, Math.ceil(line * 4.5)) + 'px';
  }

  function syncSize() {
    const pixels = Math.round(parseFloat(getComputedStyle(text).fontSize));
    size.value = pixels;
    size.setAttribute('aria-valuetext', pixels + ' pixels');
    value.value = pixels + 'px';
    fitText();
  }

  size.addEventListener('input', () => {
    customSize = true;
    text.style.fontSize = size.value + 'px';
    syncSize();
  });
  text.addEventListener('input', fitText);
  new ResizeObserver(() => {
    if (tester.clientWidth === width) return;
    width = tester.clientWidth;
    if (customSize) fitText();
    else syncSize();
  }).observe(tester);
  size.closest('.size-control').hidden = false;
  syncSize();
  document.fonts.ready.then(fitText);
})();
