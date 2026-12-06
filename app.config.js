// Configuration dynamique : reprend app.json et ajoute l'adresse de base du site Web.
// Sur GitHub Pages, le site est servi sous https://<compte>.github.io/<depot>/,
// donc toutes les pages et tous les fichiers doivent commencer par /<depot>.
// PUBLIER_WEB.bat remplit EXPO_BASE_URL automatiquement.
module.exports = ({ config }) => ({
  ...config,
  experiments: {
    ...(config.experiments || {}),
    baseUrl: process.env.EXPO_BASE_URL || '',
  },
});
