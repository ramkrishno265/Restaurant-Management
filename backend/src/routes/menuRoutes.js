const express = require('express');
const router = express.Router();
const {
  getMenu,
  createMenuItem,
  updateMenuItem,
  toggleAvailability,
  deleteMenuItem,
} = require('../controllers/menuController');

const { verifyAdmin } = require('../middleware/authMiddleware');

// ✅ কাস্টমার ও সবার জন্য মেনু দেখার রাউট (Public)
router.get('/', getMenu);

// 🔒 এরপরের সব রাউটে শুধু Admin অ্যাক্সেস পাবে
router.post('/items', verifyAdmin, createMenuItem);
router.put('/items/:id', verifyAdmin, updateMenuItem);
router.patch('/items/:id/toggle', verifyAdmin, toggleAvailability);
router.delete('/items/:id', verifyAdmin, deleteMenuItem);

module.exports = router;