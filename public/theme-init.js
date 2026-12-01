(function () {
  var themeBg = {
    mist: '#f4f6fb',
    aurora: '#eff3ff',
    paper: '#f7f4ed',
    wallpaper: '#f1f5f9',
  };
  try {
    var saved = localStorage.getItem('lumina_theme_boot');
    var theme = saved && themeBg[saved] ? saved : 'mist';
    document.documentElement.setAttribute('data-theme', theme);
    document.documentElement.style.backgroundColor = themeBg[theme];
  } catch (_) {
    document.documentElement.setAttribute('data-theme', 'mist');
    document.documentElement.style.backgroundColor = '#f4f6fb';
  }
})();
