const { Router } = require('express');
const {
  createEnquiry,
  getEnquiries,
  getEnquiryById,
  updateEnquiryStatus,
  confirmEnquiry,
  deleteEnquiry,
} = require('../controllers/enquiryController');
const { authMiddleware } = require('../middleware/authMiddleware');
const { enquiryRateLimiter } = require('../middleware/rateLimiter');

const router = Router();

router.post('/enquiries', enquiryRateLimiter, createEnquiry);

router.get('/admin/enquiries', authMiddleware, getEnquiries);
router.get('/admin/enquiries/:id', authMiddleware, getEnquiryById);
router.patch('/admin/enquiries/:id/status', authMiddleware, updateEnquiryStatus);
router.post('/admin/enquiries/:id/confirm', authMiddleware, confirmEnquiry);
router.delete('/admin/enquiries/:id', authMiddleware, deleteEnquiry);

module.exports = router;
