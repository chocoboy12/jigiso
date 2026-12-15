#!/usr/bin/env node
/**
 * Envoie sur Cloudinary les photos encore rangées dans backend/uploads/ et
 * met à jour leurs adresses dans la base.
 *
 *   node scripts/migrer-photos-cloudinary.js              simulation : n'écrit rien
 *   node scripts/migrer-photos-cloudinary.js --appliquer  envoie et met à jour
 *
 * Options :
 *   --cles <fichier>   fichier qui contient les clés Cloudinary (défaut : .env.production)
 *   --base <uri>       base à mettre à jour (défaut : MONGODB_URI du fichier .env)
 *
 * Ce qui est traité : photos de profil (users.profileImage) et photos
 * d'annonces (properties.images). Les pièces d'identité (uploads/private)
 * ne vont JAMAIS sur Cloudinary, où les fichiers sont publics.
 *
 * Sécurité :
 *   - avant toute écriture, copie complète de la base (mongodump) et liste des
 *     anciennes valeurs dans backend/sauvegardes/ ;
 *   - aucun fichier local n'est supprimé ;
 *   - relançable : une photo déjà sur Cloudinary est ignorée.
 */
const path = require('path');
const fs = require('fs');
const { execFileSync } = require('child_process');
const dotenv = require('dotenv');

const ROOT = path.join(__dirname, '..');
const args = process.argv.slice(2);
const opt = (nom, defaut) => { const i = args.indexOf(nom); return i >= 0 ? args[i + 1] : defaut; };
const APPLIQUER = args.includes('--appliquer');

/* Base : celle du .env local, sauf si on en indique une autre */
const local = dotenv.parse(fs.readFileSync(path.join(ROOT, '.env')));
const BASE = opt('--base', local.MONGODB_URI);

/* Clés Cloudinary : dans .env.production, sans jamais les afficher */
const fichierCles = path.resolve(ROOT, opt('--cles', '.env.production'));
const cles = fs.existsSync(fichierCles) ? dotenv.parse(fs.readFileSync(fichierCles)) : {};
const manque = ['CLOUDINARY_CLOUD_NAME', 'CLOUDINARY_API_KEY', 'CLOUDINARY_API_SECRET'].filter(k => !cles[k]);
if (manque.length) {
  console.error(`✖ Clés Cloudinary manquantes dans ${path.basename(fichierCles)} : ${manque.join(', ')}`);
  process.exit(1);
}

const cloudinary = require('cloudinary').v2;
cloudinary.config({
  cloud_name: cles.CLOUDINARY_CLOUD_NAME,
  api_key: cles.CLOUDINARY_API_KEY,
  api_secret: cles.CLOUDINARY_API_SECRET,
  secure: true,
});
const mongoose = require('mongoose');

/* « http://localhost:5001/uploads/profiles/x.jpg » ou « /uploads/profiles/x.jpg »
   → chemin du fichier sur le disque, ou null si ce n'est pas un fichier local */
function fichierLocal(url) {
  if (!url || /res\.cloudinary\.com/.test(url)) return null;
  const m = String(url).match(/\/uploads\/(.+?)(\?.*)?$/);
  if (!m || m[1].startsWith('private/')) return null;
  return path.join(ROOT, 'uploads', decodeURIComponent(m[1]));
}

async function envoyer(fichier, dossier) {
  const r = await cloudinary.uploader.upload(fichier, {
    folder: dossier,
    public_id: path.parse(fichier).name,   // garde le nom actuel : relancer ne crée pas de doublon
    overwrite: false,
    resource_type: 'image',
  });
  return { url: r.secure_url, publicId: r.public_id };
}

(async () => {
  console.log(APPLIQUER ? '▶ Mode APPLIQUER : envoi et mise à jour de la base' : '▶ Simulation : rien ne sera modifié (ajoutez --appliquer)');

  // Vérifie les clés avant tout le reste
  try { await cloudinary.api.ping(); console.log('✓ Clés Cloudinary valides'); }
  catch (e) { console.error('✖ Cloudinary refuse les clés :', e.error?.message || e.message); process.exit(1); }

  await mongoose.connect(BASE);
  const db = mongoose.connection.db;

  /* Ce qu'il y a à faire */
  const taches = [];
  for (const u of await db.collection('users').find({ 'profileImage.url': /\/uploads\// }).toArray()) {
    taches.push({ col: 'users', id: u._id, chemin: 'profileImage', ancien: u.profileImage, dossier: 'malirent/profiles', nom: u.name });
  }
  for (const p of await db.collection('properties').find({ 'images.url': /\/uploads\// }).toArray()) {
    p.images.forEach((img, i) => {
      if (fichierLocal(img.url)) taches.push({ col: 'properties', id: p._id, chemin: `images.${i}`, ancien: img, dossier: 'malirent/properties', nom: p.title });
    });
  }

  let absents = 0;
  for (const t of taches) {
    t.fichier = fichierLocal(t.ancien.url);
    t.present = !!t.fichier && fs.existsSync(t.fichier);
    if (!t.present) absents++;
    console.log(`${t.present ? '•' : '✖ introuvable :'} ${t.col} « ${t.nom} » → ${t.fichier ? path.relative(ROOT, t.fichier) : t.ancien.url}`);
  }
  console.log(`${taches.length} photo(s) à envoyer${absents ? `, dont ${absents} dont le fichier manque (ignorées)` : ''}.`);

  if (!APPLIQUER || taches.length === 0) { await mongoose.disconnect(); return; }

  /* Sauvegardes avant d'écrire quoi que ce soit */
  const horodatage = new Date().toISOString().replace(/[:.]/g, '-');
  const dossierSauvegarde = path.join(ROOT, 'sauvegardes', `avant-cloudinary-${horodatage}`);
  fs.mkdirSync(dossierSauvegarde, { recursive: true });
  execFileSync('mongodump', ['--uri', BASE, '--out', path.join(dossierSauvegarde, 'base'), '--quiet']);
  fs.writeFileSync(path.join(dossierSauvegarde, 'anciennes-valeurs.json'),
    JSON.stringify(taches.map(t => ({ col: t.col, id: String(t.id), chemin: t.chemin, ancien: t.ancien })), null, 2));
  console.log(`✓ Sauvegarde : ${path.relative(ROOT, dossierSauvegarde)}`);

  let ok = 0;
  for (const t of taches.filter(x => x.present)) {
    try {
      const { url, publicId } = await envoyer(t.fichier, t.dossier);
      await db.collection(t.col).updateOne({ _id: t.id }, {
        $set: { [`${t.chemin}.url`]: url, [`${t.chemin}.publicId`]: publicId },
      });
      ok++;
      console.log(`✓ ${t.col} « ${t.nom} » → ${url}`);
    } catch (e) {
      console.error(`✖ ${t.col} « ${t.nom} » : ${e.error?.message || e.message}`);
    }
  }
  console.log(`Terminé : ${ok} photo(s) envoyée(s) et mise(s) à jour. Les fichiers locaux sont conservés.`);
  await mongoose.disconnect();
})().catch(async e => { console.error('✖', e.message); await mongoose.disconnect().catch(() => {}); process.exit(1); });
