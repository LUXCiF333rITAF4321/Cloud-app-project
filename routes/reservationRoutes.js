const express = require("express");
const fs = require("fs");
const path = require("path");
const axios = require("axios");

const router = express.Router();
const RESERVATIONS_FILE = path.join(__dirname, "../data/reservations.json");

const USER_SERVICE_URL = process.env.USER_SERVICE_URL || "http://localhost:3001";
const AVAILABILITY_SERVICE_URL = process.env.AVAILABILITY_SERVICE_URL || "http://localhost:3002";

function readReservations() {
  if (!fs.existsSync(RESERVATIONS_FILE)) {
    fs.writeFileSync(RESERVATIONS_FILE, JSON.stringify([], null, 2));
  }

  const data = fs.readFileSync(RESERVATIONS_FILE, "utf-8");
  return data ? JSON.parse(data) : [];
}

function writeReservations(reservations) {
  fs.writeFileSync(RESERVATIONS_FILE, JSON.stringify(reservations, null, 2));
}

function createId(prefix) {
  return `${prefix}_${Date.now()}`;
}

async function verifyUserWithUserService(authHeader) {
  const response = await axios.get(`${USER_SERVICE_URL}/verify`, {
    headers: {
      Authorization: authHeader
    }
  });

  return response.data.user;
}

async function getAvailabilityItem(availabilityId) {
  const response = await axios.get(`${AVAILABILITY_SERVICE_URL}/availability/${availabilityId}`);
  return response.data;
}

async function updateAvailabilityItem(availabilityId, updateData) {
  const response = await axios.patch(`${AVAILABILITY_SERVICE_URL}/availability/${availabilityId}`, updateData);
  return response.data.item;
}

router.post("/reservations", async (req, res) => {
  try {
    const { availabilityId } = req.body;
    const authHeader = req.headers.authorization;

    if (!availabilityId) {
      return res.status(400).json({ message: "availabilityId is required" });
    }

    if (!authHeader) {
      return res.status(401).json({ message: "Authorization header is required" });
    }

    const user = await verifyUserWithUserService(authHeader);
    const availabilityItem = await getAvailabilityItem(availabilityId);

    if (!availabilityItem.isAvailable) {
      return res.status(409).json({ message: "This item is not available" });
    }

    const reservations = readReservations();
    const itemName = availabilityItem.name || availabilityItem.itemName;

    const newReservation = {
      id: createId("r"),
      userId: user.id,
      userName: user.name,
      availabilityId: availabilityItem.id,
      itemName,
      name: itemName,
      date: availabilityItem.date,
      time: availabilityItem.time,
      price: Number(availabilityItem.price) || 0,
      status: "confirmed",
      createdAt: new Date().toISOString()
    };

    reservations.push(newReservation);
    writeReservations(reservations);

    await updateAvailabilityItem(availabilityId, { isAvailable: false });

    return res.status(201).json({
      message: "Reservation created successfully",
      reservation: newReservation
    });
  } catch (error) {
    const statusCode = error.response?.status || 500;
    const message = error.response?.data?.message || "Could not create reservation";

    return res.status(statusCode).json({
      message,
      error: error.message
    });
  }
});

router.get("/reservations", (req, res) => {
  try {
    const reservations = readReservations();
    return res.json(reservations);
  } catch (error) {
    return res.status(500).json({ message: "Could not list reservations", error: error.message });
  }
});

router.delete("/reservations/:id", async (req, res) => {
  try {
    const reservations = readReservations();
    const reservation = reservations.find((entry) => entry.id === req.params.id);

    if (!reservation) {
      return res.status(404).json({ message: "Reservation not found" });
    }

    const filteredReservations = reservations.filter((entry) => entry.id !== req.params.id);
    writeReservations(filteredReservations);

    await updateAvailabilityItem(reservation.availabilityId, { isAvailable: true });

    return res.json({ message: "Reservation deleted" });
  } catch (error) {
    const statusCode = error.response?.status || 500;
    const message = error.response?.data?.message || "Could not delete reservation";

    return res.status(statusCode).json({
      message,
      error: error.message
    });
  }
});

module.exports = router;
