const express = require('express');
const router = express.Router();
const orderController = require('../controllers/orderController');
const billController = require('../controllers/billController');

router.post('/', orderController.placeOrder);

router.get('/', orderController.getOrders);
router.get('/active', orderController.getActiveOrders);
router.get('/active/:tableId', orderController.getActiveCustomerOrder);
router.get('/total-sales', orderController.getAllOrders);
router.get('/bill/:tableId', billController.getCustomerBill);

router.patch('/:id/items', orderController.updateOrderItems);
router.delete('/:orderId/items/:itemId', orderController.removeItemFromOrder);
router.patch('/:id/status', orderController.updateOrderStatus);
router.patch('/:id/cancel', orderController.cancelOrder);

module.exports = router;