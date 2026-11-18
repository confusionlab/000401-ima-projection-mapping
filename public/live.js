// Hot reload: reloads the page when anything in public/ changes or the server restarts.
// Pages can set window.liveBusy = () => true to postpone the reload (e.g. mid-animation).
(() => {
  let boot = null;
  let pending = false;

  const tryReload = () => {
    if (pending && !(window.liveBusy && window.liveBusy())) location.reload();
  };
  const reload = () => { pending = true; tryReload(); };
  setInterval(tryReload, 250);

  const es = (window.liveEvents = new EventSource('/events'));
  es.addEventListener('hello', (e) => {
    const id = JSON.parse(e.data).boot;
    if (boot && id !== boot) reload();
    boot = id;
  });
  es.addEventListener('reload', reload);
})();
