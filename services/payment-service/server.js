const path = require("path");
require("dotenv").config({ path: path.join(__dirname, "../../.env") });

const express = require("express");
const cors = require("cors");
const paymentRoutes = require("../../routes/paymentRoutes");

const app = express();
const PORT = process.env.PAYMENT_SERVICE_PORT || 3004;

app.use(cors());
app.use(express.json());

app.get("/", (req, res) => {
  res.json({ message: "Payment Service is running" });
});

app.use("/", paymentRoutes);

app.use((req, res) => {
  res.status(404).json({ message: "Route not found in Payment Service" });
});

app.use((err, req, res, next) => {
  res.status(500).json({ message: "Payment Service error", error: err.message });
});

app.listen(PORT, () => {
  console.log(`Payment Service running on http://localhost:${PORT}`);
});
