// ============================================
// ROUTES DISPONIBILITES
// Gere la creation, la liste, la mise a jour et la suppression des creneaux
// Importe dans availability-service/server.js : app.use('/', availabilityRoutes)
// ============================================

// Importer Express pour creer un routeur
const express = require('express');

// Creer un routeur Express
const router = express.Router();

// Importer fs pour lire/ecrire les fichiers JSON
const fs = require('fs');

// Importer path pour construire le chemin vers le fichier JSON
const path = require('path');

// Chemin vers la base de donnees JSON des disponibilites
const AVAILABILITY_FILE = path.join(__dirname, '../data/availability.json');

// ---- FONCTIONS UTILITAIRES ----

// Lire tous les creneaux depuis availability.json
// Cree le fichier avec un tableau vide s il n existe pas
function readAvailability() {
  if (!fs.existsSync(AVAILABILITY_FILE)) {
    fs.writeFileSync(AVAILABILITY_FILE, JSON.stringify([], null, 2));
  }
  const data = fs.readFileSync(AVAILABILITY_FILE, 'utf-8');
  return data ? JSON.parse(data) : [];
}

// Sauvegarder les creneaux dans availability.json
function writeAvailability(items) {
  fs.writeFileSync(AVAILABILITY_FILE, JSON.stringify(items, null, 2));
}

// Generer un ID unique avec un prefixe
// Exemple : createId('a') → 'a_1714123456789'
function createId(prefix) {
  return `${prefix}_${Date.now()}`;
}

// Normaliser un creneau pour garantir une structure coherente
// Accepte name ou itemName, met des valeurs par defaut si manquantes
function normalizeItem(item) {
  const name = item.name || item.itemName;
  return {
    id:          item.id,
    name,
    itemName:    name,                              // Alias pour compatibilite
    description: item.description   || '',
    date:        item.date,
    time:        item.time,
    capacity:    Number(item.capacity) || 1,
    price:       Number(item.price)    || 0,
    isAvailable: item.isAvailable !== false,        // true par defaut
    createdAt:   item.createdAt || new Date().toISOString()
  };
}

// ============================================
// GET /availability - LISTER LES CRENEAUX
// ============================================
// Reponses :
//   200 OK           → [ { creneau }, ... ]
//   500 Server Error → { "message": "Could not list availability" }
// ============================================
router.get('/availability', (req, res) => {
  try {
    const items = readAvailability().map(normalizeItem);
    return res.json(items);
  } catch (error) {
    return res.status(500).json({ message: 'Could not list availability', error: error.message });
  }
});

// ============================================
// GET /availability/:id - RECUPERER UN CRENEAU
// ============================================
// Reponses :
//   200 OK        → { creneau }
//   404 Not Found → { "message": "Availability item not found" }
//   500 Server Error → { "message": "Could not get availability item" }
// ============================================
router.get('/availability/:id', (req, res) => {
  try {
    const items = readAvailability().map(normalizeItem);

    // Chercher le creneau par ID
    const item = items.find((entry) => entry.id === req.params.id);
    if (!item) {
      return res.status(404).json({ message: 'Availability item not found' });
    }

    return res.json(item);
  } catch (error) {
    return res.status(500).json({ message: 'Could not get availability item', error: error.message });
  }
});

// ============================================
// POST /availability - CREER UN CRENEAU
// ============================================
// Corps attendu : {
//   "name": "Conference Room A",
//   "description": "Fits 20 people",
//   "date": "2026-05-20",
//   "time": "14:00",
//   "capacity": 20,
//   "price": 100
// }
//
// Reponses :
//   201 Created      → { "message": "Availability item created", "item": {...} }
//   400 Bad Request  → { "message": "name, date, and time are required" }
//   500 Server Error → { "message": "Could not create availability item" }
// ============================================
router.post('/availability', (req, res) => {
  try {
    const { name, itemName, description, date, time, capacity, price } = req.body;

    // Accepte name ou itemName
    const finalName = name || itemName;

    // Validation : nom, date et heure sont obligatoires
    if (!finalName || !date || !time) {
      return res.status(400).json({ message: 'name, date, and time are required' });
    }

    const items = readAvailability().map(normalizeItem);

    // Creer le nouveau creneau en utilisant normalizeItem pour garantir la structure
    const newItem = normalizeItem({
      id:          createId('a'),   // ID unique : a_1714123456789
      name:        finalName,
      description,
      date,
      time,
      capacity,
      price,
      isAvailable: true,            // Disponible par defaut
      createdAt:   new Date().toISOString()
    });

    items.push(newItem);
    writeAvailability(items);

    return res.status(201).json({
      message: 'Availability item created',
      item:    newItem
    });
  } catch (error) {
    return res.status(500).json({ message: 'Could not create availability item', error: error.message });
  }
});

// ============================================
// PATCH /availability/:id - METTRE A JOUR UN CRENEAU
// ============================================
// Utilise par reservation-service pour marquer un creneau
// comme indisponible (isAvailable: false) apres une reservation
// ou disponible (isAvailable: true) apres une annulation
//
// Corps attendu : { "isAvailable": false }
//
// Reponses :
//   200 OK        → { "message": "Availability item updated", "item": {...} }
//   404 Not Found → { "message": "Availability item not found" }
//   500 Server Error → { "message": "Could not update availability item" }
// ============================================
router.patch('/availability/:id', (req, res) => {
  try {
    const items     = readAvailability().map(normalizeItem);
    const itemIndex = items.findIndex((entry) => entry.id === req.params.id);

    if (itemIndex === -1) {
      return res.status(404).json({ message: 'Availability item not found' });
    }

    // Fusionner les donnees existantes avec les nouvelles donnees
    // normalizeItem garantit que la structure reste coherente
    items[itemIndex] = normalizeItem({
      ...items[itemIndex],
      ...req.body
    });

    writeAvailability(items);

    return res.json({
      message: 'Availability item updated',
      item:    items[itemIndex]
    });
  } catch (error) {
    return res.status(500).json({ message: 'Could not update availability item', error: error.message });
  }
});

// ============================================
// DELETE /availability/:id - SUPPRIMER UN CRENEAU
// ============================================
// Reponses :
//   200 OK        → { "message": "Availability item deleted" }
//   404 Not Found → { "message": "Availability item not found" }
//   500 Server Error → { "message": "Could not delete availability item" }
// ============================================
router.delete('/availability/:id', (req, res) => {
  try {
    const items         = readAvailability().map(normalizeItem);
    const filteredItems = items.filter((entry) => entry.id !== req.params.id);

    // Si la longueur n a pas change, le creneau n existe pas
    if (items.length === filteredItems.length) {
      return res.status(404).json({ message: 'Availability item not found' });
    }

    writeAvailability(filteredItems);

    return res.json({ message: 'Availability item deleted' });
  } catch (error) {
    return res.status(500).json({ message: 'Could not delete availability item', error: error.message });
  }
});

// Exporter le routeur → utilise dans availability-service/server.js
module.exports = router;