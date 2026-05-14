// ============================================
// PAYMENT SERVICE
// Gere la simulation des paiements
// Les routes sont definies dans routes/paymentRoutes.js
// Routes :
//   GET    http://localhost:3004/payments
//   POST   http://localhost:3004/payments
//   DELETE http://localhost:3004/payments/:id
// ============================================

// Charger les variables d environnement depuis .env
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../../.env') });

// Importer les modules necessaires
const express = require('express');
const cors    = require('cors');

// Importer les routes paiements
const paymentRoutes = require('../../routes/paymentRoutes');

// Creer l application Express
const app = express();

// ---- MIDDLEWARES ----
app.use(cors());
app.use(express.json());

// ---- VARIABLES D ENVIRONNEMENT ----
const PORT = process.env.PAYMENT_SERVICE_PORT || 3004;

// ---- ROUTE DE VERIFICATION ----
// Verifie que le service est en ligne
app.get('/', (req, res) => {
  res.json({ message: 'Payment Service is running' });
});

// ---- ROUTES ----
// Toutes les routes paiements : /payments, /payments/:id
app.use('/', paymentRoutes);

// ---- ROUTE INTROUVABLE ----
app.use((req, res) => {
  res.status(404).json({ message: 'Route not found in Payment Service' });
});

// ---- GESTION DES ERREURS ----
app.use((err, req, res, next) => {
  res.status(500).json({ message: 'Payment Service error', error: err.message });
});

// ---- LANCER LE SERVEUR ----
app.listen(PORT, () => {
  console.log(`Payment Service running on http://localhost:${PORT}`);
});