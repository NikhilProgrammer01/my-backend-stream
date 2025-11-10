import express from "express";
import dotenv from "dotenv";
import { compareSync, genSaltSync, hashSync } from "bcrypt";
import { StreamChat } from "stream-chat";
import cors from "cors"; // ✅ import cors
dotenv.config();

const { PORT, STREAM_API_KEY, STREAM_API_SECRET } = process.env;

// Initialize Stream client
const client = StreamChat.getInstance(STREAM_API_KEY!, STREAM_API_SECRET);

// Initialize Express
const app = express();
// ✅ Enable CORS (allow localhost + vercel frontend)
app.use(
  cors({
    origin: [
      "http://localhost:5173", // local dev
      "https://my-backend-stream-osvlj2osu-nikhils-projects-54f54630.vercel.app", // backend self origin
    ],
    methods: ["GET", "POST", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
    credentials: true,
  })
);
app.use(express.json());

// In-memory user store (clears every deployment/session)
const USERS: { id: string; email: string; hashed_password: string }[] = [];

// POST /register
app.post("/register", async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ message: "Email and password are required" });
    }

    const existingUser = USERS.find((user) => user.email === email);
    if (existingUser) {
      return res.status(409).json({ message: "User already exists!" });
    }

    const salt = genSaltSync(10);
    const hashedPassword = hashSync(password, salt);
    const id = Math.random().toString(36).slice(2);

    const newUser = { id, email, hashed_password: hashedPassword };
    USERS.push(newUser);

    await client.upsertUser({ id, name: email });
    const token = client.createToken(id);

    return res.status(200).json({
      message: "User registered successfully",
      token,
      user: { id, email },
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Something went wrong during registration" });
  }
});

// POST /login
app.post("/login", (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ message: "Email and password are required" });
    }

    const existingUser = USERS.find((user) => user.email === email);
    if (!existingUser) {
      return res.status(404).json({ message: "User not found. Please register first." });
    }

    const isPasswordValid = compareSync(password, existingUser.hashed_password);
    if (!isPasswordValid) {
      return res.status(401).json({ message: "Invalid password" });
    }

    const token = client.createToken(existingUser.id);
    return res.status(200).json({
      message: "Login successful",
      token,
      user: { id: existingUser.id, email: existingUser.email },
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Something went wrong during login" });
  }
});

// Default route
app.get("/", (req, res) => {
  res.send("✅ Backend is running successfully on Vercel!");
});

// Export the app for Vercel (important!)
export default app;
 