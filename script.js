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
      apply();
    });

    function apply() {
      var cat = catSel ? catSel.value : 'all';
      var store = storeSel ? storeSel.value : 'all';
      var q = (searchIn ? searchIn.value : '').trim().toLowerCase();
      var words = q ? q.split(/\s+/) : [];
      var shown = 0;
      cards.forEach(function (c) {
        var qok = words.every(function (w) {
          var ts = termsFor(w);
          return ts.some(function (t) { return c._hay.indexOf(t) !== -1; });
        });
        var ok = (cat === 'all' || c.dataset.cat === cat) &&
                 (store === 'all' || c.dataset.store === store) &&
                 qok;
        c.classList.toggle('hidden', !ok);
        if (ok) shown++;
      });
      if (countEl) countEl.textContent = shown + ' deal' + (shown === 1 ? '' : 's');
      noRes.classList.toggle('hidden', shown !== 0);
      if (shown === 0) {
        noRes.querySelector('.nr-sub').textContent = q
          ? 'Nothing for "' + q + '" right now. New deals land daily, or browse everything we have:'
          : 'Try clearing the category or store filter, or browse everything we have:';
      }
    }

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
