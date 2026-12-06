// Montana Deal Hunters - shared vanilla JS: deal feed filter/search/sort + email pill
(function () {
  var grid = document.getElementById('feed');
  if (grid) {
    var cards = Array.prototype.slice.call(grid.querySelectorAll('.card'));

    // Ohm's standing rule: real affiliate deals show before sample deals,
    // in the full feed and inside every category. A card counts as affiliate
    // when its buy button carries a real tracked link instead of "#".
    // Stable sort keeps the existing order inside each group, and because
    // filtering preserves DOM order, affiliate items lead every category view.
    function isAffiliate(c) {
      var a = c.querySelector('a.btn');
      var href = a ? (a.getAttribute('href') || '') : '';
      return href !== '' && href.charAt(0) !== '#';
    }
    var baseOrder = cards.slice().sort(function (a, b) {
      return (isAffiliate(b) ? 1 : 0) - (isAffiliate(a) ? 1 : 0);
    });
    baseOrder.forEach(function (c) { grid.appendChild(c); });
    cards = baseOrder;
    var catSel = document.getElementById('f-cat');
    var storeSel = document.getElementById('f-store');
    var sortSel = document.getElementById('f-sort');
    var searchIn = document.getElementById('f-search');
    var hSearch = document.getElementById('h-search');
    var countEl = document.getElementById('f-count');

    // Price brackets: a second filter that works together with department,
    // store and search - a card shows only if it passes every active filter.
    var bracket = 'all';
    var chipEls = Array.prototype.slice.call(document.querySelectorAll('#f-brackets .chip'));
    function setBracket(b) {
      bracket = b;
      chipEls.forEach(function (ch) { ch.classList.toggle('active', ch.dataset.bracket === b); });
    }
    function inBracket(pr) {
      if (bracket === 'u25') return pr < 25;
      if (bracket === 'mid') return pr >= 25 && pr <= 100;
      if (bracket === 'o100') return pr > 100;
      return true;
    }
    chipEls.forEach(function (ch) {
      ch.addEventListener('click', function () { setBracket(ch.dataset.bracket); apply(); });
    });

    // Support ?q= from the WebSite SearchAction / header search on other pages
    var params = new URLSearchParams(window.location.search);
    var q0 = params.get('q');
    if (q0 && searchIn) searchIn.value = q0;
    if (q0 && hSearch) hSearch.value = q0;
    var cat0 = params.get('cat');
    if (cat0 && catSel) {
      for (var i = 0; i < catSel.options.length; i++) {
        if (catSel.options[i].value === cat0) catSel.selectedIndex = i;
      }
    }
    var store0 = params.get('store');
    if (store0 && storeSel) {
      for (var j = 0; j < storeSel.options.length; j++) {
        if (storeSel.options[j].text === store0 || storeSel.options[j].value === store0) storeSel.selectedIndex = j;
      }
    }

    // Search has to speak shopper, not catalog: "shoes" must find the boots,
    // "tires" must find the tire chains. Synonym groups + light stemming.
    var SYN = [
      ['shoe', 'boot', 'footwear', 'sneaker'],
      ['tire', 'tyre'],
      ['coat', 'jacket', 'parka']
    ];
    function stem(w) {
      if (w.length > 3 && w.charAt(w.length - 1) === 's' && w.slice(-2) !== 'ss') return w.slice(0, -1);
      return w;
    }
    function termsFor(w) {
      var s = stem(w);
      var out = [s];
      for (var i = 0; i < SYN.length; i++) {
        if (SYN[i].indexOf(s) !== -1) {
          for (var k = 0; k < SYN[i].length; k++) if (out.indexOf(SYN[i][k]) === -1) out.push(SYN[i][k]);
        }
      }
      return out;
    }
    // Haystack is the card's own words only. Stuffing category words in made
    // "shoes" match tool sets, which reads just as broken as no results.
    cards.forEach(function (c) {
      c._hay = ((c.dataset.title || '') + ' ' + (c.dataset.store || '') + ' ' + c.textContent).toLowerCase();
    });

    // Featured For You: learns ONLY from browsing on this site (categories
    // opened, searches typed here, deals clicked, and the prices of those
    // deals). Stored in this browser's localStorage, never sent anywhere.
    // No outside search or purchase history is used or available.
    var FY_KEY = 'mdh_fy_v1';
    var CAT_LABELS = {
      'trucks-auto': 'Trucks & Auto', 'essentials': 'Essentials & Grocery',
      'boots-tools': 'Work Boots, Workwear & Tools', 'kids': 'Kids & Family',
      'hunting': 'Hunting, Fishing & Outdoors', 'farm': 'Farm, Ranch & Feed',
      'winter': 'Winter & Home Heating', 'electronics': 'Phones & Electronics',
      'trucker': 'Trucker Gear'
    };
    var prefs = { cats: {}, words: {}, prices: [] };
    try {
      var rawPrefs = localStorage.getItem(FY_KEY);
      if (rawPrefs) {
        var parsed = JSON.parse(rawPrefs);
        if (parsed && typeof parsed === 'object') {
          prefs.cats = parsed.cats || {};
          prefs.words = parsed.words || {};
          prefs.prices = Array.isArray(parsed.prices) ? parsed.prices : [];
        }
      }
    } catch (e) {}
    function savePrefs() {
      try { localStorage.setItem(FY_KEY, JSON.stringify(prefs)); } catch (e) {}
    }
    function bumpCat(cat, w) {
      if (!cat || cat === 'all') return;
      prefs.cats[cat] = (prefs.cats[cat] || 0) + w;
      savePrefs();
    }
    function bumpPrice(pr) {
      pr = +pr;
      if (!isFinite(pr)) return;
      prefs.prices.push(pr);
      if (prefs.prices.length > 20) prefs.prices = prefs.prices.slice(-20);
      savePrefs();
    }
    function bumpWords(q) {
      (q || '').toLowerCase().split(/\s+/).forEach(function (w) {
        if (w.length > 2) {
          var s = stem(w);
          prefs.words[s] = (prefs.words[s] || 0) + 1;
        }
      });
      savePrefs();
    }
    function avgPrice() {
      if (!prefs.prices.length) return null;
      var sum = 0;
      prefs.prices.forEach(function (p) { sum += p; });
      return sum / prefs.prices.length;
    }
    function fyScore(c) {
      var s = 0;
      s += (prefs.cats[c.dataset.cat] || 0) * 6;
      Object.keys(prefs.words).forEach(function (w) {
        if (c._hay.indexOf(w) !== -1) s += prefs.words[w] * 4;
      });
      var avg = avgPrice();
      if (avg !== null) {
        var d = Math.abs((+c.dataset.price) - avg);
        s += Math.max(0, 12 - d / 10);
      }
      if (isAffiliate(c)) s += 3;
      s += (+c.dataset.save || 0) / 10;
      return s;
    }
    function renderFY() {
      var fyGrid = document.getElementById('fy-grid');
      if (!fyGrid) return;
      var note = document.getElementById('fy-note');
      var learned = Object.keys(prefs.cats).length + Object.keys(prefs.words).length + prefs.prices.length;
      var picks = cards.slice().sort(function (a, b) { return fyScore(b) - fyScore(a); }).slice(0, 3);
      fyGrid.innerHTML = '';
      picks.forEach(function (c) {
        var cl = c.cloneNode(true);
        cl.classList.remove('hidden');
        var a = cl.querySelector('a.btn');
        if (a) {
          a.addEventListener('click', function (e) {
            bumpCat(c.dataset.cat, 5);
            bumpPrice(c.dataset.price);
            if ((a.getAttribute('href') || '') === '#') {
              e.preventDefault();
              a.textContent = 'Sample deal - live link coming';
            }
            renderFY();
          });
        }
        fyGrid.appendChild(cl);
      });
      if (note) {
        if (learned) {
          var tops = Object.keys(prefs.cats).sort(function (a, b) { return prefs.cats[b] - prefs.cats[a]; }).slice(0, 2)
            .map(function (k) { return CAT_LABELS[k] || k; });
          var bits = [];
          if (tops.length) bits.push(tops.join(' and '));
          var avg = avgPrice();
          if (avg !== null) bits.push('around $' + Math.round(avg));
          note.textContent = 'Picked from what you browse on this site' + (bits.length ? ': ' + bits.join(', ') : '') + '. Stored only on this device, never sent to us.';
        } else {
          note.textContent = 'Today\'s top deals. As you browse categories, search, and open deals on this site, this spot learns what you shop for and reshapes itself, stored only on this device, never sent to us.';
        }
      }
      var reset = document.getElementById('fy-reset');
      if (reset) reset.classList.toggle('hidden', !learned);
    }
    if (cat0) bumpCat(cat0, 4);
    cards.forEach(function (c) {
      var a = c.querySelector('a.btn');
      if (a) a.addEventListener('click', function () {
        bumpCat(c.dataset.cat, 5);
        bumpPrice(c.dataset.price);
        renderFY();
      });
    });
    var fyResetBtn = document.getElementById('fy-reset');
    if (fyResetBtn) fyResetBtn.addEventListener('click', function () {
      prefs = { cats: {}, words: {}, prices: [] };
      try { localStorage.removeItem(FY_KEY); } catch (e) {}
      renderFY();
    });
    renderFY();

    // Empty state: a silent dead end costs trust, so say what happened and offer a way back
    var noRes = document.createElement('div');
    noRes.className = 'noresults hidden';
    noRes.innerHTML = '<p class="nr-title">No deals matched that search.</p>' +
      '<p class="nr-sub"></p>' +
      '<button type="button" class="nr-btn">Show all deals</button>';
    grid.parentNode.insertBefore(noRes, grid.nextSibling);
    noRes.querySelector('.nr-btn').addEventListener('click', function () {
      if (searchIn) searchIn.value = '';
      if (hSearch) hSearch.value = '';
      if (catSel) catSel.value = 'all';
      if (storeSel) storeSel.value = 'all';
      setBracket('all');
      apply();
    });

    // Doom-scroll batching: a visibility layer ON TOP of the filter logic.
    // apply() means "filter state changed" (department, store, search,
    // bracket, sort, shuffle, reset), so it rebuilds the matching set in
    // current DOM order and restarts the stream at the first batch. The
    // sentinel observer (or the fallback button) extends the batch in
    // place via revealMore() without touching filter state. FY scoring
    // reads the full `cards` array, never the batch, so it is unaffected.
    var BATCH = 5;
    var revealed = BATCH;
    var matching = [];
    var lastQ = '';
    var sentinel = document.getElementById('feed-sentinel');
    var endCard = document.getElementById('feed-end');
    var moreBtn = document.getElementById('feed-more');
    var canObserve = 'IntersectionObserver' in window;

    function paint() {
      cards.forEach(function (c) { c.classList.add('hidden'); });
      matching.forEach(function (c, i) {
        c.classList.toggle('hidden', i >= revealed);
      });
      if (countEl) countEl.textContent = matching.length + ' deal' + (matching.length === 1 ? '' : 's');
      noRes.classList.toggle('hidden', matching.length !== 0);
      if (matching.length === 0) {
        noRes.querySelector('.nr-sub').textContent = lastQ
          ? 'Nothing for "' + lastQ + '" right now. New deals land daily, or browse everything we have:'
          : 'Try clearing the category, store or price filter, or browse everything we have:';
      }
      var done = matching.length > 0 && revealed >= matching.length;
      if (endCard) endCard.classList.toggle('hidden', !done);
      if (sentinel) sentinel.classList.toggle('hidden', done || matching.length === 0);
      if (moreBtn) moreBtn.classList.toggle('hidden', canObserve || done || matching.length === 0);
    }

    function apply() {
      var cat = catSel ? catSel.value : 'all';
      var store = storeSel ? storeSel.value : 'all';
      var q = (searchIn ? searchIn.value : '').trim().toLowerCase();
      var words = q ? q.split(/\s+/) : [];
      lastQ = q;
      // Match in current DOM order so the batch follows what sort produced.
      var domCards = Array.prototype.slice.call(grid.querySelectorAll('.card'));
      matching = domCards.filter(function (c) {
        var qok = words.every(function (w) {
          var ts = termsFor(w);
          return ts.some(function (t) { return c._hay.indexOf(t) !== -1; });
        });
        return (cat === 'all' || c.dataset.cat === cat) &&
               (store === 'all' || c.dataset.store === store) &&
               inBracket(+c.dataset.price) &&
               qok;
      });
      revealed = BATCH;
      paint();
    }

    function revealMore() {
      if (revealed >= matching.length) return;
      revealed += BATCH;
      paint();
    }

    if (canObserve && sentinel) {
      var io = new IntersectionObserver(function (entries) {
        if (entries[0].isIntersecting) revealMore();
      }, { rootMargin: '600px' });
      io.observe(sentinel);
    }
    if (moreBtn) moreBtn.addEventListener('click', revealMore);

    // End-of-feed shuffle: the 7 real deals keep their anchor order at the
    // top; only the SAMPLE cards below them change order. Then the stream
    // restarts at the first batch and scrolls back to the feed top.
    var shuffleBtn = document.getElementById('shuffle-btn');
    if (shuffleBtn) shuffleBtn.addEventListener('click', function () {
      var reals = baseOrder.filter(isAffiliate);
      var samples = baseOrder.filter(function (c) { return !isAffiliate(c); });
      for (var i = samples.length - 1; i > 0; i--) {
        var j = Math.floor(Math.random() * (i + 1));
        var t = samples[i]; samples[i] = samples[j]; samples[j] = t;
      }
      reals.concat(samples).forEach(function (c) { grid.appendChild(c); });
      if (sortSel) sortSel.value = 'featured';
      apply();
      grid.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });

    function sortCards() {
      var mode = sortSel ? sortSel.value : 'featured';
      var sorted = cards.slice();
      if (mode === 'featured') sorted = baseOrder.slice();
      if (mode === 'low') sorted.sort(function (a, b) { return (+a.dataset.price) - (+b.dataset.price); });
      if (mode === 'high') sorted.sort(function (a, b) { return (+b.dataset.price) - (+a.dataset.price); });
      if (mode === 'save') sorted.sort(function (a, b) { return (+b.dataset.save) - (+a.dataset.save); });
      sorted.forEach(function (c) { grid.appendChild(c); });
    }

    [catSel, storeSel].forEach(function (el) { if (el) el.addEventListener('change', apply); });
    if (catSel) catSel.addEventListener('change', function () { bumpCat(catSel.value, 3); renderFY(); });
    if (searchIn) searchIn.addEventListener('change', function () { bumpWords(searchIn.value); renderFY(); });
    if (hSearch) hSearch.addEventListener('change', function () { bumpWords(hSearch.value); renderFY(); });
    if (sortSel) sortSel.addEventListener('change', function () { sortCards(); apply(); });
    if (searchIn) searchIn.addEventListener('input', function () {
      if (hSearch && hSearch.value !== searchIn.value) hSearch.value = searchIn.value;
      apply();
    });
    if (hSearch) hSearch.addEventListener('input', function () {
      if (searchIn) { searchIn.value = hSearch.value; apply(); }
    });
    apply();
  }

  // Header search: filter in place on the home feed, or go home with ?q= elsewhere
  var hForm = document.getElementById('h-form');
  if (hForm) {
    hForm.addEventListener('submit', function (e) {
      e.preventDefault();
      var v = document.getElementById('h-search').value.trim();
      var fSearch = document.getElementById('f-search');
      if (document.getElementById('feed') && fSearch) {
        fSearch.value = v;
        fSearch.dispatchEvent(new Event('input'));
        document.getElementById('feed').scrollIntoView({ behavior: 'smooth', block: 'start' });
      } else {
        window.location.href = 'index.html' + (v ? '?q=' + encodeURIComponent(v) : '');
      }
    });
  }

  // Placeholder deal buttons (sample cards awaiting live affiliate links):
  // href="#" would jump the page back to the top on tap. Make them inert
  // instead, and say why on the button itself.
  document.querySelectorAll('a[href="#"]').forEach(function (a) {
    a.setAttribute('aria-disabled', 'true');
    a.addEventListener('click', function (e) {
      e.preventDefault();
      if (!a.dataset.sampleNote) {
        a.dataset.sampleNote = '1';
        a.textContent = 'Sample deal - live link coming';
      }
    });
  });

  // Email signup pill: front-end only until the list provider is connected
  document.querySelectorAll('form.emailpill').forEach(function (f) {
    f.addEventListener('submit', function (e) {
      e.preventDefault();
      var input = f.querySelector('input[type="email"]');
      var note = document.getElementById('email-note');
      if (input && input.value) {
        if (note) note.textContent = 'Thanks! The email list opens with the full launch - you are on the list for ' + input.value + '.';
        input.value = '';
      }
    });
  });
})();
