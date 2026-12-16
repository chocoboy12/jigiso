/**
 * Suppression complète d'un compte, utilisée par :
 *   - le bouton « Supprimer mon compte » (DELETE /api/users/me) ;
 *   - l'administration (DELETE /api/admin/users/:id).
 *
 * Ce qui est effacé, conformément à la page Confidentialité :
 *   - les pièces d'identité (stockage privé) et la photo de profil ;
 *   - les annonces du compte, leurs photos, et tout ce qui s'y rattache
 *     (favoris, demandes, visites, avis, messages, consultations) ;
 *   - ses favoris, alertes, messages, demandes, visites, avis, appareils
 *     et l'historique de ses consultations.
 * Ce qui est gardé, sans lien vers la personne : ses signalements et ses
 * retours sur le site (rendus anonymes), les lieux qu'elle a proposés.
 * Le journal de sécurité est gardé (il s'efface seul au bout d'un an) :
 * il sert justement à tracer les fraudes et les suppressions.
 */
const User = require('../models/User');
const Property = require('../models/Property');
const Favorite = require('../models/Favorite');
const Alert = require('../models/Alert');
const Message = require('../models/Message');
const RentalRequest = require('../models/RentalRequest');
const Visit = require('../models/Visit');
const Review = require('../models/Review');
const Report = require('../models/Report');
const Interaction = require('../models/Interaction');
const Device = require('../models/Device');
const Feedback = require('../models/Feedback');
const Poi = require('../models/Poi');
const privateStorage = require('./privateStorage');
const { deleteImage } = require('../config/cloudinary');

async function supprimerCompte(userId) {
  const user = await User.findById(userId).select('+ownerVerification.documents');
  if (!user) return null;
  const id = user._id;

  // Pièces d'identité
  for (const doc of user.ownerVerification?.documents || []) {
    if (doc.storageKey) await privateStorage.remove(doc.storageKey).catch(e => console.error('[suppression] KYC', e.message));
  }
  // Photo de profil
  if (user.profileImage?.publicId) await deleteImage(user.profileImage.publicId).catch(() => {});

  // Annonces du compte, leurs photos et tout ce qui s'y rattache
  const annonces = await Property.find({ owner: id }).select('images');
  const ids = annonces.map(a => a._id);
  for (const a of annonces) {
    for (const img of a.images || []) if (img.publicId) await deleteImage(img.publicId).catch(() => {});
  }
  if (ids.length) {
    const surAnnonces = { property: { $in: ids } };
    await Promise.all([
      Favorite.deleteMany(surAnnonces), RentalRequest.deleteMany(surAnnonces), Visit.deleteMany(surAnnonces),
      Review.deleteMany(surAnnonces), Message.deleteMany(surAnnonces), Interaction.deleteMany(surAnnonces),
      Report.deleteMany(surAnnonces),
    ]);
    await Property.deleteMany({ owner: id });
  }

  // Activité du compte ailleurs sur le site
  await Promise.all([
    Favorite.deleteMany({ user: id }),
    Alert.deleteMany({ user: id }),
    Interaction.deleteMany({ user: id }),
    Device.deleteMany({ user: id }),
    Message.deleteMany({ $or: [{ sender: id }, { receiver: id }] }),
    RentalRequest.deleteMany({ $or: [{ tenant: id }, { owner: id }] }),
    Visit.deleteMany({ $or: [{ tenant: id }, { owner: id }] }),
    Review.deleteMany({ $or: [{ reviewer: id }, { owner: id }] }),
    // Un logement réservé par ce locataire redevient libre
    Property.updateMany({ 'reservation.tenant': id }, { $unset: { reservation: 1 } }),
    // Gardés sans lien vers la personne
    Report.updateMany({ reporter: id }, { $unset: { reporter: 1 } }),
    Feedback.updateMany({ user: id }, { $set: { user: null } }),
    Poi.updateMany({ proposePar: id }, { $unset: { proposePar: 1 } }),
  ]);

  await user.deleteOne();
  return { annonces: ids.length };
}

module.exports = { supprimerCompte };
