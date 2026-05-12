# ReserveIt - Node.js Express Microservices Reservation System

A beginner-friendly reservation system built with Node.js, Express, REST APIs, JWT authentication, bcrypt password hashing, axios service-to-service calls, and JSON files as simple databases.

## Services

| Service | Port | Purpose |
|---|---:|---|
| API Gateway / Frontend | 3000 | Serves the UI and forwards `/api/*` requests |
| User Service | 3001 | Register, login, and JWT verification |
| Availability Service | 3002 | Create, list, update, and delete availability slots |
| Reservation Service | 3003 | Create, list, and cancel reservations |
| Payment Service | 3004 | Simulate payments and list payment history |

## Project Structure

```txt
reservation-app/
├── api.js
├── services/
│   ├── user-service/
│   │   └── server.js
│   ├── availability-service/
│   │   └── server.js
│   ├── reservation-service/
│   │   └── server.js
│   └── payment-service/
│       └── server.js
├── routes/
│   ├── userRoutes.js
│   ├── availabilityRoutes.js
│   ├── reservationRoutes.js
│   └── paymentRoutes.js
├── data/
│   ├── users.json
│   ├── availability.json
│   ├── reservations.json
│   └── payments.json
├── public/
│   └── index.html
├── .env
├── package.json
└── README.md
```

## Setup

```bash
npm install
```

## Run the App

Open 5 terminals from the project folder.

### Terminal 1

```bash
npm run start:user
```

### Terminal 2

```bash
npm run start:availability
```

### Terminal 3

```bash
npm run start:reservation
```

### Terminal 4

```bash
npm run start:payment
```

### Terminal 5

```bash
npm run gateway
```

Then open:

```txt
http://localhost:3000
```

## Frontend

The frontend is served from:

```txt
public/index.html
```

The UI uses these gateway routes:

```txt
/api/health
/api/users/register
/api/users/login
/api/availability
/api/reservations
/api/payments
```

## Important API Examples

### Register

```bash
curl -X POST http://localhost:3000/api/users/register \
  -H "Content-Type: application/json" \
  -d '{"name":"Alice","email":"alice@example.com","password":"secret123"}'
```

### Login

```bash
curl -X POST http://localhost:3000/api/users/login \
  -H "Content-Type: application/json" \
  -d '{"email":"alice@example.com","password":"secret123"}'
```

### Add Availability

```bash
curl -X POST http://localhost:3000/api/availability \
  -H "Content-Type: application/json" \
  -d '{"name":"Conference Room A","description":"Fits 20 people","date":"2026-06-01","time":"10:00","capacity":20,"price":50}'
```

### Create Reservation

Replace `YOUR_TOKEN_HERE` and `a_1001` with real values.

```bash
curl -X POST http://localhost:3000/api/reservations \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer YOUR_TOKEN_HERE" \
  -d '{"availabilityId":"a_1001"}'
```

### Process Payment

```bash
curl -X POST http://localhost:3000/api/payments \
  -H "Content-Type: application/json" \
  -d '{"reservationId":"r_1001","userId":"u_1001","amount":50,"method":"credit_card"}'
```

## Notes

- This project uses JSON files as databases, so it is for learning/demo purposes only.
- The password in the demo user is not a real login password. Register a new user from the UI to test login.
- The reservation service uses axios to call the user service and availability service.
- The payment service simulates payment only. It does not connect to Stripe, PayPal, or a real bank.
