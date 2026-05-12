const express = require("express");
const fs = require("fs");
const path = require("path");

const router = express.Router();
const AVAILABILITY_FILE = path.join(__dirname, "../data/availability.json");

function readAvailability() {
  if (!fs.existsSync(AVAILABILITY_FILE)) {
    fs.writeFileSync(AVAILABILITY_FILE, JSON.stringify([], null, 2));
  }

  const data = fs.readFileSync(AVAILABILITY_FILE, "utf-8");
  return data ? JSON.parse(data) : [];
}

function writeAvailability(items) {
  fs.writeFileSync(AVAILABILITY_FILE, JSON.stringify(items, null, 2));
}

function createId(prefix) {
  return `${prefix}_${Date.now()}`;
}

function normalizeItem(item) {
  const name = item.name || item.itemName;

  return {
    id: item.id,
    name,
    itemName: name,
    description: item.description || "",
    date: item.date,
    time: item.time,
    capacity: Number(item.capacity) || 1,
    price: Number(item.price) || 0,
    isAvailable: item.isAvailable !== false,
    createdAt: item.createdAt || new Date().toISOString()
  };
}

router.get("/availability", (req, res) => {
  try {
    const items = readAvailability().map(normalizeItem);
    return res.json(items);
  } catch (error) {
    return res.status(500).json({ message: "Could not list availability", error: error.message });
  }
});

router.get("/availability/:id", (req, res) => {
  try {
    const items = readAvailability().map(normalizeItem);
    const item = items.find((entry) => entry.id === req.params.id);

    if (!item) {
      return res.status(404).json({ message: "Availability item not found" });
    }

    return res.json(item);
  } catch (error) {
    return res.status(500).json({ message: "Could not get availability item", error: error.message });
  }
});

router.post("/availability", (req, res) => {
  try {
    const { name, itemName, description, date, time, capacity, price } = req.body;
    const finalName = name || itemName;

    if (!finalName || !date || !time) {
      return res.status(400).json({ message: "name, date, and time are required" });
    }

    const items = readAvailability().map(normalizeItem);

    const newItem = normalizeItem({
      id: createId("a"),
      name: finalName,
      description,
      date,
      time,
      capacity,
      price,
      isAvailable: true,
      createdAt: new Date().toISOString()
    });

    items.push(newItem);
    writeAvailability(items);

    return res.status(201).json({
      message: "Availability item created",
      item: newItem
    });
  } catch (error) {
    return res.status(500).json({ message: "Could not create availability item", error: error.message });
  }
});

router.patch("/availability/:id", (req, res) => {
  try {
    const items = readAvailability().map(normalizeItem);
    const itemIndex = items.findIndex((entry) => entry.id === req.params.id);

    if (itemIndex === -1) {
      return res.status(404).json({ message: "Availability item not found" });
    }

    items[itemIndex] = normalizeItem({
      ...items[itemIndex],
      ...req.body
    });

    writeAvailability(items);

    return res.json({
      message: "Availability item updated",
      item: items[itemIndex]
    });
  } catch (error) {
    return res.status(500).json({ message: "Could not update availability item", error: error.message });
  }
});

router.delete("/availability/:id", (req, res) => {
  try {
    const items = readAvailability().map(normalizeItem);
    const filteredItems = items.filter((entry) => entry.id !== req.params.id);

    if (items.length === filteredItems.length) {
      return res.status(404).json({ message: "Availability item not found" });
    }

    writeAvailability(filteredItems);

    return res.json({ message: "Availability item deleted" });
  } catch (error) {
    return res.status(500).json({ message: "Could not delete availability item", error: error.message });
  }
});

module.exports = router;
