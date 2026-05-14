// ============================================
// ROUTES D AUTHENTIFICATION
// Gere l inscription et la connexion des utilisateurs
// Importe dans api.js : app.use('/auth', authRoutes)
// ============================================

// Importer Express pour creer un routeur
const express = require('express');

// Creer un routeur Express
// Difference avec app = express() :
//   app    → serveur complet (port, listen...)
//   router → juste un groupe de routes, branche sur un app
const router = express.Router();

// Importer bcryptjs pour hasher les mots de passe
const bcrypt = require('bcryptjs');

// Importer jsonwebtoken pour creer les tokens JWT
const jwt = require('jsonwebtoken');

// Importer fs.promises pour lire/ecrire les fichiers JSON
const fs = require('fs').promises;

// Chemin vers la base de donnees JSON des utilisateurs
const USERS_FILE = './data/users.json';

// ---- FONCTIONS UTILITAIRES ----

// Lire tous les utilisateurs depuis users.json
async function getUsers() {
  const data = await fs.readFile(USERS_FILE, 'utf8');
  return JSON.parse(data);
}

// Sauvegarder les utilisateurs dans users.json
async function saveUsers(users) {
  await fs.writeFile(USERS_FILE, JSON.stringify(users, null, 2));
}

// ============================================
// POST /auth/register - INSCRIPTION
// ============================================
// Corps attendu : { "email": "alice@email.com", "password": "monmdp" }
//
// Reponses :
//   201 Created      → { "message": "Compte cree", "id": 3 }
//   400 Bad Request  → { "error": "Email deja utilise" }
//   500 Server Error → { "error": "Erreur serveur" }
// ============================================
router.post('/register', async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ error: 'Email et mot de passe requis' });
    }

    const users = await getUsers();

    // Verifier que l email n est pas deja pris
    if (users.find(u => u.email === email)) {
      return res.status(400).json({ error: 'Email deja utilise' });
    }

    // Hasher le mot de passe avec bcrypt (10 salt rounds)
    const hashedPassword = await bcrypt.hash(password, 10);

    // Generer un ID unique meme apres suppressions
    const newId = users.length === 0 ? 1 : Math.max(...users.map(u => u.id)) + 1;

    const newUser = {
      id: newId,
      email,
      password: hashedPassword  // JAMAIS le mot de passe en clair
    };

    users.push(newUser);
    await saveUsers(users);

    res.status(201).json({ message: 'Compte cree', id: newUser.id });

  } catch (error) {
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

// ============================================
// POST /auth/login - CONNEXION
// ============================================
// Corps attendu : { "email": "alice@email.com", "password": "password123" }
//
// Reponses :
//   200 OK           → { "message": "Connexion reussie", "token": "eyJhbG...", "userId": 1 }
//   401 Unauthorized → { "error": "Email ou mot de passe incorrect" }
//   500 Server Error → { "error": "Erreur serveur" }
// ============================================
router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;

    const users = await getUsers();

    // Chercher l utilisateur par email
    const user = users.find(u => u.email === email);

    // Email introuvable → message generique (ne pas reveler si l email existe)
    if (!user) {
      return res.status(401).json({ error: 'Email ou mot de passe incorrect' });
    }

    // Comparer le mot de passe saisi avec le hash stocke
    const validPassword = await bcrypt.compare(password, user.password);

    if (!validPassword) {
      return res.status(401).json({ error: 'Email ou mot de passe incorrect' });
    }

    // Creer le token JWT
    // jwt.sign(payload, cleSecrete, options)
    const token = jwt.sign(
      { userId: user.id },        // Payload : seulement userId
      process.env.SECRET_KEY,     // Cle secrete depuis .env
      { expiresIn: '24h' }        // Expire apres 24 heures
    );

    // Renvoyer le token au client
    res.json({
      message: 'Connexion reussie',
      token,            // A stocker cote client
      userId: user.id
    });

  } catch (error) {
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

// Exporter le routeur → utilise dans api.js par app.use('/auth', authRoutes)
module.exports = router;
