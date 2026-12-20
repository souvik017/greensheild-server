const { Router } = require('express');
const { authMiddleware } = require('../middleware/authMiddleware');
const {
  getCompanies, updateCompanyProfile, getCustomers, getQuotations, createQuotation, deleteQuotation,
  updateQuotationStatus, updateQuotationDocument,
  getInventory, createInventoryItem, updateInventoryItem, addInventoryMovement,
  createExpense, getExpenses, updateExpense, deleteExpense,
} = require('../controllers/businessController');

const router = Router();
router.get('/admin/companies', authMiddleware, getCompanies);
router.patch('/admin/companies/:id', authMiddleware, updateCompanyProfile);
router.get('/admin/customers', authMiddleware, getCustomers);
router.get('/admin/quotations', authMiddleware, getQuotations);
router.post('/admin/quotations', authMiddleware, createQuotation);
router.patch('/admin/quotations/:id/status', authMiddleware, updateQuotationStatus);
router.patch('/admin/quotations/:id/document', authMiddleware, updateQuotationDocument);
router.delete('/admin/quotations/:id', authMiddleware, deleteQuotation);
router.get('/admin/inventory', authMiddleware, getInventory);
router.post('/admin/inventory', authMiddleware, createInventoryItem);
router.patch('/admin/inventory/:id', authMiddleware, updateInventoryItem);
router.post('/admin/inventory/:id/movements', authMiddleware, addInventoryMovement);
router.get('/admin/expenses', authMiddleware, getExpenses);
router.post('/admin/expenses', authMiddleware, createExpense);
router.patch('/admin/expenses/:id', authMiddleware, updateExpense);
router.delete('/admin/expenses/:id', authMiddleware, deleteExpense);

module.exports = router;
