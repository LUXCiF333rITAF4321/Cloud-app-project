// ============================================
// ROUTES PAIEMENTS
// Gere la creation, la liste et la suppression des paiements
// Importe dans payment-service/server.js : app.use('/', paymentRoutes)
// ============================================

// Importer Express pour creer un routeur
const express = require('express');

// Creer un routeur Express
const router = express.Router();

// Importer fs pour lire/ecrire les fichiers JSON
const fs = require('fs');

// Importer path pour construire le chemin vers le fichier JSON
const path = require('path');

// Chemin vers la base de donnees JSON des paiements
const PAYMENTS_FILE = path.join(__dirname, '../data/payments.json');

// ---- FONCTIONS UTILITAIRES ----

// Lire tous les paiements depuis payments.json
// Cree le fichier avec un tableau vide s il n existe pas
function readPayments() {
  if (!fs.existsSync(PAYMENTS_FILE)) {
    fs.writeFileSync(PAYMENTS_FILE, JSON.stringify([], null, 2));
  }
  const data = fs.readFileSync(PAYMENTS_FILE, 'utf-8');
  return data ? JSON.parse(data) : [];
}

// Sauvegarder les paiements dans payments.json
function writePayments(payments) {
  fs.writeFileSync(PAYMENTS_FILE, JSON.stringify(payments, null, 2));
}

// Generer un ID unique avec un prefixe
// Exemple : createId('p') → 'p_1714123456789'
function createId(prefix) {
  return `${prefix}_${Date.now()}`;
}

// Generer un ID de transaction unique
// Exemple : 'TXN-1714123456789-4521'
function createTransactionId() {
  return `TXN-${Date.now()}-${Math.floor(Math.random() * 10000)}`;
}

// ============================================
// POST /payments - CREER UN PAIEMENT
// ============================================
// Corps attendu : {
//   "reservationId": "r_1001",
//   "userId": "u_1001",
//   "amount": 100,
//   "method": "credit_card"
// }
//
// Reponses :
//   201 Created      → { "message": "Payment simulated successfully", "payment": {...} }
//   400 Bad Request  → { "message": "reservationId, userId, amount, and method are required" }
//   500 Server Error → { "message": "Could not create payment" }
// ============================================
router.post('/payments', (req, res) => {
  try {
    const { reservationId, userId, amount, currency, method } = req.body;

    // Validation : les champs obligatoires
    if (!reservationId || !userId || !amount || !method) {
      return res.status(400).json({
        message: 'reservationId, userId, amount, and method are required'
      });
    }

    const payments = readPayments();

    // Creer le nouveau paiement
    // Le paiement est simule : le statut est toujours 'success'
    const newPayment = {
      id:            createId('p'),          // ID unique : p_1714123456789
      reservationId,
      userId,
      amount:        Number(amount),
      currency:      currency || 'USD',      // USD par defaut
      method,
      status:        'success',              // Paiement simule, toujours reussi
      transactionId: createTransactionId(),  // TXN-1714123456789-4521
      createdAt:     new Date().toISOString()
    };

    payments.push(newPayment);
    writePayments(payments);

    return res.status(201).json({
      message: 'Payment simulated successfully',
      payment: newPayment
    });
  } catch (error) {
    return res.status(500).json({ message: 'Could not create payment', error: error.message });
  }
});

// ============================================
// GET /payments - LISTER LES PAIEMENTS
// ============================================
// Reponses :
//   200 OK           → [ { payment }, ... ]
//   500 Server Error → { "message": "Could not list payments" }
// ============================================
router.get('/payments', (req, res) => {
  try {
    const payments = readPayments();
    return res.json(payments);
  } catch (error) {
    return res.status(500).json({ message: 'Could not list payments', error: error.message });
  }
});

// ============================================
// DELETE /payments/:id - SUPPRIMER UN PAIEMENT
// ============================================
// Reponses :
//   200 OK        → { "message": "Payment deleted successfully" }
//   404 Not Found → { "message": "Payment not found" }
//   500 Server Error → { "message": "Could not delete payment" }
// ============================================
router.delete('/payments/:id', (req, res) => {
  try {
    const payments         = readPayments();
    const filteredPayments = payments.filter((payment) => payment.id !== req.params.id);

    // Si la longueur n a pas change, le paiement n existe pas
    if (payments.length === filteredPayments.length) {
      return res.status(404).json({ message: 'Payment not found' });
    }

    writePayments(filteredPayments);

    return res.json({ message: 'Payment deleted successfully' });
  } catch (error) {
    return res.status(500).json({ message: 'Could not delete payment', error: error.message });
  }
});

// Exporter le routeur → utilise dans payment-service/server.js
module.exports = router;