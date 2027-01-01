// "fx" button in the nav: animated grain + custom cursor, off by default
(function () {
  var KEY = 'fx';
  var root = document.documentElement;
  var button = document.querySelector('.fx-toggle');
  if (!button) return;

  function apply(on) {
    root.classList.toggle('fx', on);
    button.setAttribute('aria-pressed', String(on));
  }

  // storage can throw when blocked (private mode, in-app browsers)
  function load() {
    try { return localStorage.getItem(KEY) === 'on'; } catch (e) { return false; }
  }
  function save(on) {
    try { localStorage.setItem(KEY, on ? 'on' : 'off'); } catch (e) {}
  }

  apply(load());
  button.addEventListener('click', function () {
    var on = !root.classList.contains('fx');
    apply(on);
    save(on);
  });
})();
