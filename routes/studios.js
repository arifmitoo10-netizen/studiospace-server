import { Router } from "express";
import { getDb, toId } from "../db.js";
import { verifyToken, wrap } from "../middleware.js";

const router = Router();
const esc = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const CATEGORIES = ["Photo Studio", "Film Stage", "Podcast Lounge", "Music Suite", "Workshop"];

function clean(body) {
  const list = (v) =>
    Array.isArray(v) ? v.map((x) => String(x).trim()).filter(Boolean) : String(v || "").split(",").map((x) => x.trim()).filter(Boolean);
  return {
    title: String(body.title || "").trim(),
    category: String(body.category || "").trim(),
    hourlyRate: Number(body.hourlyRate),
    deposit: Number(body.deposit || 0),
    capacity: Number(body.capacity),
    location: String(body.location || "").trim(),
    image: String(body.image || "").trim(),
    gallery: list(body.gallery),
    amenities: list(body.amenities),
    overview: String(body.overview || "").trim(),
  };
}

function validate(d) {
  if (!d.title || !d.location || !d.image || !d.overview) return "Title, location, image and overview are required";
  if (!CATEGORIES.includes(d.category)) return "Please choose a valid category";
  if (!(d.hourlyRate > 0)) return "Hourly rate must be greater than 0";
  if (!(d.capacity > 0)) return "Max capacity must be at least 1";
  if (d.deposit < 0) return "Security deposit cannot be negative";
  return null;
}

// GET /api/studios  (public) — search, category, price range, sort, limit
router.get("/", wrap(async (req, res) => {
  const db = await getDb();
  const { search, category, minPrice, maxPrice, sort, limit, featured } = req.query;
  const q = {};
  if (search) q.$or = [{ title: { $regex: esc(search), $options: "i" } }, { location: { $regex: esc(search), $options: "i" } }];
  if (category && category !== "All") q.category = category;
  if (minPrice || maxPrice) {
    q.hourlyRate = {};
    if (minPrice) q.hourlyRate.$gte = Number(minPrice);
    if (maxPrice) q.hourlyRate.$lte = Number(maxPrice);
  }
  const sorts = {
    rating: { rating: -1, reviewCount: -1 },
    price_asc: { hourlyRate: 1 },
    price_desc: { hourlyRate: -1 },
    newest: { createdAt: -1 },
  };
  const order = sorts[sort] || (featured ? sorts.rating : sorts.newest);
  let cursor = db.collection("studios").find(q, { projection: { reviews: 0 } }).sort(order);
  if (featured) cursor = cursor.limit(6);
  else if (limit) cursor = cursor.limit(Math.min(Number(limit) || 50, 100));
  res.json(await cursor.toArray());
}));

// GET /api/studios/mine (private)
router.get("/mine", verifyToken, wrap(async (req, res) => {
  const db = await getDb();
  res.json(await db.collection("studios").find({ ownerEmail: req.user.email }, { projection: { reviews: 0 } }).sort({ createdAt: -1 }).toArray());
}));

// GET /api/studios/:id (public)
router.get("/:id", wrap(async (req, res) => {
  const _id = toId(req.params.id);
  if (!_id) return res.status(404).json({ message: "Studio not found" });
  const db = await getDb();
  const studio = await db.collection("studios").findOne({ _id });
  if (!studio) return res.status(404).json({ message: "Studio not found" });
  res.json(studio);
}));

// POST /api/studios (private)
router.post("/", verifyToken, wrap(async (req, res) => {
  const d = clean(req.body);
  const err = validate(d);
  if (err) return res.status(400).json({ message: err });
  const db = await getDb();
  const doc = {
    ...d,
    ownerEmail: req.user.email,
    ownerName: req.user.name,
    ownerPhoto: String(req.body.ownerPhoto || ""),
    rating: 0,
    reviewCount: 0,
    reviews: [],
    createdAt: new Date(),
  };
  const r = await db.collection("studios").insertOne(doc);
  res.status(201).json({ success: true, insertedId: r.insertedId });
}));

// PUT /api/studios/:id (private, owner only)
router.put("/:id", verifyToken, wrap(async (req, res) => {
  const _id = toId(req.params.id);
  if (!_id) return res.status(404).json({ message: "Studio not found" });
  const d = clean(req.body);
  const err = validate(d);
  if (err) return res.status(400).json({ message: err });
  const db = await getDb();
  const r = await db.collection("studios").updateOne({ _id, ownerEmail: req.user.email }, { $set: { ...d, updatedAt: new Date() } });
  if (!r.matchedCount) return res.status(403).json({ message: "You can only edit your own listings" });
  res.json({ success: true });
}));

// DELETE /api/studios/:id (private, owner only)
router.delete("/:id", verifyToken, wrap(async (req, res) => {
  const _id = toId(req.params.id);
  if (!_id) return res.status(404).json({ message: "Studio not found" });
  const db = await getDb();
  const r = await db.collection("studios").deleteOne({ _id, ownerEmail: req.user.email });
  if (!r.deletedCount) return res.status(403).json({ message: "You can only delete your own listings" });
  await db.collection("wishlists").deleteMany({ studioId: String(_id) });
  res.json({ success: true });
}));

// POST /api/studios/:id/reviews (private) — one review per user, rating recalculated
router.post("/:id/reviews", verifyToken, wrap(async (req, res) => {
  const _id = toId(req.params.id);
  const rating = Number(req.body.rating);
  const comment = String(req.body.comment || "").trim();
  if (!_id) return res.status(404).json({ message: "Studio not found" });
  if (!(rating >= 1 && rating <= 5)) return res.status(400).json({ message: "Rating must be between 1 and 5" });
  if (comment.length < 5) return res.status(400).json({ message: "Please write at least a few words" });
  const db = await getDb();
  const col = db.collection("studios");
  const studio = await col.findOne({ _id });
  if (!studio) return res.status(404).json({ message: "Studio not found" });
  if (studio.ownerEmail === req.user.email) return res.status(400).json({ message: "You cannot review your own studio" });
  const reviews = (studio.reviews || []).filter((r) => r.email !== req.user.email);
  reviews.unshift({ email: req.user.email, name: req.user.name, rating, comment, createdAt: new Date() });
  const avg = reviews.reduce((s, r) => s + r.rating, 0) / reviews.length;
  await col.updateOne({ _id }, { $set: { reviews, rating: Math.round(avg * 10) / 10, reviewCount: reviews.length } });
  res.json({ success: true });
}));

export default router;
