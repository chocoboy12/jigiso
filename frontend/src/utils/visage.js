/**
 * Détection de visages, directement dans le navigateur (MediaPipe, modèle
 * BlazeFace). Aucune image n'est envoyée pour l'analyse : seules les pièces
 * que la personne choisit d'envoyer partent vers JIGISO, comme avant.
 *
 * Le moteur (≈ 3 Mo compressé) n'est chargé que sur la page de vérification,
 * à la première utilisation, puis gardé en cache par le navigateur.
 *
 * Ces contrôles aident la personne à envoyer des pièces exploitables et
 * écartent les fraudes grossières (photo imprimée devant la caméra). Ils ne
 * remplacent pas la revue humaine : l'admin garde la décision.
 */
import loaderUrl from '@mediapipe/tasks-vision/vision_wasm_internal.js?url';
import wasmUrl from '@mediapipe/tasks-vision/vision_wasm_internal.wasm?url';
import modeleUrl from '../assets/modeles/blaze_face_short_range.tflite?url';

const detecteurs = {};   // un par mode : IMAGE et VIDEO

/** Charge (une seule fois) le détecteur pour des photos ou pour la caméra */
export function chargerDetecteur(mode = 'IMAGE') {
  if (!detecteurs[mode]) {
    detecteurs[mode] = (async () => {
      const { FaceDetector } = await import('@mediapipe/tasks-vision');
      const fichiers = { wasmLoaderPath: loaderUrl, wasmBinaryPath: wasmUrl };
      const options = (delegate) => ({
        baseOptions: { modelAssetPath: modeleUrl, delegate },
        runningMode: mode,
        minDetectionConfidence: 0.6,
      });
      // Carte graphique si possible (rapide), sinon processeur (vieux téléphones)
      try {
        return await FaceDetector.createFromOptions(fichiers, options('GPU'));
      } catch {
        return FaceDetector.createFromOptions(fichiers, options('CPU'));
      }
    })().catch((e) => { delete detecteurs[mode]; throw e; });
  }
  return detecteurs[mode];
}

/**
 * Visages d'une détection MediaPipe, en coordonnées relatives (0–1), du plus
 * grand au plus petit. `points` : œil droit, œil gauche, nez, bouche,
 * oreille droite, oreille gauche.
 */
export function lireVisages(resultat, largeur, hauteur) {
  return (resultat?.detections || [])
    .map((d) => {
      const b = d.boundingBox;
      return {
        score: d.categories?.[0]?.score ?? 0,
        x: b.originX / largeur, y: b.originY / hauteur,
        l: b.width / largeur, h: b.height / hauteur,
        points: d.keypoints || [],
      };
    })
    .sort((a, b) => b.l * b.h - a.l * a.h);
}

/**
 * Rotation de la tête, gauche-droite : décalage du nez par rapport au milieu
 * des yeux, rapporté à l'écart entre les yeux. ≈ 0 de face, ±0,3 tête tournée.
 *
 * Une photo plate (imprimée ou sur un écran) qu'on fait pivoter devant la
 * caméra se comprime d'un bloc : nez et yeux bougent ensemble et ce rapport
 * ne change presque pas. Seul un vrai visage, en relief, le fait varier.
 */
export function rotationTete(visage) {
  const [oeilD, oeilG, nez] = visage?.points || [];
  if (!oeilD || !oeilG || !nez) return null;
  const ecart = Math.abs(oeilG.x - oeilD.x);
  if (ecart < 1e-3) return null;
  return (nez.x - (oeilD.x + oeilG.x) / 2) / ecart;
}

/**
 * Visages trouvés sur une photo (fichier choisi par la personne).
 * Renvoie null si l'image ne peut pas être lue ou si le moteur ne charge pas.
 */
export async function detecterSurPhoto(file) {
  let image;
  try {
    image = await createImageBitmap(file);
    const detecteur = await chargerDetecteur('IMAGE');
    return lireVisages(detecteur.detect(image), image.width, image.height);
  } catch {
    return null;
  } finally {
    image?.close?.();
  }
}
