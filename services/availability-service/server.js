// =======================================================================
// MICROSERVICE AVAILABILITY - PORT 3002
// =======================================================================
// Responsabilite : gestion des disponibilites des chambres.
// Toutes les routes sont protegees par JWT.
// Routes :
//   GET    http://localhost:3002/chambres              (lister les chambres)
//   GET    http://localhost:3002/chambres/:id          (detail d une chambre)
//   PATCH  http://localhost:3002/chambres/:id/statut   (changer disponibilite)
// =======================================================================
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../../.env') });

const express = require('express');
const jwt     = require('jsonwebtoken');  // Verifier les tokens (pas les creer)
const fs      = require('fs').promises;

const app = express();

// ---- MIDDLEWARES ----

app.use(express.json());

// CORS : autoriser les requetes du navigateur
app.use((req, res, next) => {
  res.header('Access-Control-Allow-Origin', '*');
  res.header('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  res.header('Access-Control-Allow-Methods', 'GET, POST, PATCH, DELETE');
  if (req.method === 'OPTIONS') return res.sendStatus(204);
  next();
});

// ---- VERIFICATION SECRET_KEY ----
if (!process.env.SECRET_KEY) {
  console.error('ERREUR : SECRET_KEY manquante dans .env');
  process.exit(1);
}

// ---- BASE DE DONNEES ----
const CHAMBRES_FILE = path.join(__dirname, '../../data/chambres.json');

// ---- FONCTIONS UTILITAIRES ----

async function getChambres() {
  const data = await fs.readFile(CHAMBRES_FILE, 'utf8');
  return JSON.parse(data);
}

async function saveChambres(chambres) {
  await fs.writeFile(CHAMBRES_FILE, JSON.stringify(chambres, null, 2));
}

// =======================================================================
// MIDDLEWARE verifyToken — VERIFICATION DU TOKEN JWT
// =======================================================================
// S execute AVANT chaque route protegee.
// Si le token est absent ou invalide → bloque la requete.
// Si le token est valide → ajoute req.userId et passe a la route.
//
// FLUX :
//   Requete → verifyToken() → OK  → route → reponse
//                           → KO  → erreur 401/403 (bloque ici)
//
// POURQUOI Availability Service verifie lui-meme ?
//   Independance des services. Chaque service peut fonctionner seul.
//   Les services partagent SECRET_KEY → ils peuvent tous verifier
//   les tokens crees par User Service.
// =======================================================================
function verifyToken(req, res, next) {

  // Lire le header Authorization
  // Client envoie : "Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
  //
  // req.headers.authorization = "Bearer eyJhbGci..."
  // ?.split(' ')               = ["Bearer", "eyJhbGci..."]
  // [1]                        = "eyJhbGci..."  (le token seul)
  const token = req.headers.authorization?.split(' ')[1];

  // Pas de token fourni → refuser l acces
  if (!token) {
    // 401 Unauthorized : le client ne s est pas authentifie
    return res.status(401).json({ error: 'Token manquant' });
  }

  try {
    // Verifier ET decoder le token
    // jwt.verify() fait 2 choses :
    //   1. Verifie la SIGNATURE (le token n a pas ete modifie)
    //   2. Verifie l EXPIRATION (le token n est pas expire)
    const decoded = jwt.verify(token, process.env.SECRET_KEY);
    // decoded = { userId: 1, iat: 1745678900, exp: 1745765300 }

    // Ajouter userId a req pour que les routes puissent l utiliser
    req.userId = decoded.userId;

    // Token valide → passer a la route suivante
    next();

  } catch (error) {
    // 403 Forbidden : identifie mais token invalide ou expire
    return res.status(403).json({ error: 'Token invalide' });
  }
}

// =======================================================================
// ROUTE 1 : GET /chambres — LISTER toutes les chambres
// =======================================================================
// Query optionnelle : ?disponible=true  → filtrer par disponibilite
//
// Headers requis : Authorization: Bearer <token>
//
// Reponse :
//   200 OK → { "chambres": [ { id, numero, type, prix, disponible }, ... ] }
// =======================================================================
app.get('/chambres', verifyToken, async (req, res) => {
  try {
    let chambres = await getChambres();

    // Filtrer par disponibilite si le parametre est fourni
    // GET /chambres?disponible=true → seulement les chambres libres
    if (req.query.disponible !== undefined) {
      const dispo = req.query.disponible === 'true';
      chambres = chambres.filter(c => c.disponible === dispo);
    }

    res.json({ chambres });

  } catch (error) {
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

// =======================================================================
// ROUTE 2 : GET /chambres/:id — DETAIL d une chambre
// =======================================================================
// Headers requis : Authorization: Bearer <token>
// URL exemple    : GET /chambres/3
//
// Reponse :
//   200 OK → { "chambre": { id, numero, type, prix, disponible } }
//   404    → { "error": "Chambre non trouvee" }
// =======================================================================
app.get('/chambres/:id', verifyToken, async (req, res) => {
  try {
    const chambreId = parseInt(req.params.id);
    const chambres  = await getChambres();

    const chambre = chambres.find(c => c.id === chambreId);

    if (!chambre) {
      return res.status(404).json({ error: 'Chambre non trouvee' });
    }

    res.json({ chambre });

  } catch (error) {
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

// =======================================================================
// ROUTE 3 : PATCH /chambres/:id/statut — CHANGER la disponibilite
// =======================================================================
// Utilise par Reservation Service pour bloquer/liberer une chambre.
// Corps attendu : { "disponible": false }
//
// Headers requis : Authorization: Bearer <token>
// URL exemple    : PATCH /chambres/3/statut
//
// Reponse :
//   200 OK → { "message": "Statut mis a jour", "chambre": { ... } }
//   404    → { "error": "Chambre non trouvee" }
// =======================================================================
app.patch('/chambres/:id/statut', verifyToken, async (req, res) => {
  try {
    const chambreId = parseInt(req.params.id);
    const chambres  = await getChambres();

    const chambre = chambres.find(c => c.id === chambreId);

    if (!chambre) {
      return res.status(404).json({ error: 'Chambre non trouvee' });
    }

    // Mettre a jour la disponibilite avec la valeur recue
    chambre.disponible = req.body.disponible;

    await saveChambres(chambres);
    res.json({ message: 'Statut mis a jour', chambre });

  } catch (error) {
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

// ---- DEMARRER LE SERVICE ----
const PORT = 3002;
app.listen(PORT, () => {
  console.log(`\n Availability Service → http://localhost:${PORT}`);
  console.log(`   GET    /chambres              (lister les chambres)`);
  console.log(`   GET    /chambres/:id          (detail d une chambre)`);
  console.log(`   PATCH  /chambres/:id/statut   (changer disponibilite)\n`);
});
