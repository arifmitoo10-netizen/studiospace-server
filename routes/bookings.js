import { Router } from "express";
import { getDb, toId } from "../db.js";
import { verifyToken, wrap } from "../middleware.js";

const router = Router();
const toMin = (t) => {
  const m = /^(\d{2}):(\d{2})$/.exec(t || "");
  return m ? Number(m[1]) * 60 + Number(m[2]) : NaN;
};

// Challenge 2: overlap check against Confirmed bookings
// overlap  <=>  newStart < existingEnd  AND  newEnd > existingStart
async function findConflict(db, studioId, date, startMin, endMin, excludeId) {
  const q = { studioId, date, status: "Confirmed", startMin: { $lt: endMin }, endMin: { $gt: startMin } };
  if (excludeId) q._id = { $ne: excludeId };
  return db.collection("bookings").findOne(q);
}

// GET /api/bookings/slots?studioId=&date=  (public) — confirmed slots to show in UI
router.get("/slots", wrap(async (req, res) => {
  const { studioId, date } = req.query;
  const db = await getDb();
  const slots = await db.collection("bookings")
    .find({ studioId, date, status: "Confirmed" }, { projection: { startTime: 1, endTime: 1 } })
    .sort({ startMin: 1 }).toArray();
  res.json(slots);
}));

// POST /api/bookings (private)
router.post("/", verifyToken, wrap(async (req, res) => {
  const { studioId, date, startTime, endTime, note } = req.body;
  const sid = toId(studioId);
  if (!sid) return res.status(400).json({ message: "Invalid studio" });
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date || "")) return res.status(400).json({ message: "Please choose a valid date" });
  const startMin = toMin(startTime);
  const endMin = toMin(endTime);
  if (Number.isNaN(startMin) || Number.isNaN(endMin)) return res.status(400).json({ message: "Please choose start and end time" });
  if (endMin <= startMin) return res.status(400).json({ message: "End time must be after start time" });
  if (date < new Date().toISOString().slice(0, 10)) return res.status(400).json({ message: "You cannot book a date in the past" });

  const db = await getDb();
  const studio = await db.collection("studios").findOne({ _id: sid });
  if (!studio) return res.status(404).json({ message: "Studio not found" });
  if (studio.ownerEmail === req.user.email) return res.status(400).json({ message: "You cannot book your own studio" });

  const clash = await findConflict(db, String(sid), date, startMin, endMin);
  if (clash) {
    return res.status(409).json({ message: `This slot overlaps with a confirmed booking (${clash.startTime} – ${clash.endTime}). Please pick another time.` });
  }

  const hours = (endMin - startMin) / 60;
  const doc = {
    studioId: String(sid),
    studioTitle: studio.title,
    studioImage: studio.image,
    studioLocation: studio.location,
    hostEmail: studio.ownerEmail,
    hostName: studio.ownerName,
    userEmail: req.user.email,
    userName: req.user.name,
    date, startTime, endTime, startMin, endMin, hours,
    hourlyRate: studio.hourlyRate,
    deposit: studio.deposit || 0,
    total: Math.round(hours * studio.hourlyRate * 100) / 100,
    note: String(note || "").slice(0, 300),
    status: "Pending",
    createdAt: new Date(),
  };
  const r = await db.collection("bookings").insertOne(doc);
  res.status(201).json({ success: true, insertedId: r.insertedId });
}));

// GET /api/bookings/mine (private)
router.get("/mine", verifyToken, wrap(async (req, res) => {
  const db = await getDb();
  res.json(await db.collection("bookings").find({ userEmail: req.user.email }).sort({ createdAt: -1 }).toArray());
}));

// GET /api/bookings/host (private) — requests for my studios
router.get("/host", verifyToken, wrap(async (req, res) => {
  const db = await getDb();
  res.json(await db.collection("bookings").find({ hostEmail: req.user.email }).sort({ createdAt: -1 }).toArray());
}));

// PATCH /api/bookings/:id/cancel (private) — creator cancels a Pending booking
router.patch("/:id/cancel", verifyToken, wrap(async (req, res) => {
  const _id = toId(req.params.id);
  if (!_id) return res.status(404).json({ message: "Booking not found" });
  const db = await getDb();
  const r = await db.collection("bookings").updateOne(
    { _id, userEmail: req.user.email, status: "Pending" },
    { $set: { status: "Cancelled", updatedAt: new Date() } }
  );
  if (!r.matchedCount) return res.status(400).json({ message: "Only your own pending bookings can be cancelled" });
  res.json({ success: true });
}));

// PATCH /api/bookings/:id/status (private) — host: Confirmed | Completed | Cancelled
router.patch("/:id/status", verifyToken, wrap(async (req, res) => {
  const _id = toId(req.params.id);
  const { status } = req.body;
  if (!_id) return res.status(404).json({ message: "Booking not found" });
  if (!["Confirmed", "Completed", "Cancelled"].includes(status)) return res.status(400).json({ message: "Invalid status" });
  const db = await getDb();
  const booking = await db.collection("bookings").findOne({ _id, hostEmail: req.user.email });
  if (!booking) return res.status(403).json({ message: "Only the studio host can update this booking" });
  if (status === "Confirmed") {
    if (booking.status !== "Pending") return res.status(400).json({ message: "Only pending bookings can be confirmed" });
    const clash = await findConflict(db, booking.studioId, booking.date, booking.startMin, booking.endMin, _id);
    if (clash) return res.status(409).json({ message: `Cannot confirm: overlaps with confirmed booking (${clash.startTime} – ${clash.endTime})` });
  }
  if (status === "Completed" && booking.status !== "Confirmed") return res.status(400).json({ message: "Only confirmed bookings can be completed" });
  await db.collection("bookings").updateOne({ _id }, { $set: { status, updatedAt: new Date() } });
  res.json({ success: true });
}));

// GET /api/bookings/stats (private) — dashboard numbers
router.get("/stats", verifyToken, wrap(async (req, res) => {
  const db = await getDb();
  const email = req.user.email;
  const [listings, myBookings, requests, earned] = await Promise.all([
    db.collection("studios").countDocuments({ ownerEmail: email }),
    db.collection("bookings").countDocuments({ userEmail: email }),
    db.collection("bookings").countDocuments({ hostEmail: email, status: "Pending" }),
    db.collection("bookings").aggregate([
      { $match: { hostEmail: email, status: { $in: ["Confirmed", "Completed"] } } },
      { $group: { _id: null, total: { $sum: "$total" } } },
    ]).toArray(),
  ]);
  res.json({ listings, myBookings, pendingRequests: requests, earnings: earned[0]?.total || 0 });
}));

export default router;
