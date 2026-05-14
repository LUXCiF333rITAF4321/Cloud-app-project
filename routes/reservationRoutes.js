// ============================================
// ROUTES DES RESERVATIONS
// Gere la creation et l annulation des reservations
// Importe dans api.js : app.use('/reservations', reservationRoutes)
// ============================================

const express = require('express');
const jwt     = require('jsonwebtoken');
const fs      = require('fs').promises;
const path    = require('path');

require('dotenv').config({ path: path.join(__dirname, '../.env') });

const router = express.Router();

const RESERVATIONS_FILE = path.join(__dirname, '../data/reservations.json');

const AVAILABILITY_URL = 'http://localhost:3002';

// ---- FONCTIONS UTILITAIRES ----

async function getReservations() {
  const data = await fs.readFile(RESERVATIONS_FILE, 'utf8');
  return JSON.parse(data);
}

async function saveReservations(reservations) {
  await fs.writeFile(RESERVATIONS_FILE, JSON.stringify(reservations, null, 2));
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
// GET /reservations - LIRE ses reservations
// ============================================
// Reponses :
//   200 OK → { "reservations": [ { id, userId, chambreId, dateArrivee, dateDepart, statut }, ... ] }
// ============================================
router.get('/', verifyToken, async (req, res) => {
  try {
    const reservations = await getReservations();

    // Filtrer les reservations de CET utilisateur uniquement
    const userReservations = reservations.filter(r => r.userId === req.userId);

    res.json({ reservations: userReservations });

  } catch (error) {
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

// ============================================
// POST /reservations - CREER une reservation
// ============================================
// Corps attendu : { "chambreId": 2, "dateArrivee": "2025-07-01", "dateDepart": "2025-07-05" }
//
// Reponses :
//   201 Created → { "message": "Reservation creee", "reservation": { ... } }
//   400         → { "error": "Chambre non disponible" }
//   404         → { "error": "Chambre non trouvee" }
// ============================================
router.post('/', verifyToken, async (req, res) => {
  try {
    const { chambreId, dateArrivee, dateDepart } = req.body;

    if (!chambreId || !dateArrivee || !dateDepart) {
      return res.status(400).json({ error: 'chambreId, dateArrivee et dateDepart requis' });
    }

    // Verifier la chambre via Availability Service
    const chambreResponse = await fetch(`${AVAILABILITY_URL}/chambres/${chambreId}`, {
      headers: { 'Authorization': req.headers.authorization }
    });

    if (!chambreResponse.ok) {
      return res.status(404).json({ error: 'Chambre non trouvee' });
    }

    const chambreData = await chambreResponse.json();

    if (!chambreData.chambre.disponible) {
      return res.status(400).json({ error: 'Chambre non disponible' });
    }

    // Bloquer la chambre dans Availability Service
    await fetch(`${AVAILABILITY_URL}/chambres/${chambreId}/statut`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': req.headers.authorization
      },
      body: JSON.stringify({ disponible: false })
    });

    const reservations = await getReservations();

    const newId = reservations.length === 0 ? 1 : Math.max(...reservations.map(r => r.id)) + 1;

    const newReservation = {
      id: newId,
      userId: req.userId,
      chambreId,
      dateArrivee,
      dateDepart,
      statut: 'confirmee'
    };

    reservations.push(newReservation);
    await saveReservations(reservations);

    res.status(201).json({ message: 'Reservation creee', reservation: newReservation });

  } catch (error) {
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

// ============================================
// DELETE /reservations/:id - ANNULER une reservation
// ============================================
// Securite : l utilisateur ne peut annuler QUE ses propres reservations.
//
// Reponses :
//   200 OK → { "message": "Reservation annulee" }
//   404    → { "error": "Reservation non trouvee" }
// ============================================
router.delete('/:id', verifyToken, async (req, res) => {
  try {
    const reservationId = parseInt(req.params.id);
    const reservations  = await getReservations();

    // Double condition : ID + userId → securite
    const index = reservations.findIndex(
      r => r.id === reservationId && r.userId === req.userId
    );

    if (index === -1) {
      return res.status(404).json({ error: 'Reservation non trouvee' });
    }

    const reservation = reservations[index];

    // Liberer la chambre dans Availability Service
    await fetch(`${AVAILABILITY_URL}/chambres/${reservation.chambreId}/statut`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': req.headers.authorization
      },
      body: JSON.stringify({ disponible: true })
    });

    reservations.splice(index, 1);
    await saveReservations(reservations);

    res.json({ message: 'Reservation annulee' });

  } catch (error) {
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

// Exporter le routeur → utilise dans api.js par app.use('/reservations', reservationRoutes)
module.exports = router;
