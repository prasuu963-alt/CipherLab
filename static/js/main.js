(function () {
  var html = document.documentElement;
  var themeBtn = document.getElementById('theme-toggle');
  var themeIcon = document.getElementById('theme-icon');

  // Restore theme on public pages where html doesn't force dark
  if (themeBtn && !html.classList.contains('dark')) {
    try {
      if (localStorage.getItem('cipherlab_theme') === 'dark') {
        html.classList.add('dark');
        if (themeIcon) themeIcon.textContent = 'light_mode';
      }
    } catch (e) {}
  }

  if (themeBtn) {
    themeBtn.addEventListener('click', function () {
      var isDark = html.classList.toggle('dark');
      if (themeIcon) themeIcon.textContent = isDark ? 'light_mode' : 'dark_mode';
      try {
        localStorage.setItem('cipherlab_theme', isDark ? 'dark' : 'light');
      } catch (e) {}
    });
  }

  var sidebarToggle = document.getElementById('sidebar-toggle');
  var sidebarNav = document.getElementById('sidebar-nav');
  if (sidebarToggle && sidebarNav) {
    sidebarToggle.addEventListener('click', function () {
      sidebarNav.classList.toggle('hidden');
      sidebarNav.classList.toggle('flex');
    });
  }

  document.querySelectorAll('[data-copy-target]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var targetId = btn.getAttribute('data-copy-target');
      var targetEl = document.getElementById(targetId);
      if (!targetEl) return;
      var text = targetEl.textContent || '';
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).catch(function () {});
      }
      var label = btn.querySelector('.copy-label') || btn;
      var original = label.textContent;
      label.textContent = 'Copied!';
      setTimeout(function () {
        label.textContent = original;
      }, 1500);
    });
  });
})();
