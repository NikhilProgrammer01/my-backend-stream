import express from "express";
import dotenv from "dotenv";
import { genSaltSync, hashSync, compareSync } from "bcrypt";
import { StreamChat } from "stream-chat";

dotenv.config();

const { PORT, STREAM_API_KEY, STREAM_API_SECRET } = process.env;

// Initialize Stream client
const client = StreamChat.getInstance(STREAM_API_KEY!, STREAM_API_SECRET);

// Initialize Express app
const app = express();
app.use(express.json());

// Bcrypt salt
const salt = genSaltSync(10);

// User type
interface User {
  id: string;
  email: string;
  hashed_password: string;
}

// 🧠 In-memory user storage (resets on restart)
const USERS: User[] = [];

// 🟢 Register route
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

    const hashed_password = hashSync(password, salt);
    const id = Math.random().toString(36).slice(2);
    const newUser: User = { id, email, hashed_password };

    USERS.push(newUser);

    // Create user in Stream
    await client.upsertUser({ id, name: email });

    const token = client.createToken(id);
    return res.status(200).json({
      token,
      user: { id, email },
    });
  } catch (error) {
    console.error(error);
    return res.status(500).json({
      message: "Something went wrong during registration",
    });
  }
});

// 🟣 Login route
app.post("/login", async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ message: "Email and password are required" });
    }

    const existingUser = USERS.find((user) => user.email === email);
    if (!existingUser) {
      return res.status(404).json({ message: "User not found" });
    }

    const isPasswordValid = compareSync(password, existingUser.hashed_password);
    if (!isPasswordValid) {
      return res.status(401).json({ message: "Invalid password" });
    }

    const token = client.createToken(existingUser.id);
    return res.status(200).json({
      token,
      user: {
        id: existingUser.id,
        email: existingUser.email,
      },
    });
  } catch (error) {
    console.error(error);
    return res.status(500).json({
      message: "Something went wrong during login",
    });
  }
});

// 🧭 Default route
app.get("/", (req, res) => {
  res.send("Backend running locally — ready for Stream integration!");
});

// Start server
app.listen(PORT || 8080, () => {
  console.log(`✅ Server running on http://localhost:${PORT || 8080}`);
});
