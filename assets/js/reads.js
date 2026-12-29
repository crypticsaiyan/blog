// Shows the read count and reports one read per browser per post, once the
// reader has spent enough visible time on it and scrolled 60% of the article.
(() => {
  const el = document.querySelector(".post-reads");
  const article = document.querySelector(".post-content");
  if (!el || !article) return;

  const url = `/api/reads/${el.dataset.slug}`;
  const doneKey = `read:${el.dataset.slug}`;
  const needed = Math.min(60, Math.max(15, Number(el.dataset.minutes) * 60 * 0.3));

  // localStorage throws when the browser blocks site data
  const store = {
    get(key) { try { return localStorage.getItem(key); } catch { return null; } },
    set(key, value) { try { localStorage.setItem(key, value); } catch {} },
  };

  async function load(options) {
    try {
      const res = await fetch(url, options);
      if (!res.ok) return false;
      const { reads } = await res.json();
      el.textContent = ` [ ${reads} ${reads === 1 ? "read" : "reads"} ]`;
      return true;
    } catch {
      return false;
    }
  }

  load();
  if (store.get(doneKey)) return;

  let seconds = 0;
  let scrolled = false;
  const timer = setInterval(async () => {
    if (document.visibilityState !== "visible") return;
    seconds += 1;
    const rect = article.getBoundingClientRect();
    if ((window.innerHeight - rect.top) / rect.height >= 0.6) scrolled = true;
    if (seconds < needed || !scrolled) return;

    clearInterval(timer);
    const reader = store.get("reader") || crypto.randomUUID();
    store.set("reader", reader);
    if (await load({ method: "POST", body: reader })) store.set(doneKey, "1");
  }, 1000);
})();
