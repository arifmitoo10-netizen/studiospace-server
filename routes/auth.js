import { Router } from "express";
import jwt from "jsonwebtoken";

const router = Router();

const cookieOpts = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax",
  maxAge: 7 * 24 * 60 * 60 * 1000,
  path: "/",
};

// Client (Next.js) BetterAuth session থেকে একটি short-lived token পাঠায়।
// এখানে সেটা verify করে ৭ দিনের HTTPOnly cookie সেট করা হয়।
router.post("/jwt", (req, res) => {
  const { token } = req.body || {};
  if (!token) return res.status(401).json({ message: "Token missing" });
  try {
    const p = jwt.verify(token, process.env.JWT_SECRET);
    if (p.purpose !== "exchange") throw new Error("bad token");
    const session = jwt.sign({ email: p.email, name: p.name }, process.env.JWT_SECRET, { expiresIn: "7d" });
    res.cookie("ss_token", session, cookieOpts).json({ success: true });
  } catch {
    res.status(401).json({ message: "Invalid or expired token" });
  }
});

router.post("/logout", (req, res) => {
  res.clearCookie("ss_token", { ...cookieOpts, maxAge: undefined }).json({ success: true });
});

export default router;
