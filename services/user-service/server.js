// =======================================================================
// MICROSERVICE USER - PORT 3001
// =======================================================================
// Responsabilite : inscription et connexion des utilisateurs.
// Routes :
//   POST   http://localhost:3001/auth/register
//   POST   http://localhost:3001/auth/login
// =======================================================================
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../../.env') });

const express = require('express');
const bcrypt  = require('bcryptjs');
const jwt     = require('jsonwebtoken');
const fs      = require('fs').promises;

const app = express();

// ---- MIDDLEWARES ----

app.use(express.json());

// CORS : autoriser les requetes du navigateur
app.use((req, res, next) => {
  res.header('Access-Control-Allow-Origin', '*');
  res.header('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  res.header('Access-Control-Allow-Methods', 'GET, POST, PATCH, DELETE');
  if (req.method === 'OPTIONS') return res.sendStatus(204);
  next();
});

// ---- VERIFICATION SECRET_KEY ----
if (!process.env.SECRET_KEY) {
  console.error('ERREUR : SECRET_KEY manquante dans .env');
  process.exit(1);
}

// ---- BASE DE DONNEES ----
const USERS_FILE = path.join(__dirname, '../../data/users.json');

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

// =======================================================================
// POST /auth/register - INSCRIPTION
// =======================================================================
// Corps attendu : { "email": "alice@email.com", "password": "monmdp" }
//
// Reponses :
//   201 Created     → { "message": "Compte cree", "id": 3 }
//   400 Bad Request → { "error": "Email deja utilise" }
//   500 Server Error→ { "error": "Erreur serveur" }
// =======================================================================
app.post('/auth/register', async (req, res) => {
  try {
    const { email, password } = req.body;

    // Validation : les deux champs sont obligatoires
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

// =======================================================================
// POST /auth/login - CONNEXION
// =======================================================================
// Corps attendu : { "email": "alice@email.com", "password": "password123" }
//
// Reponses :
//   200 OK           → { "message": "Connexion reussie", "token": "eyJ...", "userId": 1 }
//   401 Unauthorized → { "error": "Email ou mot de passe incorrect" }
//   500 Server Error → { "error": "Erreur serveur" }
// =======================================================================
app.post('/auth/login', async (req, res) => {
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
      { userId: user.id },       // Payload : seulement userId
      process.env.SECRET_KEY,    // Cle secrete depuis .env
      { expiresIn: '24h' }       // Expire apres 24 heures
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

// ---- DEMARRER LE SERVICE ----
const PORT = 3001;
app.listen(PORT, () => {
  console.log(`\n User Service    → http://localhost:${PORT}`);
  console.log(`   POST   /auth/register  (inscription)`);
  console.log(`   POST   /auth/login     (connexion)\n`);
});
