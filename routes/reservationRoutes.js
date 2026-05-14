// ============================================
// ROUTES RESERVATIONS
// Gere la creation, la liste et la suppression des reservations
// Importe dans reservation-service/server.js : app.use('/', reservationRoutes)
// ============================================

// Importer Express pour creer un routeur
const express = require('express');

// Creer un routeur Express
const router = express.Router();

// Importer fs pour lire/ecrire les fichiers JSON
const fs = require('fs');

// Importer path pour construire le chemin vers le fichier JSON
const path = require('path');

// Importer axios pour communiquer avec les autres microservices
// reservation-service appelle user-service et availability-service
const axios = require('axios');

// Chemin vers la base de donnees JSON des reservations
const RESERVATIONS_FILE = path.join(__dirname, '../data/reservations.json');

// URLs des autres microservices (depuis .env ou valeurs par defaut)
const USER_SERVICE_URL         = process.env.USER_SERVICE_URL         || 'http://localhost:3001';
const AVAILABILITY_SERVICE_URL = process.env.AVAILABILITY_SERVICE_URL || 'http://localhost:3002';

// ---- FONCTIONS UTILITAIRES ----

// Lire toutes les reservations depuis reservations.json
// Cree le fichier avec un tableau vide s il n existe pas
function readReservations() {
  if (!fs.existsSync(RESERVATIONS_FILE)) {
    fs.writeFileSync(RESERVATIONS_FILE, JSON.stringify([], null, 2));
  }
  const data = fs.readFileSync(RESERVATIONS_FILE, 'utf-8');
  return data ? JSON.parse(data) : [];
}

// Sauvegarder les reservations dans reservations.json
function writeReservations(reservations) {
  fs.writeFileSync(RESERVATIONS_FILE, JSON.stringify(reservations, null, 2));
}

// Generer un ID unique avec un prefixe
// Exemple : createId('r') → 'r_1714123456789'
function createId(prefix) {
  return `${prefix}_${Date.now()}`;
}

// ---- FONCTIONS DE COMMUNICATION INTER-SERVICES ----

// Verifier le token JWT en appelant user-service GET /verify
// Renvoie l utilisateur si le token est valide
async function verifyUserWithUserService(authHeader) {
  const response = await axios.get(`${USER_SERVICE_URL}/verify`, {
    headers: { Authorization: authHeader }
  });
  return response.data.user;
}

// Recuperer un creneau par son ID depuis availability-service
async function getAvailabilityItem(availabilityId) {
  const response = await axios.get(`${AVAILABILITY_SERVICE_URL}/availability/${availabilityId}`);
  return response.data;
}

// Mettre a jour un creneau dans availability-service (ex: isAvailable: false)
async function updateAvailabilityItem(availabilityId, updateData) {
  const response = await axios.patch(`${AVAILABILITY_SERVICE_URL}/availability/${availabilityId}`, updateData);
  return response.data.item;
}

// ============================================
// POST /reservations - CREER UNE RESERVATION
// ============================================
// Header attendu  : Authorization: Bearer TOKEN
// Corps attendu   : { "availabilityId": "a_1001" }
//
// Reponses :
//   201 Created      → { "message": "Reservation created successfully", "reservation": {...} }
//   400 Bad Request  → { "message": "availabilityId is required" }
//   401 Unauthorized → { "message": "Authorization header is required" }
//   409 Conflict     → { "message": "This item is not available" }
//   500 Server Error → { "message": "Could not create reservation" }
// ============================================
router.post('/reservations', async (req, res) => {
  try {
    const { availabilityId } = req.body;
    const authHeader = req.headers.authorization;

    // Validation : availabilityId et token sont obligatoires
    if (!availabilityId) {
      return res.status(400).json({ message: 'availabilityId is required' });
    }
    if (!authHeader) {
      return res.status(401).json({ message: 'Authorization header is required' });
    }

    // Verifier le token en appelant user-service
    const user = await verifyUserWithUserService(authHeader);

    // Recuperer le creneau depuis availability-service
    const availabilityItem = await getAvailabilityItem(availabilityId);

    // Verifier que le creneau est disponible
    if (!availabilityItem.isAvailable) {
      return res.status(409).json({ message: 'This item is not available' });
    }

    const reservations = readReservations();
    const itemName = availabilityItem.name || availabilityItem.itemName;

    // Creer la nouvelle reservation
    const newReservation = {
      id:             createId('r'),               // ID unique : r_1714123456789
      userId:         user.id,
      userName:       user.name,
      availabilityId: availabilityItem.id,
      itemName,
      name:           itemName,
      date:           availabilityItem.date,
      time:           availabilityItem.time,
      price:          Number(availabilityItem.price) || 0,
      status:         'confirmed',
      createdAt:      new Date().toISOString()
    };

    reservations.push(newReservation);
    writeReservations(reservations);

    // Marquer le creneau comme indisponible dans availability-service
    await updateAvailabilityItem(availabilityId, { isAvailable: false });

    return res.status(201).json({
      message: 'Reservation created successfully',
      reservation: newReservation
    });
  } catch (error) {
    const statusCode = error.response?.status || 500;
    const message    = error.response?.data?.message || 'Could not create reservation';
    return res.status(statusCode).json({ message, error: error.message });
  }
});

// ============================================
// GET /reservations - LISTER LES RESERVATIONS
// ============================================
// Reponses :
//   200 OK           → [ { reservation }, ... ]
//   500 Server Error → { "message": "Could not list reservations" }
// ============================================
router.get('/reservations', (req, res) => {
  try {
    const reservations = readReservations();
    return res.json(reservations);
  } catch (error) {
    return res.status(500).json({ message: 'Could not list reservations', error: error.message });
  }
});

// ============================================
// DELETE /reservations/:id - SUPPRIMER UNE RESERVATION
// ============================================
// Reponses :
//   200 OK        → { "message": "Reservation deleted" }
//   404 Not Found → { "message": "Reservation not found" }
//   500 Server Error → { "message": "Could not delete reservation" }
// ============================================
router.delete('/reservations/:id', async (req, res) => {
  try {
    const reservations = readReservations();

    // Chercher la reservation par ID
    const reservation = reservations.find((entry) => entry.id === req.params.id);
    if (!reservation) {
      return res.status(404).json({ message: 'Reservation not found' });
    }

    // Supprimer la reservation du tableau
    const filteredReservations = reservations.filter((entry) => entry.id !== req.params.id);
    writeReservations(filteredReservations);

    // Remettre le creneau disponible dans availability-service
    await updateAvailabilityItem(reservation.availabilityId, { isAvailable: true });

    return res.json({ message: 'Reservation deleted' });
  } catch (error) {
    const statusCode = error.response?.status || 500;
    const message    = error.response?.data?.message || 'Could not delete reservation';
    return res.status(statusCode).json({ message, error: error.message });
  }
});

// Exporter le routeur → utilise dans reservation-service/server.js
module.exports = router;