const User = require('../models/User');
const { publicUrl } = require('../config/cloudinary');
const SecurityLog = require('../models/SecurityLog');
const { validatePassword, normalizePhone } = require('../utils/security');

// GET /api/users/profile
exports.getProfile = async (req, res) => {
  try {
    const user = await User.findById(req.user._id);
    res.json({ success: true, user });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Erreur serveur.' });
  }
};

// PUT /api/users/profile
exports.updateProfile = async (req, res) => {
  try {
    // Liste blanche stricte : le rôle, les statuts de vérification et le
    // score de fraude ne sont pas modifiables ici (ni nulle part par l'utilisateur).
    const { name, phone, whatsapp, email } = req.body;
    const updateData = {};
    if (name) updateData.name = String(name).trim().slice(0, 100);

    /* E-mail facultatif : un compte créé avec le seul numéro peut en
       ajouter un plus tard. Le changer annule sa confirmation. */
    if (email !== undefined && String(email).trim()) {
      const nouvel = String(email).toLowerCase().trim();
      if (!/^\S+@\S+\.\S+$/.test(nouvel)) {
        return res.status(400).json({ success: false, message: 'Adresse e-mail invalide.' });
      }
      if (nouvel !== req.user.email) {
        if (await User.exists({ email: nouvel, _id: { $ne: req.user._id } })) {
          return res.status(400).json({ success: false, message: 'Email déjà utilisé.' });
        }
        updateData.email = nouvel;
        updateData.emailVerified = false;
        await SecurityLog.record({ event: 'email_changed', severity: 'warning', user: req.user._id, ip: req.ip });
      }
    }

    // Changer de numéro annule la vérification téléphone : il faut la refaire.
    if (phone) {
      const normalized = normalizePhone(phone);
      if (normalized !== req.user.phone) {
        // Le numéro sert à se connecter : il ne peut pas être celui d'un autre compte
        if (await User.exists({ phone: normalized, _id: { $ne: req.user._id } })) {
          return res.status(400).json({ success: false, message: 'Ce numéro est déjà utilisé par un autre compte.' });
        }
        updateData.phone = normalized;
        updateData.phoneVerified = false;
        await SecurityLog.record({
          event: 'phone_changed', severity: 'warning',
          user: req.user._id, ip: req.ip,
        });
      }
    }

    /* WhatsApp : normalisé comme un téléphone pour que wa.me reçoive un
       numéro international. Une chaîne vide est acceptée — c'est ainsi que
       le propriétaire retire son numéro s'il ne veut plus être joint là. */
    if (whatsapp !== undefined) {
      const brut = String(whatsapp).trim();
      updateData.whatsapp = brut ? normalizePhone(brut) : '';
    }

    // Photo de profil uploadée
    if (req.file) {
      updateData.profileImage = {
        url: publicUrl(req.file, req, 'profiles'),
        publicId: req.file.filename,
      };
    }

    const user = await User.findByIdAndUpdate(req.user._id, updateData, { new: true });
    res.json({ success: true, message: 'Profil mis à jour.', user });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Erreur lors de la mise à jour.' });
  }
};

// PUT /api/users/change-password
exports.changePassword = async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;
    const user = await User.findById(req.user._id).select('+password');

    if (!(await user.comparePassword(currentPassword))) {
      await SecurityLog.record({
        event: 'password_change_failed', severity: 'warning',
        user: req.user._id, ip: req.ip,
      });
      return res.status(400).json({ success: false, message: 'Mot de passe actuel incorrect.' });
    }

    const { valid, errors } = validatePassword(newPassword || '');
    if (!valid) {
      return res.status(400).json({
        success: false,
        message: `Mot de passe trop faible : il faut ${errors.join(', ')}.`,
      });
    }

    user.password = newPassword;
    await user.save();

    // Le hook du modèle incrémente tokenVersion : les autres sessions tombent.
    await SecurityLog.record({ event: 'password_changed', user: user._id, ip: req.ip });
    res.json({
      success: true,
      message: 'Mot de passe modifié. Vos autres sessions ont été déconnectées.',
    });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Erreur serveur.' });
  }
};

/**
 * DELETE /api/users/me — « Supprimer mon compte ».
 *
 * Le mot de passe est redemandé : un téléphone laissé déverrouillé ne doit
 * pas suffire à effacer un compte. Tout est supprimé définitivement (voir
 * services/suppressionCompte.js). Un administrateur ne peut pas supprimer
 * son propre compte ici : il faut garder au moins une personne aux commandes.
 */
exports.deleteMe = async (req, res) => {
  try {
    const { password } = req.body || {};
    if (!password) {
      return res.status(400).json({ success: false, message: 'Entrez votre mot de passe pour confirmer.' });
    }
    const user = await User.findById(req.user._id).select('+password role');
    if (!user) return res.status(404).json({ success: false, message: 'Compte introuvable.' });
    if (user.role === 'admin') {
      return res.status(400).json({ success: false, message: "Un compte administrateur ne peut pas être supprimé d'ici." });
    }
    if (!(await user.comparePassword(password))) {
      await SecurityLog.record({ event: 'account_delete_wrong_password', severity: 'warning', user: user._id, ip: req.ip });
      // 400 et non 401 : le site déconnecte sur tout 401, une faute de frappe ne doit pas
      return res.status(400).json({ success: false, message: 'Mot de passe incorrect.' });
    }

    const { supprimerCompte } = require('../services/suppressionCompte');
    const { annonces } = await supprimerCompte(user._id);
    await SecurityLog.record({
      event: 'account_self_deleted', severity: 'info',
      user: user._id, ip: req.ip, userAgent: req.get('user-agent'), meta: { annonces },
    });
    res.json({ success: true, message: 'Votre compte a été supprimé.' });
  } catch (error) {
    console.error('[suppression compte]', error.message);
    res.status(500).json({ success: false, message: 'Suppression impossible pour le moment. Réessayez.' });
  }
};
