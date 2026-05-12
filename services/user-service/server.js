const path = require("path");
require("dotenv").config({ path: path.join(__dirname, "../../.env") });

const express = require("express");
const cors = require("cors");
const { router: userRoutes } = require("../../routes/userRoutes");

const app = express();
const PORT = process.env.USER_SERVICE_PORT || 3001;

app.use(cors());
app.use(express.json());

app.get("/", (req, res) => {
  res.json({ message: "User Service is running" });
});

app.use("/", userRoutes);

app.use((req, res) => {
  res.status(404).json({ message: "Route not found in User Service" });
});

app.use((err, req, res, next) => {
  res.status(500).json({ message: "User Service error", error: err.message });
});

app.listen(PORT, () => {
  console.log(`User Service running on http://localhost:${PORT}`);
});
