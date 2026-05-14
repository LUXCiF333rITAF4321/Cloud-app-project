// ============================================
// ROUTES UTILISATEURS
// Gere l inscription, la connexion et la verification
// Importe dans user-service/server.js : app.use('/', userRoutes)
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

// Importer jsonwebtoken pour creer et verifier les tokens JWT
const jwt = require('jsonwebtoken');

// Importer fs pour lire/ecrire les fichiers JSON (version synchrone)
const fs = require('fs');

// Importer path pour construire le chemin vers le fichier JSON
const path = require('path');

// Chemin vers la base de donnees JSON des utilisateurs
const USERS_FILE = path.join(__dirname, '../data/users.json');

// ---- FONCTIONS UTILITAIRES ----

// Lire tous les utilisateurs depuis users.json
// Cree le fichier avec un tableau vide s il n existe pas
function readUsers() {
  if (!fs.existsSync(USERS_FILE)) {
    fs.writeFileSync(USERS_FILE, JSON.stringify([], null, 2));
  }
  const data = fs.readFileSync(USERS_FILE, 'utf-8');
  return data ? JSON.parse(data) : [];
}

// Sauvegarder les utilisateurs dans users.json
function writeUsers(users) {
  fs.writeFileSync(USERS_FILE, JSON.stringify(users, null, 2));
}

// Generer un ID unique avec un prefixe
// Exemple : createId('u') → 'u_1714123456789'
function createId(prefix) {
  return `${prefix}_${Date.now()}`;
}

// Retourner un utilisateur sans son mot de passe
// Utilise avant d envoyer un utilisateur au client
function removePassword(user) {
  const { password, ...safeUser } = user;
  return safeUser;
}

// ---- MIDDLEWARE D AUTHENTIFICATION ----

// Verifie le token JWT dans le header Authorization
// Utilise comme middleware sur les routes protegees
// Header attendu : Authorization: Bearer TOKEN
function verifyToken(req, res, next) {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ message: 'Missing or invalid Authorization header' });
  }

  const token = authHeader.split(' ')[1];

  try {
    // jwt.verify() lance une erreur si le token est invalide ou expire
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    req.user = decoded;  // Attache les donnees du token a la requete
    next();
  } catch (error) {
    return res.status(401).json({ message: 'Invalid or expired token' });
  }
}

// ============================================
// POST /register - INSCRIPTION
// ============================================
// Corps attendu : { "name": "Alice", "email": "alice@email.com", "password": "password123" }
//
// Reponses :
//   201 Created   → { "message": "User registered successfully", "user": {...} }
//   400 Bad Request → { "message": "Name, email, and password are required" }
//   409 Conflict  → { "message": "Email is already registered" }
//   500 Server Error → { "message": "Could not register user" }
// ============================================
router.post('/register', async (req, res) => {
  try {
    // Extraire les champs du body
    const { name, email, password } = req.body;

    // Validation : les trois champs sont obligatoires
    if (!name || !email || !password) {
      return res.status(400).json({ message: 'Name, email, and password are required' });
    }

    const users = readUsers();

    // Verifier que l email n est pas deja pris
    const existingUser = users.find((user) => user.email === email);
    if (existingUser) {
      return res.status(409).json({ message: 'Email is already registered' });
    }

    // Hasher le mot de passe avec bcrypt (10 salt rounds)
    const hashedPassword = await bcrypt.hash(password, 10);

    // Creer le nouvel utilisateur
    const newUser = {
      id: createId('u'),            // ID unique : u_1714123456789
      name,
      email,
      password: hashedPassword,     // JAMAIS le mot de passe en clair
      createdAt: new Date().toISOString()
    };

    users.push(newUser);
    writeUsers(users);

    return res.status(201).json({
      message: 'User registered successfully',
      user: removePassword(newUser)  // Ne pas renvoyer le mot de passe
    });
  } catch (error) {
    return res.status(500).json({ message: 'Could not register user', error: error.message });
  }
});

// ============================================
// POST /login - CONNEXION
// ============================================
// Corps attendu : { "email": "alice@email.com", "password": "password123" }
//
// Reponses :
//   200 OK           → { "message": "Login successful", "token": "eyJhbG...", "user": {...} }
//   400 Bad Request  → { "message": "Email and password are required" }
//   401 Unauthorized → { "message": "Invalid email or password" }
//   500 Server Error → { "message": "Could not log in" }
// ============================================
router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;

    // Validation : les deux champs sont obligatoires
    if (!email || !password) {
      return res.status(400).json({ message: 'Email and password are required' });
    }

    const users = readUsers();

    // Chercher l utilisateur par email
    const user = users.find((item) => item.email === email);

    // Email introuvable → message generique (ne pas reveler si l email existe)
    if (!user) {
      return res.status(401).json({ message: 'Invalid email or password' });
    }

    // Comparer le mot de passe saisi avec le hash stocke
    const passwordIsValid = await bcrypt.compare(password, user.password);
    if (!passwordIsValid) {
      return res.status(401).json({ message: 'Invalid email or password' });
    }

    // Creer le token JWT
    // jwt.sign(payload, cleSecrete, options)
    const token = jwt.sign(
      { id: user.id, email: user.email, name: user.name },  // Payload
      process.env.JWT_SECRET,                                // Cle secrete depuis .env
      { expiresIn: process.env.JWT_EXPIRES_IN || '24h' }    // Expiration depuis .env (defaut 24h)
    );

    // Renvoyer le token et l utilisateur au client
    return res.json({
      message: 'Login successful',
      token,                        // A stocker cote client dans localStorage
      user: removePassword(user)    // Ne pas renvoyer le mot de passe
    });
  } catch (error) {
    return res.status(500).json({ message: 'Could not log in', error: error.message });
  }
});

// ============================================
// GET /verify - VERIFICATION DU TOKEN
// ============================================
// Header attendu : Authorization: Bearer TOKEN
//
// Reponses :
//   200 OK           → { "message": "Token is valid", "user": {...} }
//   401 Unauthorized → { "message": "Invalid or expired token" }
//   404 Not Found    → { "message": "User not found" }
//   500 Server Error → { "message": "Could not verify user" }
// ============================================
router.get('/verify', verifyToken, (req, res) => {
  try {
    const users = readUsers();

    // Chercher l utilisateur par l id contenu dans le token
    const user = users.find((item) => item.id === req.user.id);
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    return res.json({
      message: 'Token is valid',
      user: removePassword(user)
    });
  } catch (error) {
    return res.status(500).json({ message: 'Could not verify user', error: error.message });
  }
});

// ============================================
// GET /users/:id - RECUPERER UN UTILISATEUR
// ============================================
// Header attendu : Authorization: Bearer TOKEN
//
// Reponses :
//   200 OK        → { "id": "u_...", "name": "Alice", "email": "..." }
//   404 Not Found → { "message": "User not found" }
//   500 Server Error → { "message": "Could not get user" }
// ============================================
router.get('/users/:id', verifyToken, (req, res) => {
  try {
    const users = readUsers();

    // Chercher l utilisateur par l id dans l URL
    const user = users.find((item) => item.id === req.params.id);
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    return res.json(removePassword(user));
  } catch (error) {
    return res.status(500).json({ message: 'Could not get user', error: error.message });
  }
});

// Exporter le routeur et le middleware verifyToken
// verifyToken est utilise dans reservation-service pour proteger les routes
module.exports = { router, verifyToken };