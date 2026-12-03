const jwt = require("jsonwebtoken");

const verifyAdmin = (req, res, next) => {
  try {
    // Header থেকে টোকেন নেওয়া: "Bearer <token>"
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return res.status(401).json({ message: "Unauthorized: Token missing" });
    }

    const token = authHeader.split(" ")[1];
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    // Role চেক করা
    if (decoded.role !== "ADMIN") {
      return res.status(403).json({ message: "Forbidden: Admin access only" });
    }

    req.user = decoded; // পরের controller-এ ব্যবহারের জন্য
    next();
  } catch (error) {
    return res.status(401).json({ message: "Invalid or expired token" });
  }
};

module.exports = { verifyAdmin };