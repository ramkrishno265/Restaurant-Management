const express = require('express');
const router = express.Router();
const {
  getTables,
  createTable,
  deleteTable,
  occupyTable,
  clearTable,
  verifySession,
} = require('../controllers/tableController');
const billController = require('../controllers/billController');
const { payTable } = require('../controllers/invoiceController'); // নতুন

// ১. অ্যাডমিন প্যানেলের রাউটসমূহ (Get, Create, Delete)
router.get('/', getTables);
router.post('/', createTable);
router.delete('/:id', deleteTable);

// ২. কাস্টমার ও টেবিল ম্যানেজমেন্ট রাউটসমূহ (Occupy, Verify & Clear)
router.post('/:tableNumber/occupy', occupyTable);
router.get('/:tableId/verify', verifySession);
router.patch('/:id/clear', clearTable);

router.get('/:id/bill', billController.getAdminTableBill);
router.patch('/:id/pay', payTable); // আগে ছিল billController.payTableBill

module.exports = router;