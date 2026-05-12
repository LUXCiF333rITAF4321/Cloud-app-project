const path = require("path");
require("dotenv").config({ path: path.join(__dirname, "../../.env") });

const express = require("express");
const cors = require("cors");
const availabilityRoutes = require("../../routes/availabilityRoutes");

const app = express();
const PORT = process.env.AVAILABILITY_SERVICE_PORT || 3002;

app.use(cors());
app.use(express.json());

app.get("/", (req, res) => {
  res.json({ message: "Availability Service is running" });
});

app.use("/", availabilityRoutes);

app.use((req, res) => {
  res.status(404).json({ message: "Route not found in Availability Service" });
});

app.use((err, req, res, next) => {
  res.status(500).json({ message: "Availability Service error", error: err.message });
});

app.listen(PORT, () => {
  console.log(`Availability Service running on http://localhost:${PORT}`);
});
