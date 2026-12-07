import jwt from "jsonwebtoken";

// async route error handler wrapper (Express 4)
export const wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

// Challenge 1: JWT from HTTPOnly cookie, 401 if missing/invalid
export function verifyToken(req, res, next) {
  const token = req.cookies?.ss_token;
  if (!token) return res.status(401).json({ message: "Unauthorized: please log in first" });
  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET);
    req.user = { email: payload.email, name: payload.name };
    next();
  } catch {
    res.clearCookie("ss_token");
    return res.status(401).json({ message: "Unauthorized: session expired, please log in again" });
  }
}
