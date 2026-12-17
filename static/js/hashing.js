(function () {
  var algoInput = document.getElementById('hash-algo-input');
  var hashInput = document.getElementById('hash-input');
  var hashOutput = document.getElementById('hash-output');
  var compareInput = document.getElementById('compare-input');
  var compareResult = document.getElementById('compare-result');
  var avaA = document.getElementById('ava-a');
  var avaB = document.getElementById('ava-b');
  if (!algoInput || !hashInput || !hashOutput) return;

  function checkCompare() {
    if (!compareInput || !compareResult) return;
    var expected = compareInput.value.trim().toLowerCase();
    var actual = (hashOutput.textContent || '').trim().toLowerCase();
    if (!expected) {
      compareResult.innerHTML = '<span class="material-symbols-outlined text-dark-outline" aria-hidden="true">compare_arrows</span><span class="font-body text-body-sm text-dark-on-surface-variant">Enter a hash to compare against the generated digest.</span>';
      return;
    }
    if (expected === actual) {
      compareResult.innerHTML = '<span class="material-symbols-outlined text-dark-secondary" aria-hidden="true">check_circle</span><span class="font-label text-label-sm text-dark-secondary">Exact Match — Integrity Verified</span>';
    } else {
      compareResult.innerHTML = '<span class="material-symbols-outlined text-dark-error" aria-hidden="true">cancel</span><span class="font-label text-label-sm text-dark-error">Mismatch — Digests Do Not Match</span>';
    }
  }

  function updateHash() {
    var activeAlgo = algoInput.value || 'SHA-256';
    fetch('/api/crypto', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'hash', algo: activeAlgo, text: hashInput.value })
    })
      .then(function (r) { return r.json(); })
      .then(function (data) {
        if (!data || !data.digest) return;
        hashOutput.textContent = data.digest;
        document.getElementById('active-algo-label').textContent = data.algorithm + ' Digest (' + data.bits + ' bits)';
        var badge = document.getElementById('algo-status-badge');
        badge.textContent = data.is_legacy ? 'Legacy · Avoid for Security' : 'Collision Resistant';
        badge.className = data.is_legacy
          ? 'px-gutter-sm py-0.5 rounded-full bg-dark-tertiary-container text-dark-on-tertiary-container font-label text-label-sm'
          : 'px-gutter-sm py-0.5 rounded-full bg-dark-secondary-container text-dark-on-secondary-container font-label text-label-sm';
        checkCompare();
      })
      .catch(function () {});
  }

  function updateAvalanche() {
    if (!avaA || !avaB) return;
    fetch('/api/crypto', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'avalanche', text_a: avaA.value, text_b: avaB.value })
    })
      .then(function (r) { return r.json(); })
      .then(function (data) {
        if (!data || !data.hash_a) return;
        document.getElementById('ava-hash-a').textContent = data.hash_a;
        document.getElementById('ava-hash-b').textContent = data.hash_b;
        document.getElementById('avalanche-pct').textContent = data.percentage + '%';
        document.getElementById('avalanche-bits').textContent = data.diff_bits;
      })
      .catch(function () {});
  }

  document.querySelectorAll('.algo-btn').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var selected = btn.getAttribute('data-algo');
      algoInput.value = selected;
      document.querySelectorAll('.algo-btn').forEach(function (b) {
        var isLeg = b.getAttribute('data-algo') === 'MD5' || b.getAttribute('data-algo') === 'SHA-1';
        if (b === btn) {
          b.className = 'algo-btn px-gutter-md py-2 rounded font-mono text-mono-sm ' + (isLeg ? 'bg-dark-tertiary text-dark-on-tertiary' : 'bg-dark-secondary text-dark-on-secondary');
        } else {
          b.className = 'algo-btn px-gutter-md py-2 rounded font-mono text-mono-sm bg-dark-surface-container border border-dark-outline-variant ' + (isLeg ? 'text-dark-tertiary' : 'text-dark-on-surface');
        }
      });
      updateHash();
    });
  });

  if (compareInput) compareInput.addEventListener('input', checkCompare);
  if (avaA) avaA.addEventListener('input', updateAvalanche);
  if (avaB) avaB.addEventListener('input', updateAvalanche);
})();
