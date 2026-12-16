/* Mention des cartes dans la langue du site (la langue courante est posée
   sur <html lang> par LanguageContext). Leaflet l'écrit sinon en anglais. */
export const creditsCarte = () => (document.documentElement.lang === 'en'
  ? '&copy; OpenStreetMap contributors'
  : '&copy; contributeurs OpenStreetMap');

export const prefixeCarte = () => (document.documentElement.lang === 'en'
  ? '<a href="https://leafletjs.com" title="Leaflet, interactive map library" target="_blank" rel="noreferrer">Leaflet</a>'
  : '<a href="https://leafletjs.com" title="Leaflet, bibliothèque de cartes" target="_blank" rel="noreferrer">Leaflet</a>');
