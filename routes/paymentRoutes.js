const express = require("express");
const fs = require("fs");
const path = require("path");

const router = express.Router();
const PAYMENTS_FILE = path.join(__dirname, "../data/payments.json");

function readPayments() {
  if (!fs.existsSync(PAYMENTS_FILE)) {
    fs.writeFileSync(PAYMENTS_FILE, JSON.stringify([], null, 2));
  }

  const data = fs.readFileSync(PAYMENTS_FILE, "utf-8");
  return data ? JSON.parse(data) : [];
}

function writePayments(payments) {
  fs.writeFileSync(PAYMENTS_FILE, JSON.stringify(payments, null, 2));
}

function createId(prefix) {
  return `${prefix}_${Date.now()}`;
}

function createTransactionId() {
  return `TXN-${Date.now()}-${Math.floor(Math.random() * 10000)}`;
}

router.post("/payments", (req, res) => {
  try {
    const { reservationId, userId, amount, currency, method } = req.body;

    if (!reservationId || !userId || !amount || !method) {
      return res.status(400).json({
        message: "reservationId, userId, amount, and method are required"
      });
    }

    const payments = readPayments();

    const newPayment = {
      id: createId("p"),
      reservationId,
      userId,
      amount: Number(amount),
      currency: currency || "USD",
      method,
      status: "success",
      transactionId: createTransactionId(),
      createdAt: new Date().toISOString()
    };

    payments.push(newPayment);
    writePayments(payments);

    return res.status(201).json({
      message: "Payment simulated successfully",
      payment: newPayment
    });
  } catch (error) {
    return res.status(500).json({ message: "Could not create payment", error: error.message });
  }
});

router.get("/payments", (req, res) => {
  try {
    const payments = readPayments();
    return res.json(payments);
  } catch (error) {
    return res.status(500).json({ message: "Could not list payments", error: error.message });
  }
});

router.delete("/payments/:id", (req, res) => {
  try {
    const payments = readPayments();
    const filteredPayments = payments.filter((payment) => payment.id !== req.params.id);

    if (payments.length === filteredPayments.length) {
      return res.status(404).json({ message: "Payment not found" });
    }

    writePayments(filteredPayments);

    return res.json({ message: "Payment deleted successfully" });
  } catch (error) {
    return res.status(500).json({ message: "Could not delete payment", error: error.message });
  }
});

module.exports = router;
