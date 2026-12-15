const User = require('../models/User');
const Property = require('../models/Property');
const RentalRequest = require('../models/RentalRequest');
const Report = require('../models/Report');
const Favorite = require('../models/Favorite');
const { deleteImage } = require('../config/cloudinary');
const risk = require('../services/risk');
const alertMatcher = require('../services/alertMatcher');
const enFond = require('../utils/enFond');
const recommender = require('../services/recommender');
const MlModel = require('../models/MlModel');

// ─── GET /api/admin/stats ─────────────────────────────────
exports.getStats = async (req, res) => {
  try {
    const [
      totalUsers, totalOwners, totalTenants,
      totalProperties, pendingProperties, approvedProperties,
      rentedProperties, totalRequests, pendingReports,
      blockedUsers
    ] = await Promise.all([
      User.countDocuments({ role: { $ne: 'admin' } }),
      User.countDocuments({ role: 'owner' }),
      User.countDocuments({ role: 'tenant' }),
      Property.countDocuments(),
      Property.countDocuments({ status: 'pending' }),
      Property.countDocuments({ status: 'approved' }),
      Property.countDocuments({ status: 'rented' }),
      RentalRequest.countDocuments(),
      Report.countDocuments({ status: 'pending' }),
      User.countDocuments({ isBlocked: true }),
    ]);

    res.json({
      success: true,
      stats: {
        users: { total: totalUsers, owners: totalOwners, tenants: totalTenants, blocked: blockedUsers },
        properties: { total: totalProperties, pending: pendingProperties, approved: approvedProperties, rented: rentedProperties },
        requests: { total: totalRequests },
        reports: { pending: pendingReports },
      },
    });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Erreur serveur.' });
  }
};

// ─── GET /api/admin/users ─────────────────────────────────
exports.getUsers = async (req, res) => {
  try {
    const { role, search, page = 1, limit = 20 } = req.query;
    const filter = {};
    if (role) filter.role = role;
    if (search) {
      filter.$or = [
        { name: { $regex: search, $options: 'i' } },
        { email: { $regex: search, $options: 'i' } },
        { phone: { $regex: search, $options: 'i' } },
      ];
    }

    const total = await User.countDocuments(filter);
    const users = await User.find(filter)
      .sort({ createdAt: -1 })
      .skip((parseInt(page) - 1) * parseInt(limit))
      .limit(parseInt(limit));

    res.json({ success: true, total, users });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Erreur serveur.' });
  }
};

// ─── PUT /api/admin/users/:id/block ───────────────────────
exports.toggleBlockUser = async (req, res) => {
  try {
    const user = await User.findById(req.params.id);
    if (!user) return res.status(404).json({ success: false, message: 'Utilisateur introuvable.' });
    if (user.role === 'admin') return res.status(400).json({ success: false, message: 'Impossible de bloquer un admin.' });

    user.isBlocked = !user.isBlocked;
    await user.save();

    res.json({
      success: true,
      message: user.isBlocked ? 'Utilisateur bloqué.' : 'Utilisateur débloqué.',
      user,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Erreur serveur.' });
  }
};

// ─── DELETE /api/admin/users/:id ──────────────────────────
exports.deleteUser = async (req, res) => {
  try {
    const user = await User.findById(req.params.id).select('+ownerVerification.documents');
    if (!user) return res.status(404).json({ success: false, message: 'Utilisateur introuvable.' });
    if (user.role === 'admin') return res.status(400).json({ success: false, message: 'Impossible de supprimer un admin.' });

    /* Pièces d'identité : documents privés, sans raison d'être conservés
       une fois le compte supprimé. Effacées du stockage (disque, base ou
       Cloud Storage selon l'hébergement). */
    for (const doc of user.ownerVerification?.documents || []) {
      if (doc.storageKey) await privateStorage.remove(doc.storageKey).catch(e => console.error('[KYC] suppression', e.message));
    }

    /* Les annonces d'un propriétaire supprimé restaient en ligne sans
       personne derrière : un locataire ne pouvait plus rien en faire (la
       demande de location plantait). On les retire avec le compte. */
    const annonces = await Property.find({ owner: user._id }).select('images');
    for (const a of annonces) {
      for (const img of a.images) {
        if (img.publicId) await deleteImage(img.publicId).catch(() => {});
      }
    }
    await Favorite.deleteMany({ property: { $in: annonces.map(a => a._id) } });
    await Property.deleteMany({ owner: user._id });

    await user.deleteOne();
    res.json({
      success: true,
      message: annonces.length
        ? `Utilisateur supprimé, avec ${annonces.length} annonce${annonces.length > 1 ? 's' : ''}.`
        : 'Utilisateur supprimé.',
    });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Erreur serveur.' });
  }
};

// ─── GET /api/admin/properties ────────────────────────────
exports.getAllProperties = async (req, res) => {
  try {
    const { status, risque, page = 1, limit = 20 } = req.query;
    const filter = status ? { status } : {};
    /* File « à examiner » : risque moyen ou élevé, le plus risqué d'abord.
       Les annonces louées ou refusées n'y figurent pas, sauf filtre explicite. */
    if (risque) {
      filter['risk.level'] = risque === 'eleve' ? 'eleve' : { $in: ['moyen', 'eleve'] };
      if (!status) filter.status = { $in: ['pending', 'approved'] };
    }
    const total = await Property.countDocuments(filter);
    const properties = await Property.find(filter)
      .select('+risk')
      .populate('owner', 'name email phone profileImage')
      .sort(risque ? { 'risk.score': -1, createdAt: -1 } : { createdAt: -1 })
      .skip((parseInt(page) - 1) * parseInt(limit))
      .limit(parseInt(limit));

    res.json({ success: true, total, properties });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Erreur serveur.' });
  }
};

// ─── PUT /api/admin/properties/:id/approve ────────────────
exports.approveProperty = async (req, res) => {
  try {
    const property = await Property.findByIdAndUpdate(
      req.params.id,
      { status: 'approved', adminNote: '' },
      { new: true }
    );
    if (!property) return res.status(404).json({ success: false, message: 'Logement introuvable.' });
    res.json({ success: true, message: 'Annonce approuvée avec succès.', property });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Erreur serveur.' });
  }
};

// ─── PUT /api/admin/properties/:id/reject ─────────────────
exports.rejectProperty = async (req, res) => {
  try {
    const { reason } = req.body;
    const property = await Property.findByIdAndUpdate(
      req.params.id,
      { status: 'rejected', adminNote: reason || 'Annonce refusée par l\'administrateur.' },
      { new: true }
    );
    if (!property) return res.status(404).json({ success: false, message: 'Logement introuvable.' });
    res.json({ success: true, message: 'Annonce refusée.', property });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Erreur serveur.' });
  }
};

// ─── GET /api/admin/reports ───────────────────────────────
exports.getReports = async (req, res) => {
  try {
    const reports = await Report.find()
      .populate('reporter', 'name email')
      .populate('property', 'title city')
      .sort({ createdAt: -1 });
    res.json({ success: true, reports });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Erreur serveur.' });
  }
};

// ─── PUT /api/admin/reports/:id ───────────────────────────
exports.updateReport = async (req, res) => {
  try {
    const { status, adminNote } = req.body;
    const report = await Report.findByIdAndUpdate(
      req.params.id,
      { status, adminNote },
      { new: true }
    );
    res.json({ success: true, message: 'Signalement mis à jour.', report });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Erreur serveur.' });
  }
};

// ─── Avec emails ──────────────────────────────────────────
const emailService = require('../services/email.service');

// Override approveProperty avec email
exports.approvePropertyWithEmail = async (req, res) => {
  try {
    const Property = require('../models/Property');
    const avant = await Property.findById(req.params.id).select('publishedAt').lean();
    if (!avant) return res.status(404).json({ success: false, message: 'Logement introuvable.' });
    const premiere = !avant.publishedAt;

    const property = await Property.findByIdAndUpdate(
      req.params.id,
      { status: 'approved', adminNote: '', moderatedAt: new Date(), ...(premiere ? { publishedAt: new Date() } : {}) },
      { new: true },
    ).populate('owner', 'name email');

    if (property.owner) {
      emailService.sendPropertyApproved({
        ownerEmail: property.owner.email,
        ownerName: property.owner.name,
        propertyTitle: property.title,
        propertyId: property._id,
      }).catch(err => console.error('Email approbation:', err.message));
    }

    // Première publication : on prévient les alertes qui correspondent
    if (premiere) enFond(alertMatcher.notifierNouvelleAnnonce(property));

    // Loyer validé : un changement brutal ensuite sera signalé à la modération
    await Property.updateOne({ _id: property._id }, { approvedPrice: property.price });
    // Lieux à proximité recherchés dès la validation : la fiche les affiche d'emblée
    if (property.location?.lat) {
      enFond(require('../services/alentours').obtenir(property.locationApprox?.lat ? property.locationApprox
        : require('../services/privacy').approcher(property.location, property._id)).catch(() => {}));
    }

    // Chaque décision devient un exemple pour le modèle de risque
    risk.apprendreDecision(property._id, false);
    recommender.invalider();
    res.json({ success: true, message: 'Annonce approuvée. Email envoyé au propriétaire.', property });
  } catch { res.status(500).json({ success: false, message: 'Erreur serveur.' }); }
};

exports.rejectPropertyWithEmail = async (req, res) => {
  try {
    const { reason } = req.body;
    const property = await require('../models/Property')
      .findByIdAndUpdate(req.params.id, { status: 'rejected', adminNote: reason || 'Annonce refusée.' }, { new: true })
      .populate('owner', 'name email');
    if (!property) return res.status(404).json({ success: false, message: 'Logement introuvable.' });

    emailService.sendPropertyRejected({
      ownerEmail: property.owner.email,
      ownerName: property.owner.name,
      propertyTitle: property.title,
      reason,
    }).catch(err => console.error('Email refus:', err.message));

    risk.apprendreDecision(property._id, true);
    recommender.invalider();
    res.json({ success: true, message: 'Annonce refusée. Email envoyé au propriétaire.', property });
  } catch { res.status(500).json({ success: false, message: 'Erreur serveur.' }); }
};


/* ══════════════ Vérification d'identité des propriétaires ══════════════ */

const SecurityLog = require('../models/SecurityLog');
const privateStorage = require('../services/privateStorage');

/** GET /api/admin/verifications — dossiers en attente */
exports.getVerifications = async (req, res) => {
  try {
    const status = req.query.status || 'pending';
    // Sous-champs listés un par un : projeter `ownerVerification` ET
    // `ownerVerification.documents` provoque une collision de chemin MongoDB.
    const users = await User.find({ 'ownerVerification.status': status })
      .select([
        'name', 'email', 'phone', 'role', 'createdAt',
        'emailVerified', 'fraudScore', 'fraudFlags',
        'ownerVerification.status',
        'ownerVerification.submittedAt',
        'ownerVerification.reviewedAt',
        'ownerVerification.rejectionReason',
        'ownerVerification.analyse',
        '+ownerVerification.documents',
      ].join(' '))
      .sort({ 'ownerVerification.submittedAt': 1 })
      .lean();

    // On expose la liste des pièces fournies, jamais leur contenu ni leur chemin
    const safe = users.map(u => ({
      ...u,
      ownerVerification: {
        ...u.ownerVerification,
        documents: (u.ownerVerification?.documents || []).map(d => ({
          kind: d.kind, mime: d.mime, uploadedAt: d.uploadedAt,
        })),
      },
    }));

    res.json({ success: true, count: safe.length, verifications: safe });
  } catch (error) {
    console.error('[admin/verifications]', error.message);
    res.status(500).json({ success: false, message: 'Erreur serveur.' });
  }
};

/**
 * GET /api/admin/verifications/:userId/document/:kind
 * Sert une pièce d'identité en flux, à l'administrateur uniquement.
 * Les fichiers ne sont jamais accessibles par URL publique.
 */
exports.getVerificationDocument = async (req, res) => {
  try {
    const user = await User.findById(req.params.userId).select('+ownerVerification.documents');
    const doc = user?.ownerVerification?.documents?.find(d => d.kind === req.params.kind);
    if (!doc) return res.status(404).json({ success: false, message: 'Document introuvable.' });

    await SecurityLog.record({
      event: 'kyc_document_viewed', severity: 'info',
      user: req.user._id, targetUser: user._id, ip: req.ip,
      meta: { kind: doc.kind },
    });

    res.setHeader('Content-Type', doc.mime || 'application/octet-stream');
    res.setHeader('Content-Disposition', 'inline');
    res.setHeader('Cache-Control', 'no-store');
    // Disque local en développement, Cloud Storage en production (garde-fou « ../ » inclus)
    res.send(await privateStorage.read(doc.storageKey));
  } catch (error) {
    res.status(500).json({ success: false, message: 'Lecture impossible.' });
  }
};

/** PUT /api/admin/verifications/:userId — { decision: 'approve'|'reject', reason } */
exports.decideVerification = async (req, res) => {
  try {
    const { decision, reason } = req.body;
    if (!['approve', 'reject'].includes(decision)) {
      return res.status(400).json({ success: false, message: 'Décision invalide.' });
    }
    if (decision === 'reject' && !reason?.trim()) {
      return res.status(400).json({ success: false, message: 'Un motif est requis pour refuser.' });
    }

    const user = await User.findById(req.params.userId);
    if (!user) return res.status(404).json({ success: false, message: 'Compte introuvable.' });

    const approved = decision === 'approve';

    user.ownerVerification.status = approved ? 'approved' : 'rejected';
    user.ownerVerification.reviewedAt = new Date();
    user.ownerVerification.reviewedBy = req.user._id;
    user.ownerVerification.rejectionReason = approved ? undefined : reason.trim();
    await user.save({ validateBeforeSave: false });

    await SecurityLog.record({
      event: approved ? 'kyc_approved' : 'kyc_rejected',
      severity: 'warning',
      user: req.user._id, targetUser: user._id, ip: req.ip,
      // On trace si l'adresse était confirmée au moment de la décision :
      // l'e-mail ne bloque plus, mais il reste un signal vérifiable après coup.
      meta: { reason: approved ? undefined : reason, emailVerified: user.emailVerified },
    });

    emailService.sendKycDecision({
      userEmail: user.email, userName: user.name, approved, reason,
    }).catch(err => console.error('Email décision KYC:', err.message));

    res.json({
      success: true,
      message: approved ? 'Propriétaire vérifié.' : 'Dossier refusé.',
      status: user.ownerVerification.status,
    });
  } catch (error) {
    console.error('[KYC admin]', error.message);
    res.status(500).json({ success: false, message: 'Erreur serveur.' });
  }
};

/** GET /api/admin/security-logs — journal des actions sensibles */
exports.getSecurityLogs = async (req, res) => {
  try {
    const { severity, event, limit = 100 } = req.query;
    const filter = {};
    if (severity) filter.severity = severity;
    if (event) filter.event = event;

    const logs = await SecurityLog.find(filter)
      .populate('user', 'name email role')
      .populate('targetUser', 'name email')
      .sort({ createdAt: -1 })
      .limit(Math.min(parseInt(limit) || 100, 500))
      .lean();

    res.json({ success: true, count: logs.length, logs });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Erreur serveur.' });
  }
};

/* ── Score de risque ─────────────────────────────────────────── */

/**
 * GET /api/admin/properties/:id/risk — score recalculé à l'instant, avec ses
 * raisons et l'état du modèle appris (nombre d'exemples, exactitude).
 */
exports.getPropertyRisk = async (req, res) => {
  try {
    const r = await risk.mettreAJour(req.params.id);
    if (!r) return res.status(404).json({ success: false, message: 'Logement introuvable.' });
    res.json({ success: true, risk: r });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Erreur serveur.' });
  }
};

/**
 * POST /api/admin/risk/refresh — recalcule le score des annonces en attente
 * ou publiées (empreintes de photos manquantes comprises), pour tenir compte
 * des annonces arrivées depuis : une photo publiée hier peut révéler
 * aujourd'hui une copie. Renvoie aussi l'état du modèle et la file à examiner.
 */
exports.refreshRisks = async (req, res) => {
  try {
    const annonces = await Property.find({ status: { $in: ['pending', 'approved'] } })
      .select('_id').sort({ createdAt: -1 }).limit(1000).lean();
    for (const p of annonces) await risk.mettreAJour(p._id);
    const [modele, aExaminer] = await Promise.all([
      MlModel.findOne({ name: 'risk' }).lean(),
      Property.countDocuments({ status: { $in: ['pending', 'approved'] }, 'risk.level': { $in: ['moyen', 'eleve'] } }),
    ]);
    res.json({
      success: true, updated: annonces.length, aExaminer,
      model: modele ? { samples: modele.samples, accuracy: modele.accuracy, trainedAt: modele.trainedAt } : null,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Erreur serveur.' });
  }
};
