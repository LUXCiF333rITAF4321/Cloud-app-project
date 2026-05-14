// ============================================
// ROUTES DES PAIEMENTS
// Gere les paiements des reservations
// Importe dans api.js : app.use('/paiements', paiementRoutes)
// ============================================

const express = require('express');
const jwt     = require('jsonwebtoken');
const fs      = require('fs').promises;
const path    = require('path');

require('dotenv').config({ path: path.join(__dirname, '../.env') });

const router = express.Router();

const PAIEMENTS_FILE = path.join(__dirname, '../data/paiements.json');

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
  return Math.ceil(diff / (1000 * 60 * 60 * 24));
}

// ---- MIDDLEWARE verifyToken ----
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

// ============================================
// GET /paiements - LIRE ses paiements
// ============================================
// Reponses :
//   200 OK → { "paiements": [ { id, reservationId, userId, montant, statut, date }, ... ] }
// ============================================
router.get('/', verifyToken, async (req, res) => {
  try {
    const paiements = await getPaiements();

    // Filtrer les paiements de CET utilisateur uniquement
    const userPaiements = paiements.filter(p => p.userId === req.userId);

    res.json({ paiements: userPaiements });

  } catch (error) {
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

// ============================================
// POST /paiements - PAYER une reservation
// ============================================
// Corps attendu : { "reservationId": 2 }
//
// Reponses :
//   201 Created → { "message": "Paiement effectue", "paiement": { ... } }
//   400         → { "error": "Reservation deja payee" }
//   404         → { "error": "Reservation non trouvee" }
// ============================================
router.post('/', verifyToken, async (req, res) => {
  try {
    // parseInt() garantit que reservationId est toujours un nombre
    // Sans ca : req.body peut donner "2" (string) alors que le JSON stocke 2 (number)
    // "2" === 2 → false → .find() ne trouve jamais la bonne reservation
    const reservationId = parseInt(req.body.reservationId);

    if (!reservationId) {
      return res.status(400).json({ error: 'reservationId requis' });
    }

    // Verifier la reservation via Reservation Service
    const reservationsResponse = await fetch(`${RESERVATION_URL}/reservations`, {
      headers: { 'Authorization': req.headers.authorization }
    });

    if (!reservationsResponse.ok) {
      return res.status(500).json({ error: 'Erreur communication Reservation Service' });
    }

    const reservationsData = await reservationsResponse.json();
    const reservation = reservationsData.reservations.find(r => r.id === reservationId);

    if (!reservation) {
      return res.status(404).json({ error: 'Reservation non trouvee' });
    }

    // Verifier que cette reservation n est pas deja payee
    const paiements = await getPaiements();
    const dejaPayee = paiements.find(p => p.reservationId === reservationId);

    if (dejaPayee) {
      return res.status(400).json({ error: 'Reservation deja payee' });
    }

    // Recuperer le prix de la chambre via Availability Service
    const chambreResponse = await fetch(
      `${AVAILABILITY_URL}/chambres/${reservation.chambreId}`,
      { headers: { 'Authorization': req.headers.authorization } }
    );

    if (!chambreResponse.ok) {
      return res.status(500).json({ error: 'Erreur communication Availability Service' });
    }

    const chambreData = await chambreResponse.json();

    // Montant = prix par nuit x nombre de nuits
    const nuits   = calculerNuits(reservation.dateArrivee, reservation.dateDepart);
    const montant = chambreData.chambre.prix * nuits;

    const newId = paiements.length === 0 ? 1 : Math.max(...paiements.map(p => p.id)) + 1;

    const newPaiement = {
      id: newId,
      reservationId,
      userId: req.userId,
      montant,
      statut: 'paye',
      date: new Date().toISOString().split('T')[0]
    };

    paiements.push(newPaiement);
    await savePaiements(paiements);

    res.status(201).json({ message: 'Paiement effectue', paiement: newPaiement });

  } catch (error) {
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

// Exporter le routeur → utilise dans api.js par app.use('/paiements', paiementRoutes)
module.exports = router;
