(function () {
  var modForm = document.getElementById('modern-form');
  if (modForm) {
    var modeInput = document.getElementById('modern-mode');
    var encTab = document.getElementById('mod-encrypt-tab');
    var decTab = document.getElementById('mod-decrypt-tab');
    var subEnc = document.getElementById('mod-submit-encrypt');
    var subDec = document.getElementById('mod-submit-decrypt');

    if (encTab && decTab) {
      encTab.addEventListener('click', function () {
        modeInput.value = 'encrypt';
        encTab.className = 'px-gutter-md py-1.5 rounded font-label text-label-sm bg-dark-primary text-dark-on-primary';
        decTab.className = 'px-gutter-md py-1.5 rounded font-label text-label-sm text-dark-on-surface-variant';
      });
      decTab.addEventListener('click', function () {
        modeInput.value = 'decrypt';
        decTab.className = 'px-gutter-md py-1.5 rounded font-label text-label-sm bg-dark-secondary text-dark-on-secondary';
        encTab.className = 'px-gutter-md py-1.5 rounded font-label text-label-sm text-dark-on-surface-variant';
      });
    }
    if (subEnc) subEnc.addEventListener('click', function () { modeInput.value = 'encrypt'; });
    if (subDec) subDec.addEventListener('click', function () { modeInput.value = 'decrypt'; });
  }

  // RSA WebCrypto Key Generator enhancement
  var rsaBtn = document.getElementById('gen-rsa-btn');
  var rsaBitsEl = document.getElementById('rsa-bits');
  var pubPemEl = document.getElementById('pub-pem');
  var privPemEl = document.getElementById('priv-pem');

  function ab2b64(buf) {
    var bin = '';
    var bytes = new Uint8Array(buf);
    for (var i = 0; i < bytes.byteLength; i++) bin += String.fromCharCode(bytes[i]);
    return (btoa(bin).match(/.{1,64}/g) || []).join('\n');
  }

  if (rsaBtn && rsaBitsEl && pubPemEl && privPemEl && window.crypto && window.crypto.subtle) {
    var form = rsaBtn.closest('form');
    if (form) {
      form.addEventListener('submit', async function (e) {
        e.preventDefault();
        var bits = parseInt(rsaBitsEl.value, 10) || 2048;
        var statBits = document.getElementById('rsa-stat-bits');
        if (statBits) statBits.textContent = bits + ' bits';
        rsaBtn.disabled = true;
        var origText = rsaBtn.innerHTML;
        rsaBtn.textContent = 'Generating ' + bits + '-bit pair...';
        try {
          var kp = await window.crypto.subtle.generateKey(
            { name: 'RSA-OAEP', modulusLength: bits, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' },
            true,
            ['encrypt', 'decrypt']
          );
          var spki = await window.crypto.subtle.exportKey('spki', kp.publicKey);
          var pkcs8 = await window.crypto.subtle.exportKey('pkcs8', kp.privateKey);
          pubPemEl.textContent = '-----BEGIN PUBLIC KEY-----\n' + ab2b64(spki) + '\n-----END PUBLIC KEY-----';
          privPemEl.textContent = '-----BEGIN PRIVATE KEY-----\n' + ab2b64(pkcs8) + '\n-----END PRIVATE KEY-----';
        } catch (err) {
          form.submit();
        } finally {
          rsaBtn.disabled = false;
          rsaBtn.innerHTML = origText;
        }
      });
    }
  }
})();
