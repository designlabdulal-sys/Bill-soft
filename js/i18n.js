/* Design Lab - Language helper (Bangla default, English toggle) */
(function (g) {
  'use strict';
  var DL = g.DL || {}; g.DL = DL;
  DL.state = DL.state || { lang: 'bn', theme: 'light', user: null, settings: {}, route: 'dashboard', params: {} };
  /* L('বাংলা লেখা', 'English text') — picks by current language */
  DL.L = function (bn, en) { return DL.state.lang === 'en' ? en : bn; };
  DL.setLang = function (l) {
    DL.state.lang = l;
    try { localStorage.setItem('dl_lang', l); } catch (e) {}
    document.documentElement.lang = l === 'en' ? 'en' : 'bn';
  };
  try {
    var saved = localStorage.getItem('dl_lang');
    if (saved) DL.state.lang = saved;
    var th = localStorage.getItem('dl_theme');
    if (th) DL.state.theme = th;
  } catch (e) {}
  DL.setTheme = function (t) {
    DL.state.theme = t;
    document.documentElement.setAttribute('data-theme', t);
    try { localStorage.setItem('dl_theme', t); } catch (e) {}
  };
})(window);
