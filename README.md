# Hotel Microservices

Systeme de reservation de chambres d hotel — architecture microservices avec JWT.

## Architecture

```
hotel-microservices/
├── data/
│   ├── users.json           → base de donnees utilisateurs
│   ├── chambres.json        → base de donnees chambres
│   ├── reservations.json    → base de donnees reservations
│   └── paiements.json       → base de donnees paiements
├── services/
│   ├── user-service/
│   │   └── server.js        → port 3001 (inscription / connexion)
│   ├── availability-service/
│   │   └── server.js        → port 3002 (chambres et disponibilites)
│   ├── reservation-service/
│   │   └── server.js        → port 3003 (reservations)
│   └── payment-service/
│       └── server.js        → port 3004 (paiements)
├── public/
│   └── index.html           → frontend (servi par api.js)
├── api.js                   → port 3000 (serveur web statique)
├── .env                     → variables d environnement (ne pas committer)
├── .env.example             → modele pour les autres developpeurs
└── package.json
```

## Flux entre les services

```
Navigateur (index.html)
    │
    ├── POST /auth/login ──────────────→  User Service :3001
    │
    ├── GET  /chambres ────────────────→  Availability Service :3002
    │
    ├── POST /reservations ────────────→  Reservation Service :3003
    │       └── appelle Availability Service :3002 (verifier + bloquer chambre)
    │
    └── POST /paiements ───────────────→  Payment Service :3004
            ├── appelle Reservation Service :3003 (verifier reservation)
            └── appelle Availability Service :3002 (recuperer le prix)
```

## Installation

```bash
npm install
```

## Lancement

### Tout lancer avec une seule commande
```bash
npm run dev
```

### Ou lancer chaque service separement
```bash
# Dans 5 terminaux differents :
node api.js
node services/user-service/server.js
node services/availability-service/server.js
node services/reservation-service/server.js
node services/payment-service/server.js
```

## Utilisation

1. Ouvrir http://localhost:3000
2. Creer un compte ou se connecter
3. Consulter les chambres disponibles
4. Creer une reservation (chambre bloquee automatiquement)
5. Payer la reservation (montant calcule automatiquement)
6. Annuler une reservation (chambre liberee automatiquement)

## Variables d environnement

Copier `.env.example` en `.env` et remplir les valeurs :

```
SECRET_KEY=remplace_par_une_vraie_cle_secrete
PORT=3000
```
