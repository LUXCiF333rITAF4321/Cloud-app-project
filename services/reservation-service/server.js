// =======================================================================
// MICROSERVICE RESERVATION - PORT 3003
// =======================================================================
// Responsabilite : gestion des reservations.
// Toutes les routes sont protegees par JWT.
// Routes :
//   GET    http://localhost:3003/reservations          (mes reservations)
//   POST   http://localhost:3003/reservations          (creer une reservation)
//   DELETE http://localhost:3003/reservations/:id      (annuler une reservation)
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
const RESERVATIONS_FILE = path.join(__dirname, '../../data/reservations.json');

// ---- URLs DES AUTRES MICROSERVICES ----
// Reservation Service communique avec Availability Service
// pour verifier et bloquer les chambres
const AVAILABILITY_URL = 'http://localhost:3002';

// ---- FONCTIONS UTILITAIRES ----

async function getReservations() {
  const data = await fs.readFile(RESERVATIONS_FILE, 'utf8');
  return JSON.parse(data);
}

async function saveReservations(reservations) {
  await fs.writeFile(RESERVATIONS_FILE, JSON.stringify(reservations, null, 2));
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
// ROUTE 1 : GET /reservations — LIRE ses reservations
// =======================================================================
// Chaque utilisateur ne voit QUE ses propres reservations
// (grace au userId dans le token JWT).
//
// Headers requis : Authorization: Bearer <token>
//
// Reponse :
//   200 OK → { "reservations": [ { id, userId, chambreId, dateArrivee, dateDepart, statut }, ... ] }
// =======================================================================
app.get('/reservations', verifyToken, async (req, res) => {
  try {
    const reservations = await getReservations();

    // Filtrer les reservations de CET utilisateur uniquement
    // req.userId a ete defini par verifyToken
    const userReservations = reservations.filter(r => r.userId === req.userId);

    res.json({ reservations: userReservations });

  } catch (error) {
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

// =======================================================================
// ROUTE 2 : POST /reservations — CREER une reservation
// =======================================================================
// Corps attendu : { "chambreId": 2, "dateArrivee": "2025-07-01", "dateDepart": "2025-07-05" }
//
// Ce service appelle Availability Service pour :
//   1. Verifier que la chambre existe et est disponible
//   2. Bloquer la chambre (disponible → false)
//
// Headers requis : Authorization: Bearer <token>
//
// Reponse :
//   201 Created → { "message": "Reservation creee", "reservation": { ... } }
//   400         → { "error": "Chambre non disponible" }
//   404         → { "error": "Chambre non trouvee" }
// =======================================================================
app.post('/reservations', verifyToken, async (req, res) => {
  try {
    const { chambreId, dateArrivee, dateDepart } = req.body;

    // Validation : tous les champs sont obligatoires
    if (!chambreId || !dateArrivee || !dateDepart) {
      return res.status(400).json({ error: 'chambreId, dateArrivee et dateDepart requis' });
    }

    // ---------------------------------------------------------------
    // COMMUNICATION INTER-SERVICES
    // Appeler Availability Service pour verifier la chambre
    // On reutilise le token JWT du client pour s authentifier
    // ---------------------------------------------------------------
    const chambreResponse = await fetch(`${AVAILABILITY_URL}/chambres/${chambreId}`, {
      headers: { 'Authorization': req.headers.authorization }
    });

    if (!chambreResponse.ok) {
      return res.status(404).json({ error: 'Chambre non trouvee' });
    }

    const chambreData = await chambreResponse.json();
    const chambre = chambreData.chambre;

    // Verifier que la chambre est disponible
    if (!chambre.disponible) {
      return res.status(400).json({ error: 'Chambre non disponible' });
    }

    // ---------------------------------------------------------------
    // BLOQUER LA CHAMBRE dans Availability Service
    // PATCH /chambres/:id/statut → { disponible: false }
    // ---------------------------------------------------------------
    await fetch(`${AVAILABILITY_URL}/chambres/${chambreId}/statut`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': req.headers.authorization
      },
      body: JSON.stringify({ disponible: false })
    });

    // Creer la reservation
    const reservations = await getReservations();

    const newId = reservations.length === 0 ? 1 : Math.max(...reservations.map(r => r.id)) + 1;

    const newReservation = {
      id: newId,
      userId: req.userId,       // Lie la reservation a l utilisateur connecte
      chambreId,
      dateArrivee,
      dateDepart,
      statut: 'confirmee'       // Statut initial
    };

    reservations.push(newReservation);
    await saveReservations(reservations);

    res.status(201).json({ message: 'Reservation creee', reservation: newReservation });

  } catch (error) {
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

// =======================================================================
// ROUTE 3 : DELETE /reservations/:id — ANNULER une reservation
// =======================================================================
// Securite : l utilisateur ne peut annuler QUE ses propres reservations.
// Libere aussi la chambre dans Availability Service.
//
// Headers requis : Authorization: Bearer <token>
// URL exemple    : DELETE /reservations/2
//
// Reponse :
//   200 OK → { "message": "Reservation annulee" }
//   404    → { "error": "Reservation non trouvee" }
// =======================================================================
app.delete('/reservations/:id', verifyToken, async (req, res) => {
  try {
    const reservationId = parseInt(req.params.id);
    const reservations  = await getReservations();

    // Chercher la reservation avec DOUBLE condition :
    //   1. r.id === reservationId  → l ID correspond
    //   2. r.userId === req.userId → elle appartient a cet utilisateur
    // Si Alice essaie d annuler la reservation de Bob → non trouve → 404
    const index = reservations.findIndex(
      r => r.id === reservationId && r.userId === req.userId
    );

    if (index === -1) {
      return res.status(404).json({ error: 'Reservation non trouvee' });
    }

    const reservation = reservations[index];

    // ---------------------------------------------------------------
    // LIBERER LA CHAMBRE dans Availability Service
    // PATCH /chambres/:id/statut → { disponible: true }
    // ---------------------------------------------------------------
    await fetch(`${AVAILABILITY_URL}/chambres/${reservation.chambreId}/statut`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': req.headers.authorization
      },
      body: JSON.stringify({ disponible: true })
    });

    // splice(position, nombreASupprimer) : supprime l element du tableau
    reservations.splice(index, 1);

    await saveReservations(reservations);
    res.json({ message: 'Reservation annulee' });

  } catch (error) {
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

// ---- DEMARRER LE SERVICE ----
const PORT = 3003;
app.listen(PORT, () => {
  console.log(`\n Reservation Service → http://localhost:${PORT}`);
  console.log(`   GET    /reservations       (mes reservations)`);
  console.log(`   POST   /reservations       (creer une reservation)`);
  console.log(`   DELETE /reservations/:id   (annuler une reservation)\n`);
});
