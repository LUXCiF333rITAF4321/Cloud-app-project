// ============================================
// ROUTES DES CHAMBRES (DISPONIBILITES)
// Gere la consultation et le statut des chambres
// Importe dans api.js : app.use('/chambres', chambreRoutes)
// ============================================

const express = require('express');
const jwt     = require('jsonwebtoken');
const fs      = require('fs').promises;
const path    = require('path');

require('dotenv').config({ path: path.join(__dirname, '../.env') });

const router = express.Router();

const CHAMBRES_FILE = path.join(__dirname, '../data/chambres.json');

// ---- FONCTIONS UTILITAIRES ----

async function getChambres() {
  const data = await fs.readFile(CHAMBRES_FILE, 'utf8');
  return JSON.parse(data);
}

async function saveChambres(chambres) {
  await fs.writeFile(CHAMBRES_FILE, JSON.stringify(chambres, null, 2));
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
// GET /chambres - LISTER les chambres
// ============================================
// Query optionnelle : ?disponible=true
//
// Reponses :
//   200 OK → { "chambres": [ { id, numero, type, prix, disponible }, ... ] }
// ============================================
router.get('/', verifyToken, async (req, res) => {
  try {
    let chambres = await getChambres();

    if (req.query.disponible !== undefined) {
      const dispo = req.query.disponible === 'true';
      chambres = chambres.filter(c => c.disponible === dispo);
    }

    res.json({ chambres });

  } catch (error) {
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

// ============================================
// GET /chambres/:id - DETAIL d une chambre
// ============================================
// Reponses :
//   200 OK → { "chambre": { id, numero, type, prix, disponible } }
//   404    → { "error": "Chambre non trouvee" }
// ============================================
router.get('/:id', verifyToken, async (req, res) => {
  try {
    const chambreId = parseInt(req.params.id);
    const chambres  = await getChambres();

    const chambre = chambres.find(c => c.id === chambreId);

    if (!chambre) {
      return res.status(404).json({ error: 'Chambre non trouvee' });
    }

    res.json({ chambre });

  } catch (error) {
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

// ============================================
// PATCH /chambres/:id/statut - CHANGER disponibilite
// ============================================
// Corps attendu : { "disponible": false }
//
// Reponses :
//   200 OK → { "message": "Statut mis a jour", "chambre": { ... } }
//   404    → { "error": "Chambre non trouvee" }
// ============================================
router.patch('/:id/statut', verifyToken, async (req, res) => {
  try {
    const chambreId = parseInt(req.params.id);
    const chambres  = await getChambres();

    const chambre = chambres.find(c => c.id === chambreId);

    if (!chambre) {
      return res.status(404).json({ error: 'Chambre non trouvee' });
    }

    chambre.disponible = req.body.disponible;

    await saveChambres(chambres);
    res.json({ message: 'Statut mis a jour', chambre });

  } catch (error) {
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

// Exporter le routeur → utilise dans api.js par app.use('/chambres', chambreRoutes)
module.exports = router;
