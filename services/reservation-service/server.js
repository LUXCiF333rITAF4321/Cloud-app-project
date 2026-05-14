// ============================================
// RESERVATION SERVICE
// Gere la creation et la suppression des reservations
// Les routes sont definies dans routes/reservationRoutes.js
// Routes :
//   GET    http://localhost:3003/reservations
//   POST   http://localhost:3003/reservations
//   DELETE http://localhost:3003/reservations/:id
// ============================================

// Charger les variables d environnement depuis .env
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../../.env') });

// Importer les modules necessaires
const express = require('express');
const cors    = require('cors');

// Importer les routes reservations
const reservationRoutes = require('../../routes/reservationRoutes');

// Creer l application Express
const app = express();

// ---- MIDDLEWARES ----
app.use(cors());
app.use(express.json());

// ---- VARIABLES D ENVIRONNEMENT ----
const PORT = process.env.RESERVATION_SERVICE_PORT || 3003;

// ---- ROUTE DE VERIFICATION ----
// Verifie que le service est en ligne
app.get('/', (req, res) => {
  res.json({ message: 'Reservation Service is running' });
});

// ---- ROUTES ----
// Toutes les routes reservations : /reservations, /reservations/:id
app.use('/', reservationRoutes);

// ---- ROUTE INTROUVABLE ----
app.use((req, res) => {
  res.status(404).json({ message: 'Route not found in Reservation Service' });
});

// ---- GESTION DES ERREURS ----
app.use((err, req, res, next) => {
  res.status(500).json({ message: 'Reservation Service error', error: err.message });
});

// ---- LANCER LE SERVEUR ----
app.listen(PORT, () => {
  console.log(`Reservation Service running on http://localhost:${PORT}`);
});