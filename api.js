// ============================================
// API GATEWAY
// Point d entree unique, redirige les requetes
// vers les bons microservices
// ============================================

// Charger les variables d environnement depuis .env
require('dotenv').config();

// Importer les modules necessaires
const express = require('express');
const path = require('path');
const cors = require('cors');
const axios = require('axios');

// Creer l application Express
const app = express();

// ---- MIDDLEWARES ----
app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// ---- VARIABLES D ENVIRONNEMENT ----
const PORT = process.env.PORT || 3000;

const USER_SERVICE_URL         = process.env.USER_SERVICE_URL         || 'http://localhost:3001';
const AVAILABILITY_SERVICE_URL = process.env.AVAILABILITY_SERVICE_URL || 'http://localhost:3002';
const RESERVATION_SERVICE_URL  = process.env.RESERVATION_SERVICE_URL  || 'http://localhost:3003';
const PAYMENT_SERVICE_URL      = process.env.PAYMENT_SERVICE_URL      || 'http://localhost:3004';

// ---- FONCTION UTILITAIRE ----

// Transfere la requete vers le bon microservice
// targetBaseUrl : URL du service cible
// stripPrefix   : prefixe a retirer de l URL avant de transferer
function forwardToService(targetBaseUrl, stripPrefix = '') {
  return async (req, res) => {
    try {
      const pathWithoutPrefix = stripPrefix
        ? req.originalUrl.replace(stripPrefix, '')
        : req.originalUrl;

      const targetUrl = `${targetBaseUrl}${pathWithoutPrefix}`;

      const response = await axios({
        method: req.method,
        url: targetUrl,
        data: req.body,
        headers: {
          Authorization: req.headers.authorization || ''
        }
      });

      return res.status(response.status).json(response.data);

    } catch (error) {
      const statusCode = error.response?.status || 500;
      const body = error.response?.data || {
        message: 'Gateway could not reach the target service',
        error: error.message
      };
      return res.status(statusCode).json(body);
    }
  };
}

// ---- HEALTH CHECK ----
app.get('/api/health', (req, res) => {
  res.json({
    message: 'API Gateway is running',
    services: {
      userService:         USER_SERVICE_URL,
      availabilityService: AVAILABILITY_SERVICE_URL,
      reservationService:  RESERVATION_SERVICE_URL,
      paymentService:      PAYMENT_SERVICE_URL
    }
  });
});

// ---- ROUTES ----
// Chaque route est transferee vers le bon microservice

app.use('/api/users',        forwardToService(USER_SERVICE_URL,         '/api/users'));
app.use('/api/availability', forwardToService(AVAILABILITY_SERVICE_URL, '/api'));
app.use('/api/reservations', forwardToService(RESERVATION_SERVICE_URL,  '/api'));
app.use('/api/payments',     forwardToService(PAYMENT_SERVICE_URL,      '/api'));

// ---- ROUTE INTROUVABLE ----
app.use((req, res) => {
  res.status(404).json({ message: 'Route not found in API Gateway' });
});

// ---- LANCER LE SERVEUR ----
app.listen(PORT, () => {
  console.log(`API Gateway running on http://localhost:${PORT}`);
});