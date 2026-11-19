// semel. Preview-Navigation
// Macht die Tabs in der unteren Leiste und das Profil-Icon oben rechts klickbar,
// so wie in der echten App. Der App-Code wird NICHT verändert.
(function () {
  var current = (location.pathname.split('/').pop() || 'live.html').toLowerCase();

  function go(target) {
    if (target && target !== current) {
      window.location.href = target;
    }
  }

  var labelMap = {
    'live': 'live.html',
    'gallery': 'gallery.html',
    'galerie': 'gallery.html',
    'top 100': 'top100.html',
    'market': 'market.html'
  };

  // Untere Tab-Leiste (Live / Gallery / Top 100 / Market)
  document.querySelectorAll('.bottom-nav .tab').forEach(function (tab) {
    tab.style.cursor = 'pointer';
    tab.addEventListener('click', function () {
      var label = tab.textContent.trim().toLowerCase();
      go(labelMap[label]);
    });
  });

  // Profil-Icon oben rechts (letztes Icon in der Header-Leiste)
  var profileIcon = document.querySelector('.header-icons .icon-btn:last-child');
  if (profileIcon) {
    profileIcon.style.cursor = 'pointer';
    profileIcon.addEventListener('click', function () {
      go('account.html');
    });
  }

  // Logo → zurück zu Live
  var logo = document.querySelector('.logo');
  if (logo) {
    logo.style.cursor = 'pointer';
    logo.addEventListener('click', function () {
      go('live.html');
    });
  }
})();
