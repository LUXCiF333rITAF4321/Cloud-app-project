// =======================================================================
// SERVEUR WEB - PORT 3000
// =======================================================================
// Sert uniquement le fichier index.html (frontend statique).
// Le frontend appelle directement chaque microservice sur son propre port.
// =======================================================================
require('dotenv').config();

const express = require('express');
const path    = require('path');

const app = express();

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

const PORT = process.env.PORT || 3000;

app.listen(PORT, () => {
  console.log(`\n Serveur web → http://localhost:${PORT}\n`);
});
