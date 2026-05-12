const express = require("express");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const fs = require("fs");
const path = require("path");

const router = express.Router();
const USERS_FILE = path.join(__dirname, "../data/users.json");

function readUsers() {
  if (!fs.existsSync(USERS_FILE)) {
    fs.writeFileSync(USERS_FILE, JSON.stringify([], null, 2));
  }

  const data = fs.readFileSync(USERS_FILE, "utf-8");
  return data ? JSON.parse(data) : [];
}

function writeUsers(users) {
  fs.writeFileSync(USERS_FILE, JSON.stringify(users, null, 2));
}

function createId(prefix) {
  return `${prefix}_${Date.now()}`;
}

function removePassword(user) {
  const { password, ...safeUser } = user;
  return safeUser;
}

function verifyToken(req, res, next) {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return res.status(401).json({ message: "Missing or invalid Authorization header" });
  }

  const token = authHeader.split(" ")[1];

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    req.user = decoded;
    next();
  } catch (error) {
    return res.status(401).json({ message: "Invalid or expired token" });
  }
}

router.post("/register", async (req, res) => {
  try {
    const { name, email, password } = req.body;

    if (!name || !email || !password) {
      return res.status(400).json({ message: "Name, email, and password are required" });
    }

    const users = readUsers();
    const existingUser = users.find((user) => user.email === email);

    if (existingUser) {
      return res.status(409).json({ message: "Email is already registered" });
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    const newUser = {
      id: createId("u"),
      name,
      email,
      password: hashedPassword,
      createdAt: new Date().toISOString()
    };

    users.push(newUser);
    writeUsers(users);

    return res.status(201).json({
      message: "User registered successfully",
      user: removePassword(newUser)
    });
  } catch (error) {
    return res.status(500).json({ message: "Could not register user", error: error.message });
  }
});

router.post("/login", async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ message: "Email and password are required" });
    }

    const users = readUsers();
    const user = users.find((item) => item.email === email);

    if (!user) {
      return res.status(401).json({ message: "Invalid email or password" });
    }

    const passwordIsValid = await bcrypt.compare(password, user.password);

    if (!passwordIsValid) {
      return res.status(401).json({ message: "Invalid email or password" });
    }

    const token = jwt.sign(
      {
        id: user.id,
        email: user.email,
        name: user.name
      },
      process.env.JWT_SECRET,
      { expiresIn: process.env.JWT_EXPIRES_IN || "1h" }
    );

    return res.json({
      message: "Login successful",
      token,
      user: removePassword(user)
    });
  } catch (error) {
    return res.status(500).json({ message: "Could not log in", error: error.message });
  }
});

router.get("/verify", verifyToken, (req, res) => {
  try {
    const users = readUsers();
    const user = users.find((item) => item.id === req.user.id);

    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }

    return res.json({
      message: "Token is valid",
      user: removePassword(user)
    });
  } catch (error) {
    return res.status(500).json({ message: "Could not verify user", error: error.message });
  }
});

router.get("/users/:id", verifyToken, (req, res) => {
  try {
    const users = readUsers();
    const user = users.find((item) => item.id === req.params.id);

    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }

    return res.json(removePassword(user));
  } catch (error) {
    return res.status(500).json({ message: "Could not get user", error: error.message });
  }
});

module.exports = {
  router,
  verifyToken
};
