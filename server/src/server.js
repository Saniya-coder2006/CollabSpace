
require("dotenv").config();

const express = require("express");
const cors = require("cors");
const bcrypt = require("bcryptjs");

const db = require("./config/database");
const initDatabase = require("./config/initDatabase");
const projectRoutes = require("./routes/projectRoutes");
const previewRoutes = require("./routes/previewRoutes");

const app = express();
const PORT = 5000;

// Initialize SQLite database
initDatabase();

// Middleware
app.use(cors());
app.use(express.json());

// REGISTER
app.post("/api/register", async (req, res) => {
  try {
    const { name, email, password } = req.body;

    if (!name || !email || !password) {
      return res.status(400).json({
        success: false,
        message: "Please fill all fields.",
      });
    }

    const existingUser = db
      .prepare("SELECT * FROM users WHERE email = ?")
      .get(email);

    if (existingUser) {
      return res.status(409).json({
        success: false,
        message: "Email already registered.",
      });
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    db.prepare(`
      INSERT INTO users (name, email, password)
      VALUES (?, ?, ?)
    `).run(name, email, hashedPassword);

    res.json({
      success: true,
      message: "Registration successful!",
    });
  } catch (error) {
    console.error("Registration error:", error);

    res.status(500).json({
      success: false,
      message: "Registration failed.",
    });
  }
});

// LOGIN
app.post("/api/login", async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({
        success: false,
        message: "Please enter email and password.",
      });
    }

    const user = db
      .prepare("SELECT * FROM users WHERE email = ?")
      .get(email);

    if (!user) {
      return res.status(401).json({
        success: false,
        message: "Invalid email or password.",
      });
    }

    const passwordMatch = await bcrypt.compare(
      password,
      user.password
    );

    if (!passwordMatch) {
      return res.status(401).json({
        success: false,
        message: "Invalid email or password.",
      });
    }

    res.json({
      success: true,
      message: "Login successful!",
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
      },
    });
  } catch (error) {
    console.error("Login error:", error);

    res.status(500).json({
      success: false,
      message: "Login failed.",
    });
  }
});

// PROJECT ROUTES
app.use("/api/projects", projectRoutes);

// PREVIEW ROUTES
app.use("/api/preview", previewRoutes);

// PREVIEW CONNECTION TEST
app.get("/api/preview/test", (req, res) => {
  res.json({
    success: true,
    message: "Preview route is connected!",
  });
});

// API HOME
app.get("/", (req, res) => {
  res.json({
    success: true,
    message: "CollabSpace API is running 🚀",
  });
});

// Start server
app.listen(PORT, () => {
  console.log(
    `CollabSpace server running on http://localhost:${PORT}`
  );
});
