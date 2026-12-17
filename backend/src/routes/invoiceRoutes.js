const express = require('express');
const { getInvoices, getInvoiceById } = require('../controllers/invoiceController');

const router = express.Router();

// login middleware thakle: router.use(protect);
router.get('/', getInvoices);
router.get('/:id', getInvoiceById);

module.exports = router;