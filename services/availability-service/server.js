// ============================================
// AVAILABILITY SERVICE
// Gere les creneaux disponibles a la reservation
// Les routes sont definies dans routes/availabilityRoutes.js
// Routes :
//   GET    http://localhost:3002/availability
//   GET    http://localhost:3002/availability/:id
//   POST   http://localhost:3002/availability
//   PATCH  http://localhost:3002/availability/:id
//   DELETE http://localhost:3002/availability/:id
// ============================================

// Charger les variables d environnement depuis .env
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../../.env') });

// Importer les modules necessaires
const express = require('express');
const cors    = require('cors');

// Importer les routes disponibilites
const availabilityRoutes = require('../../routes/availabilityRoutes');

// Creer l application Express
const app = express();

// ---- MIDDLEWARES ----
app.use(cors());
app.use(express.json());

// ---- VARIABLES D ENVIRONNEMENT ----
const PORT = process.env.AVAILABILITY_SERVICE_PORT || 3002;

// ---- ROUTE DE VERIFICATION ----
// Verifie que le service est en ligne
app.get('/', (req, res) => {
  res.json({ message: 'Availability Service is running' });
});

// ---- ROUTES ----
// Toutes les routes disponibilites : /availability, /availability/:id
app.use('/', availabilityRoutes);

// ---- ROUTE INTROUVABLE ----
app.use((req, res) => {
  res.status(404).json({ message: 'Route not found in Availability Service' });
});

// ---- GESTION DES ERREURS ----
app.use((err, req, res, next) => {
  res.status(500).json({ message: 'Availability Service error', error: err.message });
});

// ---- LANCER LE SERVEUR ----
app.listen(PORT, () => {
  console.log(`Availability Service running on http://localhost:${PORT}`);
});