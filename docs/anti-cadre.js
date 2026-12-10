// Empêche d'afficher le jeu à l'intérieur d'une autre page (piège à clics).
// GitHub Pages ne permet pas d'envoyer l'en-tête X-Frame-Options, d'où ce script.
(function () {
  if (window.top === window.self) return;
  document.documentElement.style.display = 'none';
  try { window.top.location.replace(window.self.location.href); } catch (e) { /* la page reste masquée */ }
})();
