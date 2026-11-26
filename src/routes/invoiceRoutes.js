const { Router } = require('express');
const {
  createInvoice,
  createInvoiceForCustomer,
  getInvoices,
  getInvoiceById,
  deleteInvoice,
  updateInvoicePaymentStatus,
} = require('../controllers/invoiceController');
const { authMiddleware } = require('../middleware/authMiddleware');

const router = Router();

router.post('/admin/appointments/:id/invoice', authMiddleware, createInvoice);
router.post('/admin/invoices', authMiddleware, createInvoiceForCustomer);
router.get('/admin/invoices', authMiddleware, getInvoices);
router.get('/admin/invoices/:id', authMiddleware, getInvoiceById);
router.patch('/admin/invoices/:id/payment-status', authMiddleware, updateInvoicePaymentStatus);
router.delete('/admin/invoices/:id', authMiddleware, deleteInvoice);

module.exports = router;
