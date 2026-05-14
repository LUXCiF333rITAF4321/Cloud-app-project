// =======================================================================
// MICROSERVICE PAYMENT - PORT 3004
// =======================================================================
// Responsabilite : gestion des paiements des reservations.
// Toutes les routes sont protegees par JWT.
// Routes :
//   GET    http://localhost:3004/paiements             (mes paiements)
//   POST   http://localhost:3004/paiements             (payer une reservation)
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
const PAIEMENTS_FILE = path.join(__dirname, '../../data/paiements.json');

// ---- URLs DES AUTRES MICROSERVICES ----
// Payment Service communique avec Reservation Service et Availability Service
// pour verifier la reservation et calculer le montant
const RESERVATION_URL  = 'http://localhost:3003';
const AVAILABILITY_URL = 'http://localhost:3002';

// ---- FONCTIONS UTILITAIRES ----

async function getPaiements() {
  const data = await fs.readFile(PAIEMENTS_FILE, 'utf8');
  return JSON.parse(data);
}

async function savePaiements(paiements) {
  await fs.writeFile(PAIEMENTS_FILE, JSON.stringify(paiements, null, 2));
}

// Calculer le nombre de nuits entre deux dates
function calculerNuits(dateArrivee, dateDepart) {
  const arrivee = new Date(dateArrivee);
  const depart  = new Date(dateDepart);
  const diff    = depart - arrivee;
  // Convertir millisecondes → jours
  return Math.ceil(diff / (1000 * 60 * 60 * 24));
}

// =======================================================================
// MIDDLEWARE verifyToken — VERIFICATION DU TOKEN JWT
// =======================================================================
function verifyToken(req, res, next) {
  const token = req.headers.authorization?.split(' ')[1];

  if (!token) {
    return res.status(401).json({ error: 'Token manquant' });
  }

  try {
    const decoded = jwt.verify(token, process.env.SECRET_KEY);
    req.userId = decoded.userId;
    next();
  } catch (error) {
    return res.status(403).json({ error: 'Token invalide' });
  }
}

// =======================================================================
// ROUTE 1 : GET /paiements — LIRE ses paiements
// =======================================================================
// Chaque utilisateur ne voit QUE ses propres paiements.
//
// Headers requis : Authorization: Bearer <token>
//
// Reponse :
//   200 OK → { "paiements": [ { id, reservationId, userId, montant, statut, date }, ... ] }
// =======================================================================
app.get('/paiements', verifyToken, async (req, res) => {
  try {
    const paiements = await getPaiements();

    // Filtrer les paiements de CET utilisateur uniquement
    const userPaiements = paiements.filter(p => p.userId === req.userId);

    res.json({ paiements: userPaiements });

  } catch (error) {
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

// =======================================================================
// ROUTE 2 : POST /paiements — PAYER une reservation
// =======================================================================
// Corps attendu : { "reservationId": 2 }
//
// Ce service appelle Reservation Service pour :
//   1. Verifier que la reservation existe et appartient a l utilisateur
//
// Ce service appelle Availability Service pour :
//   2. Recuperer le prix de la chambre et calculer le montant total
//
// Le montant = prix par nuit × nombre de nuits
//
// Headers requis : Authorization: Bearer <token>
//
// Reponse :
//   201 Created → { "message": "Paiement effectue", "paiement": { ... } }
//   400         → { "error": "Reservation deja payee" }
//   404         → { "error": "Reservation non trouvee" }
// =======================================================================
app.post('/paiements', verifyToken, async (req, res) => {
  try {
    // parseInt() garantit que reservationId est toujours un nombre
    // Sans ca : req.body peut donner "2" (string) alors que le JSON stocke 2 (number)
    // "2" === 2 → false → .find() ne trouve jamais la bonne reservation
    const reservationId = parseInt(req.body.reservationId);

    if (!reservationId) {
      return res.status(400).json({ error: 'reservationId requis' });
    }

    // ---------------------------------------------------------------
    // VERIFICATION : la reservation existe-t-elle ?
    // Appeler Reservation Service pour recuperer les reservations
    // de l utilisateur connecte
    // ---------------------------------------------------------------
    const reservationsResponse = await fetch(`${RESERVATION_URL}/reservations`, {
      headers: { 'Authorization': req.headers.authorization }
    });

    if (!reservationsResponse.ok) {
      return res.status(500).json({ error: 'Erreur communication Reservation Service' });
    }

    const reservationsData = await reservationsResponse.json();

    // Chercher la reservation specifique dans celles de l utilisateur
    const reservation = reservationsData.reservations.find(
      r => r.id === reservationId
    );

    if (!reservation) {
      return res.status(404).json({ error: 'Reservation non trouvee' });
    }

    // Verifier que cette reservation n est pas deja payee
    const paiements = await getPaiements();
    const dejaPayee = paiements.find(p => p.reservationId === reservationId);

    if (dejaPayee) {
      return res.status(400).json({ error: 'Reservation deja payee' });
    }

    // ---------------------------------------------------------------
    // CALCUL DU MONTANT
    // Appeler Availability Service pour recuperer le prix de la chambre
    // ---------------------------------------------------------------
    const chambreResponse = await fetch(
      `${AVAILABILITY_URL}/chambres/${reservation.chambreId}`,
      { headers: { 'Authorization': req.headers.authorization } }
    );

    if (!chambreResponse.ok) {
      return res.status(500).json({ error: 'Erreur communication Availability Service' });
    }

    const chambreData = await chambreResponse.json();
    const chambre = chambreData.chambre;

    // Calculer le montant total : prix × nombre de nuits
    const nuits   = calculerNuits(reservation.dateArrivee, reservation.dateDepart);
    const montant = chambre.prix * nuits;

    // Creer le paiement
    const newId = paiements.length === 0 ? 1 : Math.max(...paiements.map(p => p.id)) + 1;

    const newPaiement = {
      id: newId,
      reservationId,
      userId: req.userId,
      montant,                                              // Prix calcule automatiquement
      statut: 'paye',
      date: new Date().toISOString().split('T')[0]         // Date du jour (YYYY-MM-DD)
    };

    paiements.push(newPaiement);
    await savePaiements(paiements);

    res.status(201).json({ message: 'Paiement effectue', paiement: newPaiement });

  } catch (error) {
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

// ---- DEMARRER LE SERVICE ----
const PORT = 3004;
app.listen(PORT, () => {
  console.log(`\n Payment Service → http://localhost:${PORT}`);
  console.log(`   GET    /paiements     (mes paiements)`);
  console.log(`   POST   /paiements     (payer une reservation)\n`);
});
