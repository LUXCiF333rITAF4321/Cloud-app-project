const path = require("path");
require("dotenv").config({ path: path.join(__dirname, "../../.env") });

const express = require("express");
const cors = require("cors");
const reservationRoutes = require("../../routes/reservationRoutes");

const app = express();
const PORT = process.env.RESERVATION_SERVICE_PORT || 3003;

app.use(cors());
app.use(express.json());

app.get("/", (req, res) => {
  res.json({ message: "Reservation Service is running" });
});

app.use("/", reservationRoutes);

app.use((req, res) => {
  res.status(404).json({ message: "Route not found in Reservation Service" });
});

app.use((err, req, res, next) => {
  res.status(500).json({ message: "Reservation Service error", error: err.message });
});

app.listen(PORT, () => {
  console.log(`Reservation Service running on http://localhost:${PORT}`);
});
