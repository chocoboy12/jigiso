#!/usr/bin/env node
/**
 * Copie les pièces d'identité du disque (uploads/private/kyc) vers la base
 * MongoDB indiquée, dans le stockage privé GridFS « kyc » utilisé en ligne
 * (PRIVATE_STORAGE=mongo, ou Vercel sans bucket).
 *
 *   node scripts/copier-kyc-vers-base.js [fichier-env]   (défaut : .env.production)
 *
 * La clé de chaque fichier reste « <userId>/<nom> », comme sur le disque :
 * le serveur les retrouve sans rien changer dans les comptes.
 * Relançable : un fichier déjà présent sous la même clé n'est pas recopié.
 * Rien n'est supprimé du disque.
 */
const path = require('path');
const fs = require('fs');
const dotenv = require('dotenv');
const mongoose = require('mongoose');

const ROOT = path.join(__dirname, '..');
const DIR = path.join(ROOT, 'uploads', 'private', 'kyc');
const env = dotenv.parse(fs.readFileSync(path.resolve(ROOT, process.argv[2] || '.env.production')));
const MIME = { '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp', '.pdf': 'application/pdf' };

(async () => {
  await mongoose.connect(env.MONGODB_URI);
  const bucket = new mongoose.mongo.GridFSBucket(mongoose.connection.db, { bucketName: 'kyc' });
  const fichiers = fs.existsSync(DIR)
    ? fs.readdirSync(DIR, { recursive: true }).filter(f => fs.statSync(path.join(DIR, f)).isFile())
    : [];
  let copies = 0, deja = 0;
  for (const rel of fichiers) {
    const key = rel.split(path.sep).join('/');
    if ((await bucket.find({ filename: key }).toArray()).length) { deja++; continue; }
    const buffer = fs.readFileSync(path.join(DIR, rel));
    await new Promise((ok, ko) => {
      bucket.openUploadStream(key, { metadata: { mime: MIME[path.extname(key).toLowerCase()] || 'application/octet-stream' } })
        .on('finish', ok).on('error', ko).end(buffer);
    });
    copies++;
  }
  console.log(`✓ Pièces d'identité : ${copies} copiée(s), ${deja} déjà présente(s), sur ${fichiers.length} fichier(s).`);
  await mongoose.disconnect();
})().catch(async e => { console.error('✖', e.message.replace(/mongodb\+srv:\/\/[^@]+@/, 'mongodb+srv://***@')); process.exit(1); });
