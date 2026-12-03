const express = require('express');
const router = express.Router();

const {
  getTodaysOrders,
  updateOrderStatus,
} = require('../../controllers/kichen/kitchenController');

// GET /api/kitchen/today
router.get('/today', getTodaysOrders);

// PATCH /api/kitchen/orders/:id/status
router.patch('/orders/:id/status', updateOrderStatus);

module.exports = router;