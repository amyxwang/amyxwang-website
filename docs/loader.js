// The loading screen for every page but the front page, which has its own copy. It only appears when a page is slow to load
(function () {
    document.currentScript.insertAdjacentHTML('afterend', `<div class="loader" role="status" aria-label="Loading"><div class="cast">
        <svg class="draw" viewBox="0 0 700 700" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><circle class="ln" style="--d:0s;--t:1.3s" cx="350" cy="350" r="342" transform="rotate(-90 350 350)" pathLength="1"/><path class="ln" style="--d:0.5s;--t:1.4s" d="M350.0 8.0L498.4 658.1L82.6 136.8L683.4 426.1L16.6 426.1L617.4 136.8L201.6 658.1Z" pathLength="1"/><path class="rn" style="--d:1.6s" d="M350 306Q355 345 394 350Q355 355 350 394Q345 355 306 350Q345 345 350 306Z" fill="currentColor" stroke="none"/></g><path class="spark" d="M350 -14Q352 6 372 8Q352 10 350 30Q348 10 328 8Q348 6 350 -14Z"/></svg>
    </div></div>`);
    const root = document.documentElement; let shown = 0, done = false;
    const show = () => { if (done) return; shown = performance.now(); root.dataset.load = 'on'; };
    const hide = () => {
        if (done) return; done = true;
        if (shown) setTimeout(() => { if (!root.dataset.load) return; root.dataset.load = 'out'; setTimeout(() => { delete root.dataset.load; }, 1000); }, Math.max(0, 900 - (performance.now() - shown)));
    };
    setTimeout(show, Math.max(0, 1000 - performance.now()));      // a page that's ready within a second never shows it
    addEventListener('load', () => (document.fonts ? document.fonts.ready : Promise.resolve()).then(hide));
    addEventListener('pointerdown', () => { if (!root.dataset.load) return; done = true; delete root.dataset.load; });      // a tap skips it
    setTimeout(hide, 15000);      // never keep anyone waiting longer than this
})();
