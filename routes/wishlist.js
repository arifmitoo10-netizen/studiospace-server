import { Router } from "express";
import { getDb, toId } from "../db.js";
import { verifyToken, wrap } from "../middleware.js";

const router = Router();

// GET /api/wishlist — saved studios of the logged-in user
router.get("/", verifyToken, wrap(async (req, res) => {
  const db = await getDb();
  const saved = await db.collection("wishlists").find({ userEmail: req.user.email }).toArray();
  const ids = saved.map((s) => toId(s.studioId)).filter(Boolean);
  const studios = ids.length ? await db.collection("studios").find({ _id: { $in: ids } }, { projection: { reviews: 0 } }).toArray() : [];
  res.json(studios);
}));

// POST /api/wishlist/:studioId — toggle save / unsave
router.post("/:studioId", verifyToken, wrap(async (req, res) => {
  const _id = toId(req.params.studioId);
  if (!_id) return res.status(404).json({ message: "Studio not found" });
  const db = await getDb();
  const col = db.collection("wishlists");
  const filter = { userEmail: req.user.email, studioId: String(_id) };
  const existing = await col.findOne(filter);
  if (existing) {
    await col.deleteOne(filter);
    return res.json({ saved: false });
  }
  const exists = await db.collection("studios").countDocuments({ _id });
  if (!exists) return res.status(404).json({ message: "Studio not found" });
  await col.insertOne({ ...filter, createdAt: new Date() });
  res.json({ saved: true });
}));

export default router;
