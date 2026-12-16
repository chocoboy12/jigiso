const mongoose = require('mongoose');

/**
 * Visites du site : un compteur par jour.
 *
 * Chaque ouverture du site compte, même si c'est la même personne qui
 * revient. Rien de personnel n'est gardé : ni adresse IP, ni compte, ni
 * identifiant. Seulement « tel jour, tant de visites ».
 *
 * Le jour est en heure du Mali (UTC, sans heure d'été).
 */
const siteVisitSchema = new mongoose.Schema({
  jour:     { type: String, required: true, unique: true },   // AAAA-MM-JJ
  visites:  { type: Number, default: 0, min: 0 },
});

const aujourdhui = () => new Date().toISOString().slice(0, 10);

/** Ajoute une visite au jour courant, sans jamais faire échouer la requête. */
siteVisitSchema.statics.compter = async function () {
  try {
    await this.updateOne({ jour: aujourdhui() }, { $inc: { visites: 1 } }, { upsert: true });
  } catch (err) {
    console.error('[visites du site]', err.message);
  }
};

/** Total des visites depuis le jour `depuis` (AAAA-MM-JJ) inclus, ou depuis toujours. */
siteVisitSchema.statics.total = async function (depuis) {
  const filtre = depuis ? { jour: { $gte: depuis } } : {};
  const [r] = await this.aggregate([{ $match: filtre }, { $group: { _id: null, n: { $sum: '$visites' } } }]);
  return r?.n || 0;
};

module.exports = mongoose.model('SiteVisit', siteVisitSchema);
