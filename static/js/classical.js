(function () {
  var form = document.getElementById('classical-form');
  if (!form) return;

  var algoEl = document.getElementById('algo-select');
  var sampleEl = document.getElementById('sample-select');
  var inputEl = document.getElementById('plaintext-input');
  var keyEl = document.getElementById('key-input');
  var modeInput = document.getElementById('mode-input');
  var modeEncryptBtn = document.getElementById('mode-encrypt');
  var modeDecryptBtn = document.getElementById('mode-decrypt');
  var outputEl = document.getElementById('ciphertext-output');
  var stepSummary = document.getElementById('step-summary');
  var stepTrace = document.getElementById('step-trace');

  function updateModeButtons(op) {
    modeInput.value = op;
    if (op === 'encrypt') {
      modeEncryptBtn.className = 'px-gutter-md py-1.5 rounded font-label text-label-sm bg-dark-primary text-dark-on-primary';
      modeDecryptBtn.className = 'px-gutter-md py-1.5 rounded font-label text-label-sm text-dark-on-surface-variant hover:text-dark-on-surface';
      document.getElementById('input-label').textContent = 'Plaintext Input';
      document.getElementById('output-heading').textContent = '2. Ciphertext Output';
    } else {
      modeDecryptBtn.className = 'px-gutter-md py-1.5 rounded font-label text-label-sm bg-dark-secondary text-dark-on-secondary';
      modeEncryptBtn.className = 'px-gutter-md py-1.5 rounded font-label text-label-sm text-dark-on-surface-variant hover:text-dark-on-surface';
      document.getElementById('input-label').textContent = 'Ciphertext Input';
      document.getElementById('output-heading').textContent = '2. Decrypted Text';
    }
  }

  function runViaApi(op) {
    updateModeButtons(op);
    fetch('/api/crypto', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'cipher',
        algo: algoEl.value,
        text: inputEl.value,
        key: keyEl.value,
        mode: op
      })
    })
      .then(function (r) { return r.json(); })
      .then(function (data) {
        if (!data || data.error) return;
        outputEl.textContent = data.output || '—';
        document.getElementById('stat-plain').textContent = (data.char_count || 0) + ' chars';
        document.getElementById('stat-key').textContent = data.key_used || keyEl.value;
        document.getElementById('stat-mode').textContent = op === 'decrypt' ? 'Decrypt' : 'Encrypt';
        stepSummary.textContent = data.summary || '';
        stepTrace.innerHTML = (data.trace || []).map(function (line) {
          var div = document.createElement('div');
          div.textContent = line;
          return div.outerHTML;
        }).join('');
      })
      .catch(function () {});
  }

  if (sampleEl) {
    sampleEl.addEventListener('change', function () {
      inputEl.value = sampleEl.value;
      runViaApi(modeInput.value || 'encrypt');
    });
  }

  if (modeEncryptBtn) {
    modeEncryptBtn.addEventListener('click', function () { runViaApi('encrypt'); });
  }
  if (modeDecryptBtn) {
    modeDecryptBtn.addEventListener('click', function () { runViaApi('decrypt'); });
  }

  form.addEventListener('submit', function (e) {
    var submitter = e.submitter;
    var op = (submitter && submitter.getAttribute('data-op')) || modeInput.value || 'encrypt';
    modeInput.value = op;
  });

  var clearBtn = document.getElementById('clear-btn');
  if (clearBtn) {
    clearBtn.addEventListener('click', function () {
      inputEl.value = '';
      outputEl.textContent = '—';
      document.getElementById('stat-plain').textContent = '0 chars';
      stepTrace.innerHTML = '<div>Cleared input buffer.</div>';
    });
  }
})();
