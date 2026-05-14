// ============================================
// USER SERVICE
// Gere l inscription, la connexion et la verification des utilisateurs
// Les routes sont definies dans routes/userRoutes.js
// ============================================

// Charger les variables d environnement depuis .env
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../../.env') });

// Importer les modules necessaires
const express = require('express');
const cors    = require('cors');

// Importer les routes utilisateurs
const { router: userRoutes } = require('../../routes/userRoutes');

// Creer l application Express
const app = express();

// ---- MIDDLEWARES ----
app.use(cors());
app.use(express.json());

// ---- VARIABLES D ENVIRONNEMENT ----
const PORT = process.env.USER_SERVICE_PORT || 3001;

// ---- ROUTE DE VERIFICATION ----
// Verifie que le service est en ligne
app.get('/', (req, res) => {
  res.json({ message: 'User Service is running' });
});

// ---- ROUTES ----
// Toutes les routes utilisateurs : /register, /login, /verify
app.use('/', userRoutes);

// ---- ROUTE INTROUVABLE ----
app.use((req, res) => {
  res.status(404).json({ message: 'Route not found in User Service' });
});

// ---- GESTION DES ERREURS ----
app.use((err, req, res, next) => {
  res.status(500).json({ message: 'User Service error', error: err.message });
});

// ---- LANCER LE SERVEUR ----
app.listen(PORT, () => {
  console.log(`User Service running on http://localhost:${PORT}`);
});