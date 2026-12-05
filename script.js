// Montana Deal Hunters - shared vanilla JS: deal feed filter/search/sort + email pill
(function () {
  var grid = document.getElementById('feed');
  if (grid) {
    var cards = Array.prototype.slice.call(grid.querySelectorAll('.card'));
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

    function apply() {
      var cat = catSel ? catSel.value : 'all';
      var store = storeSel ? storeSel.value : 'all';
      var q = (searchIn ? searchIn.value : '').trim().toLowerCase();
      var words = q ? q.split(/\s+/) : [];
      var shown = 0;
      cards.forEach(function (c) {
        var hay = ((c.dataset.title || '') + ' ' + (c.dataset.store || '') + ' ' + c.textContent).toLowerCase();
        var qok = words.every(function (w) { return hay.indexOf(w) !== -1; });
        var ok = (cat === 'all' || c.dataset.cat === cat) &&
                 (store === 'all' || c.dataset.store === store) &&
                 qok;
        c.classList.toggle('hidden', !ok);
        if (ok) shown++;
      });
      if (countEl) countEl.textContent = shown + ' deal' + (shown === 1 ? '' : 's');
    }

    function sortCards() {
      var mode = sortSel ? sortSel.value : 'featured';
      var sorted = cards.slice();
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
