import { protect } from "../../middleware/authMiddleware.js";

const adminOnly = (req, res, next) =>
  req.user?.role === "ADMIN" ? next() : res.status(403).json({ message: "অনুমতি নেই" });

export const admin = [protect, adminOnly];