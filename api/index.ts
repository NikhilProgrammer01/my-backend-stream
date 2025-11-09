import express, { Request, Response } from "express";
import dotenv from "dotenv";
import { compareSync, genSaltSync, hashSync } from "bcrypt";
import { StreamChat } from "stream-chat";
import fs from "fs";
import path from "path";

dotenv.config();

const app = express();
app.use(express.json());

const { STREAM_API_KEY, STREAM_API_SECRET } = process.env;
const client = StreamChat.getInstance(STREAM_API_KEY!, STREAM_API_SECRET);

// Local users file path
const USERS_FILE = path.join(process.cwd(), "users.json");

// Load users from file (or empty array)
let USERS: any[] = [];
if (fs.existsSync(USERS_FILE)) {
  USERS = JSON.parse(fs.readFileSync(USERS_FILE, "utf-8"));
}

interface User {
  id: string;
  email: string;
  hashed_password: string;
}

// Save users to JSON file
const saveUsers = () => {
  fs.writeFileSync(USERS_FILE, JSON.stringify(USERS, null, 2));
};

app.post("/register", async (req: Request, res: Response) => {
  try {
    const { email, password } = req.body;

    if (!email || !password)
      return res.status(400).json({ message: "Email and password are required" });

    const existingUser = USERS.find((u) => u.email === email);
    if (existingUser)
      return res.status(409).json({ message: "User already exists!" });

    const salt = genSaltSync(10);
    const hashedPassword = hashSync(password, salt);
    const id = Math.random().toString(36).slice(2);

    const newUser: User = { id, email, hashed_password: hashedPassword };
    USERS.push(newUser);
    saveUsers();

    await client.upsertUser({ id, name: email });
    const token = client.createToken(id);

    return res.status(200).json({
      token,
      user: { id, email },
    });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ message: "Something went wrong during registration" });
  }
});

app.post("/login", async (req: Request, res: Response) => {
  try {
    const { email, password } = req.body;

    if (!email || !password)
      return res.status(400).json({ message: "Email and password are required" });

    const existingUser = USERS.find((u) => u.email === email);
    if (!existingUser)
      return res.status(404).json({ message: "User not found" });

    const isValid = compareSync(password, existingUser.hashed_password);
    if (!isValid)
      return res.status(401).json({ message: "Invalid password" });

    const token = client.createToken(existingUser.id);

    return res.status(200).json({
      token,
      user: { id: existingUser.id, email: existingUser.email },
    });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ message: "Something went wrong during login" });
  }
});

// Export default for Vercel serverless
export default app;
