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

    // ZIP pickup organizer (Dec 6, 2026): a Montana ZIP maps to the nearest
    // pickup hub; locals cards carry data-pickup hubs. With a valid ZIP and
    // the Featured sort, pickup cards lead the stream under a "PICKUP NEAR
    // YOU" heading, shipped cards follow under "SHIPPED TO YOU", and each
    // locals card shows a rough road-distance stamp. The ZIP is stored only
    // in this browser (localStorage mdh_zip_v1), never sent anywhere.
    var ZIP_KEY = 'mdh_zip_v1';
    var zipIn = document.getElementById('f-zip');
    var zipNote = document.getElementById('zip-note');
    var zipClear = document.getElementById('zip-clear');
    var ZIP_NOTE_OFF = 'Enter your ZIP to put pickup deals near you first.';
    var ZIP_NOTE_BAD = 'Enter a Montana ZIP (59xxx) to see pickup deals near you.';
    var zipCode = '';
    var zipHub = null;
    var HUB_NAMES = {
      hardin: 'Hardin', billings: 'Billings', bozeman: 'Bozeman',
      missoula: 'Missoula', greatfalls: 'Great Falls', helena: 'Helena',
      butte: 'Butte', kalispell: 'Kalispell'
    };
    var ZIP_EXACT = {
      '59034': 'hardin',
      '59101': 'billings', '59102': 'billings', '59105': 'billings',
      '59106': 'billings', '59107': 'billings', '59108': 'billings',
      '59715': 'bozeman', '59718': 'bozeman', '59701': 'butte',
      '59801': 'missoula', '59802': 'missoula',
      '59401': 'greatfalls', '59405': 'greatfalls',
      '59601': 'helena', '59901': 'kalispell'
    };
    var ZIP_PREFIX = {
      '590': 'hardin', '591': 'billings', '592': 'billings', '593': 'billings',
      '594': 'greatfalls', '595': 'greatfalls', '596': 'helena',
      '597': 'bozeman', '598': 'missoula', '599': 'kalispell'
    };
    var DIST = {};
    [
      ['hardin', 'billings', 45], ['hardin', 'bozeman', 180],
      ['hardin', 'missoula', 340], ['hardin', 'greatfalls', 210],
      ['hardin', 'helena', 250], ['hardin', 'butte', 230],
      ['hardin', 'kalispell', 430], ['billings', 'bozeman', 140],
      ['billings', 'missoula', 340], ['billings', 'greatfalls', 220],
      ['billings', 'helena', 230], ['billings', 'butte', 230],
      ['billings', 'kalispell', 430], ['bozeman', 'missoula', 200],
      ['bozeman', 'greatfalls', 180], ['bozeman', 'helena', 100],
      ['bozeman', 'butte', 85], ['bozeman', 'kalispell', 320],
      ['missoula', 'greatfalls', 160], ['missoula', 'helena', 110],
      ['missoula', 'butte', 120], ['missoula', 'kalispell', 115],
      ['greatfalls', 'helena', 90], ['greatfalls', 'butte', 150],
      ['greatfalls', 'kalispell', 190], ['helena', 'butte', 65],
      ['helena', 'kalispell', 200], ['butte', 'kalispell', 230]
    ].forEach(function (p) {
      DIST[p[0] + '|' + p[1]] = p[2];
      DIST[p[1] + '|' + p[0]] = p[2];
    });
    function hubForZip(z) {
      return ZIP_EXACT[z] || ZIP_PREFIX[z.slice(0, 3)] || null;
    }
    function hubDist(a, b) {
      if (a === b) return 0;
      return DIST[a + '|' + b];
    }
    function cardHubs(c) {
      return (c.dataset.pickup || '').split(/\s+/).filter(function (h) { return !!h; });
    }
    // A card is a pickup card if it carries ANY pickup hub, not just the
    // visitor's own hub: a Hardin visitor still drives to Billings for a
    // Sam's Club run, so Billings locals are pickup cards too, just
    // farther away. Shipped cards are the ones with no data-pickup at all.
    function isPickup(c) {
      return cardHubs(c).length > 0;
    }
    // Rough road miles from the visitor's hub to the card's closest hub
    // (0 when one of the card's hubs is the visitor's own).
    function closestDist(c) {
      var best = null;
      cardHubs(c).forEach(function (h) {
        var d = hubDist(zipHub, h);
        if (best === null || d < best) best = d;
      });
      return best;
    }
    function groupingActive() {
      return !!zipHub && (!sortSel || sortSel.value === 'featured');
    }
    // Pickup-first DOM order: every pickup card (any hub) leads, sorted by
    // closest-hub distance to the visitor's hub ascending (in town first);
    // shipped cards (no data-pickup) follow. Built on the base (Featured)
    // order, which breaks distance ties and orders the shipped group, so
    // the result is stable and deterministic.
    function orderForZip() {
      var decorated = baseOrder.map(function (c, i) {
        var pick = isPickup(c);
        return { c: c, i: i, pick: pick, d: pick ? closestDist(c) : 0 };
      });
      decorated.sort(function (a, b) {
        if (a.pick !== b.pick) return a.pick ? -1 : 1;
        if (a.pick && a.d !== b.d) return a.d - b.d;
        return a.i - b.i;
      });
      decorated.forEach(function (x) { grid.appendChild(x.c); });
    }
    var pickHead = document.createElement('div');
    pickHead.className = 'stream-head hidden';
    var shipHead = document.createElement('div');
    shipHead.className = 'stream-head hidden';
    function updateStamps() {
      cards.forEach(function (c) {
        var el = c.querySelector('.pickup-stamp');
        if (!el) return;
        var hubs = cardHubs(c);
        if (!zipHub || !hubs.length) { el.textContent = ''; return; }
        var best = hubs[0], bd = hubDist(zipHub, hubs[0]);
        hubs.forEach(function (h) {
          var d = hubDist(zipHub, h);
          if (d < bd) { bd = d; best = h; }
        });
        el.textContent = bd === 0
          ? 'Pickup · ' + HUB_NAMES[best] + ' · in town'
          : 'Pickup · ' + HUB_NAMES[best] + ' · ~' + bd + ' mi';
      });
    }
    function placeHeadings(visible) {
      [pickHead, shipHead].forEach(function (h) {
        if (h.parentNode) h.parentNode.removeChild(h);
        h.classList.add('hidden');
      });
      if (!groupingActive()) return;
      // Headings follow the same split as orderForZip: pickup = any
      // data-pickup, shipped = none. firstShip can only be set when a
      // shipped card is actually visible, and the SHIPPED heading also
      // requires a pickup card in the matching set, so a pickup-only view
      // (e.g. the Locals category) never shows a SHIPPED TO YOU heading,
      // and a shipped-only view never shows either heading.
      var firstPick = null, firstShip = null;
      visible.forEach(function (c) {
        if (isPickup(c)) { if (!firstPick) firstPick = c; }
        else if (!firstShip) firstShip = c;
      });
      var anyPick = matching.some(function (c) { return isPickup(c); });
      if (firstPick) {
        pickHead.textContent = 'PICKUP NEAR YOU — ' + zipCode;
        grid.insertBefore(pickHead, firstPick);
        pickHead.classList.remove('hidden');
      }
      if (firstShip && anyPick) {
        shipHead.textContent = 'SHIPPED TO YOU';
        grid.insertBefore(shipHead, firstShip);
        shipHead.classList.remove('hidden');
      }
    }
    function setZip(v, hub, save) {
      zipCode = hub ? v : '';
      zipHub = hub;
      if (save) {
        try {
          if (hub) localStorage.setItem(ZIP_KEY, v);
          else localStorage.removeItem(ZIP_KEY);
        } catch (e) {}
      }
      if (zipNote) {
        zipNote.textContent = hub
          ? 'Pickup deals near ' + v + ' (' + HUB_NAMES[hub] + ') first. Distances are rough road miles.'
          : ZIP_NOTE_OFF;
      }
      if (zipClear) zipClear.classList.toggle('hidden', !hub);
      if (!hub && sortSel && sortSel.value === 'featured') {
        baseOrder.forEach(function (c) { grid.appendChild(c); });
      }
      apply();
    }
    if (zipIn) zipIn.addEventListener('input', function () {
      var v = zipIn.value.replace(/\D/g, '').slice(0, 5);
      if (zipIn.value !== v) zipIn.value = v;
      if (v.length === 5) {
        var hub = hubForZip(v);
        if (hub) setZip(v, hub, true);
        else {
          zipCode = ''; zipHub = null;
          if (zipNote) zipNote.textContent = ZIP_NOTE_BAD;
          if (zipClear) zipClear.classList.add('hidden');
          if (sortSel && sortSel.value === 'featured') {
            baseOrder.forEach(function (c) { grid.appendChild(c); });
          }
          apply();
        }
      } else if (zipHub || zipCode) {
        setZip('', null, true);
      }
    });
    if (zipClear) zipClear.addEventListener('click', function () {
      if (zipIn) zipIn.value = '';
      setZip('', null, true);
    });
    // Restore a saved ZIP; the initial apply() below picks the state up.
    try {
      var savedZip = localStorage.getItem(ZIP_KEY);
      if (savedZip && /^\d{5}$/.test(savedZip)) {
        var savedHub = hubForZip(savedZip);
        if (savedHub) {
          zipCode = savedZip;
          zipHub = savedHub;
          if (zipIn) zipIn.value = savedZip;
          if (zipNote) zipNote.textContent = 'Pickup deals near ' + savedZip + ' (' + HUB_NAMES[savedHub] + ') first. Distances are rough road miles.';
          if (zipClear) zipClear.classList.remove('hidden');
        }
      }
    } catch (e) {}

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
      'locals': 'Locals',
      'home-power': 'Home & Power', 'tools': 'Tools & Workwear',
      'trucks-auto': 'Trucks & Auto', 'kids': 'Kids & Family',
      'essentials': 'Grocery & Home Essentials', 'pet': 'Pet & Animal',
      'farm': 'Farm & Ranch', 'hunting': 'Hunting, Fishing & Outdoors',
      'electronics': 'Electronics'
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
      // Locals coverage cards are never FY picks - they are places, not deals.
      var picks = cards.filter(function (c) { return c.dataset.cat !== 'locals'; })
        .slice().sort(function (a, b) { return fyScore(b) - fyScore(a); }).slice(0, 3);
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
        if (c.dataset.price) bumpPrice(c.dataset.price);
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

    // Post-paint fill check (bug fix, Dec 6, 2026): the observer below is
    // the obvious reveal trigger, but IntersectionObserver only reports
    // intersection *transitions* between sampled frames. A fast scroll or
    // jump (End key, scrollbar drag) can carry the sentinel from below
    // the rootMargin band to above the viewport between two samples -
    // both sampled states read "not intersecting", so no callback ever
    // fires - and a paint that leaves the sentinel still inside the band
    // produces no new transition either. With the observer as the only
    // trigger the stream stalled mid-list (observed live: stuck at 30 of
    // 39, end card unreachable). So proximity is ALSO re-tested
    // geometrically after every paint and on scroll/resize: while more
    // cards remain and the sentinel sits within 600px of the visible
    // area (on either side), another batch is revealed. The chain stops
    // only when the stream is done or the sentinel is genuinely far
    // away, so progress never depends on a transition event arriving.
    var fillTimer = null;
    function sentinelNear() {
      if (!sentinel) return false;
      var r = sentinel.getBoundingClientRect();
      var vh = window.innerHeight || document.documentElement.clientHeight || 0;
      return r.top <= vh + 600 && r.bottom >= -600;
    }
    function scheduleFill() {
      if (fillTimer) return;
      fillTimer = setTimeout(function () {
        fillTimer = null;
        if (revealed < matching.length && sentinelNear()) revealMore();
      }, 60);
    }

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
      placeHeadings(matching.slice(0, revealed));
      updateStamps();
      scheduleFill();
    }

    // Nav highlight follows the view: the Locals tab lights up whenever the
    // feed is filtered to Locals (via ?cat=locals or the department menu),
    // otherwise Today's Deals carries the current-page mark.
    function syncNav(cat) {
      var links = document.querySelectorAll('nav.main a');
      var deals = null, locals = null;
      links.forEach(function (a) {
        var h = a.getAttribute('href') || '';
        if (h.indexOf('cat=locals') !== -1) locals = a;
        else if (h === 'index.html' || h === './index.html' || h === '/') deals = a;
      });
      links.forEach(function (a) { a.removeAttribute('aria-current'); });
      var on = (cat === 'locals' && locals) ? locals : deals;
      if (on) on.setAttribute('aria-current', 'page');
    }

    function apply() {
      var cat = catSel ? catSel.value : 'all';
      syncNav(cat);
      var fySec = document.getElementById('for-you');
      if (fySec) fySec.style.display = (cat !== 'all') ? 'none' : '';
      var store = storeSel ? storeSel.value : 'all';
      var q = (searchIn ? searchIn.value : '').trim().toLowerCase();
      var words = q ? q.split(/\s+/) : [];
      lastQ = q;
      // ZIP pickup mode (Featured sort only): pickup cards lead the stream.
      if (groupingActive()) orderForZip();
      // Match in current DOM order so the batch follows what sort produced.
      var domCards = Array.prototype.slice.call(grid.querySelectorAll('.card'));
      matching = domCards.filter(function (c) {
        var qok = words.every(function (w) {
          var ts = termsFor(w);
          return ts.some(function (t) { return c._hay.indexOf(t) !== -1; });
        });
        // Price-less locals cards pass the price brackets only on "All
        // prices", and match the store filter only on "All stores".
        var priceless = c.dataset.price === '' || c.dataset.price === undefined;
        var bok = priceless ? bracket === 'all' : inBracket(+c.dataset.price);
        return (cat === 'all' || c.dataset.cat === cat) &&
               (store === 'all' || (c.dataset.cat !== 'locals' && c.dataset.store === store)) &&
               bok &&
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
    // The geometric fill check also runs on scroll and resize, so a jump
    // that skips the sentinel's band entirely still fills the stream once
    // the user is near it, instead of depending on the observer alone.
    window.addEventListener('scroll', scheduleFill, { passive: true });
    window.addEventListener('resize', scheduleFill);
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
      // Price sorts: price-less cards (locals coverage) always sort after
      // every priced card, keeping their relative order (sort is stable).
      if (mode === 'low') sorted.sort(function (a, b) {
        var pa = a.dataset.price === '' ? null : +a.dataset.price;
        var pb = b.dataset.price === '' ? null : +b.dataset.price;
        if (pa === null && pb === null) return 0;
        if (pa === null) return 1;
        if (pb === null) return -1;
        return pa - pb;
      });
      if (mode === 'high') sorted.sort(function (a, b) {
        var pa = a.dataset.price === '' ? null : +a.dataset.price;
        var pb = b.dataset.price === '' ? null : +b.dataset.price;
        if (pa === null && pb === null) return 0;
        if (pa === null) return 1;
        if (pb === null) return -1;
        return pb - pa;
      });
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
        window.location.href = '/index.html' + (v ? '?q=' + encodeURIComponent(v) : '');
      }
    });
  }

  // Placeholder deal buttons (sample cards awaiting live affiliate links):
  // href="#" would jump the page back to the top on tap. Make them inert
  // instead, and say why on the button itself.
  document.querySelectorAll('a[href="#"]').forEach(function (a) {
    a.setAttribute('aria-disabled', 'true');
    if (a.classList.contains('btn')) { a.classList.add('btn-sample'); a.textContent = 'Sample - live link coming'; }
    a.addEventListener('click', function (e) {
      e.preventDefault();
    });
  });

  // Email signup pill: front-end only until the list provider is connected
  document.querySelectorAll('form.emailpill').forEach(function (f) {
    f.addEventListener('submit', function (e) {
      e.preventDefault();
      var input = f.querySelector('input[type="email"]');
      var note = document.getElementById('email-note');
      if (input && input.value) {
        if (note) note.textContent = 'The list opens with the full launch. To get on it today, email montanadealhunters@gmail.com and I will add you personally.';
        input.value = '';
      }
    });
  });
})();
