const { Router } = require('express');
const {
  createInvoice,
  getInvoices,
  getInvoiceById,
  deleteInvoice,
} = require('../controllers/invoiceController');
const { authMiddleware } = require('../middleware/authMiddleware');

const router = Router();

router.post('/admin/appointments/:id/invoice', authMiddleware, createInvoice);
router.get('/admin/invoices', authMiddleware, getInvoices);
router.get('/admin/invoices/:id', authMiddleware, getInvoiceById);
router.delete('/admin/invoices/:id', authMiddleware, deleteInvoice);

module.exports = router;
