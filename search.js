/* Blackgnoll Atlas universal search — shared by every calculator page.
   Requires calculators.js (window.MMS_CALCULATORS) loaded first.
   Behaviour: typing filters the index by name/keywords/category and shows
   up to 8 matches in a dropdown; Enter goes to the first match; Esc closes.
   On the hub (element #calcDirectory present) it also live-filters the
   directory cards below. No backend, no tracking. */
(function () {
  var input = document.getElementById('mmsSearch');
  var box = document.getElementById('mmsSearchResults');
  if (!input || !box || !window.MMS_CALCULATORS) return;

  var items = window.MMS_CALCULATORS;
  var selected = -1;

  function norm(s) { return (s || '').toLowerCase(); }

  function matchScore(item, tokens) {
    var hay = norm(item.name + ' ' + (item.keywords || '') + ' ' + item.category);
    var score = 0;
    for (var i = 0; i < tokens.length; i++) {
      var t = tokens[i];
      if (!t) continue;
      var at = hay.indexOf(t);
      if (at === -1) return -1;
      score += (at === 0 || hay[at - 1] === ' ') ? 2 : 1;
      if (norm(item.name).indexOf(t) === 0) score += 2;
    }
    return score;
  }

  function search(q) {
    var tokens = norm(q).split(/[^a-z0-9]+/).filter(Boolean);
    if (!tokens.length) return [];
    var scored = [];
    for (var i = 0; i < items.length; i++) {
      var s = matchScore(items[i], tokens);
      if (s >= 0) scored.push({ item: items[i], score: s });
    }
    scored.sort(function (a, b) { return b.score - a.score; });
    return scored.slice(0, 8).map(function (x) { return x.item; });
  }

  function render(results) {
    selected = -1;
    if (!results.length) {
      box.innerHTML = '<div class="mms-search-empty">No calculator matches that — try “mortgage”, “BMI” or “paint”.</div>';
      box.hidden = false;
      return;
    }
    var html = '';
    results.forEach(function (r, i) {
      html += '<a class="mms-search-hit" href="' + r.file + '" data-i="' + i + '">'
        + '<span class="mms-search-name">' + r.name + '</span>'
        + '<span class="mms-search-cat">' + r.category + '</span></a>';
    });
    box.innerHTML = html;
    box.hidden = false;
  }

  function hide() { box.hidden = true; box.innerHTML = ''; selected = -1; }

  function filterDirectory(q) {
    var dir = document.getElementById('calcDirectory');
    if (!dir) return;
    var tokens = norm(q).split(/[^a-z0-9]+/).filter(Boolean);
    var cards = dir.querySelectorAll('[data-search-name]');
    var visible = 0;
    cards.forEach(function (card) {
      var hay = norm(card.getAttribute('data-search-name'));
      var ok = tokens.every(function (t) { return hay.indexOf(t) !== -1; });
      card.style.display = ok ? '' : 'none';
      if (ok) visible++;
    });
    dir.querySelectorAll('[data-category-group]').forEach(function (group) {
      var anyVisible = group.querySelectorAll('[data-search-name]:not([style*="none"])').length > 0;
      group.style.display = anyVisible ? '' : 'none';
    });
    var empty = document.getElementById('calcDirectoryEmpty');
    if (empty) empty.hidden = visible !== 0;
  }

  input.addEventListener('input', function () {
    var q = input.value.trim();
    if (!q) { hide(); filterDirectory(''); return; }
    render(search(q));
    filterDirectory(q);
  });

  input.addEventListener('keydown', function (ev) {
    var links = box.querySelectorAll('.mms-search-hit');
    if (ev.key === 'Escape') { hide(); input.blur(); return; }
    if (ev.key === 'ArrowDown' && links.length) {
      ev.preventDefault();
      selected = Math.min(selected + 1, links.length - 1);
    } else if (ev.key === 'ArrowUp' && links.length) {
      ev.preventDefault();
      selected = Math.max(selected - 1, 0);
    } else if (ev.key === 'Enter') {
      var results = search(input.value.trim());
      if (results.length) {
        ev.preventDefault();
        window.location.href = selected >= 0 && links[selected]
          ? links[selected].getAttribute('href') : results[0].file;
      }
      return;
    } else { return; }
    links.forEach(function (l, i) { l.classList.toggle('active', i === selected); });
  });

  box.addEventListener('click', function (ev) {
    if (ev.target.closest('.mms-search-hit')) hide();
  });

  document.addEventListener('click', function (ev) {
    if (!ev.target.closest('.mms-search')) hide();
  });
})();

/* Blackgnoll Atlas house ad: The Four Planes ebook. Small footer card,
   injected before the site footer on every page loading search.js. */
(function () {
  if (document.getElementById('baBookAd')) return;
  var ad = document.createElement('aside');
  ad.id = 'baBookAd';
  ad.setAttribute('aria-label', 'The Four Planes book');
  ad.style.cssText = 'max-width:760px;margin:28px auto 8px;padding:16px 20px;border:1px solid rgba(212,175,55,.45);border-radius:14px;background:rgba(10,16,32,.92);color:#f3e9cf;text-align:center;font-family:inherit;box-sizing:border-box';
  ad.innerHTML = '<div style="font-size:.72rem;letter-spacing:.18em;text-transform:uppercase;color:#d4af37;margin-bottom:6px">From the maker of Blackgnoll Atlas</div>'
    + '<div style="font-size:1.15rem;font-weight:700;margin-bottom:4px">The Four Planes</div>'
    + '<div style="font-size:.92rem;opacity:.88;margin-bottom:10px">How flat sheets fit inside a curved shape — a picture-first geometry book.</div>'
    + '<a href="https://www.amazon.com/dp/B0HXR9DB1Q" target="_blank" rel="noopener sponsored" style="display:inline-block;padding:9px 18px;border-radius:999px;background:#d4af37;color:#10182e;font-weight:700;text-decoration:none">Ebook $9.99 on Kindle</a>'
    + '<div style="font-size:.8rem;opacity:.7;margin-top:8px">Also paperback $30 · hardcover $50 on Amazon</div>';
  var footer = document.querySelector('.ba-footer');
  if (footer && footer.parentNode) footer.parentNode.insertBefore(ad, footer);
  else document.body.appendChild(ad);
})();

/* Blackgnoll Atlas maker line: one honest support line under calculator
   results. Book + Etsy only; no hire link until gigs are published. */
(function () {
  if (document.getElementById('baMakerLine')) return;
  var path = window.location.pathname;
  if (path === '/' || /\/index\.html$/.test(path)) return;
  var results = document.querySelector('.results');
  if (!results || !results.parentNode) return;
  var line = document.createElement('p');
  line.id = 'baMakerLine';
  line.style.cssText = 'max-width:760px;margin:18px auto 4px;padding:0 16px;text-align:center;font-size:.92rem;opacity:.92;box-sizing:border-box';
  line.innerHTML = 'Made by Blackgnoll Atlas — free tools, no sign-up. Support the maker: '
    + '<a href="https://www.amazon.com/dp/B0HXR9DB1Q" target="_blank" rel="noopener sponsored">The Four Planes book</a>'
    + ' · <a href="https://www.etsy.com/shop/BlackgnollAtlas" target="_blank" rel="noopener sponsored">Etsy shop</a>';
  results.parentNode.insertBefore(line, results.nextSibling);
})();
