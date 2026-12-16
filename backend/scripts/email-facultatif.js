#!/usr/bin/env node
/**
 * Rend l'e-mail facultatif dans la base : l'index « email_1 » devient
 * « unique quand il est renseigné » (sparse). Sans ce changement, le
 * deuxième compte créé sans e-mail serait refusé.
 *
 * Aucune donnée n'est modifiée : seul l'index est remplacé. Avant de le
 * faire, la liste des index est sauvegardée dans backend/sauvegardes/.
 *
 *   node scripts/email-facultatif.js                 → simulation, base du .env
 *   node scripts/email-facultatif.js --appliquer     → applique, base du .env
 *   node scripts/email-facultatif.js --production --appliquer
 *                                                    → applique, base du .env.production
 */
const fs = require('fs');
const path = require('path');

const production = process.argv.includes('--production');
const appliquer = process.argv.includes('--appliquer');
require('dotenv').config({ path: path.join(__dirname, '..', production ? '.env.production' : '.env') });
const mongoose = require('mongoose');

(async () => {
  if (!process.env.MONGODB_URI) throw new Error('MONGODB_URI manquant');
  await mongoose.connect(process.env.MONGODB_URI);
  const users = mongoose.connection.db.collection('users');
  const base = production ? 'production (Atlas)' : 'locale';

  const index = await users.indexes();
  const actuel = index.find((i) => i.name === 'email_1');
  const vides = await users.countDocuments({ $or: [{ email: null }, { email: '' }] });
  console.log(`Base ${base} : index email_1 = ${actuel ? JSON.stringify({ unique: !!actuel.unique, sparse: !!actuel.sparse }) : 'absent'}`);

  if (vides) {
    throw new Error(`${vides} compte(s) ont un e-mail vide ou null : à examiner avant de continuer.`);
  }
  if (actuel?.unique && actuel?.sparse) {
    console.log('Déjà à jour, rien à faire.');
    return mongoose.disconnect();
  }
  if (!appliquer) {
    console.log('Simulation : relancez avec --appliquer pour remplacer l\'index.');
    return mongoose.disconnect();
  }

  const dossier = path.join(__dirname, '..', 'sauvegardes', `avant-email-facultatif-${production ? 'prod' : 'local'}-${new Date().toISOString().replace(/[:.]/g, '-')}`);
  fs.mkdirSync(dossier, { recursive: true });
  fs.writeFileSync(path.join(dossier, 'index-users.json'), JSON.stringify(index, null, 2));
  console.log(`Sauvegarde des index : ${dossier}`);

  if (actuel) await users.dropIndex('email_1');
  await users.createIndex({ email: 1 }, { unique: true, sparse: true, name: 'email_1' });
  const apres = (await users.indexes()).find((i) => i.name === 'email_1');
  console.log(`Fait : index email_1 = ${JSON.stringify({ unique: !!apres.unique, sparse: !!apres.sparse })}`);
  await mongoose.disconnect();
})().catch(async (err) => {
  console.error('[stop]', err.message);
  await mongoose.disconnect().catch(() => {});
  process.exit(1);
});
