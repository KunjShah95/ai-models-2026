/* Everything the static pages run. src/build.py puts web/src/lib/trails.js in front of this file and writes dist/site.js. */
(() => {
  const c = document.querySelector('canvas.hall');
  if (c) {
    const f = c.dataset.focus;
    trails(c, { colors: c.dataset.colors.split(' '), focus: f ? +f : -1, horizon: +c.dataset.horizon || 0.62, start: 20 + (f ? +f * 3 : 0) });
  }
  // The board turns its leaves once, left to right, then stays still.
  const cells = [...document.querySelectorAll('.board .cell')];
  if (cells.length && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    const wheel = ' ABCDEFGHIKLMNOPRSTUVWY0123456789';
    const goal = cells.map((e) => e.dataset.c);
    const put = (e, ch) => e.querySelectorAll('b').forEach((b) => { b.textContent = ch; });
    let n = 0;
    const turn = () => {
      let left = 0;
      cells.forEach((e, i) => {
        const stop = 3 + (i * 7) % 5 + Math.floor(i / 2);
        if (n > stop) return;
        left++;
        put(e, n === stop ? goal[i] : wheel[(i * 11 + n * 3) % wheel.length]);
      });
      n++;
      if (left) setTimeout(turn, 70);
    };
    turn();
  }
})();
