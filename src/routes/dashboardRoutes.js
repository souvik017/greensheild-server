const { Router } = require('express');
const { getStats, getAppointmentsForDay } = require('../controllers/dashboardController');
const { authMiddleware } = require('../middleware/authMiddleware');

const router = Router();

router.get('/admin/dashboard/stats', authMiddleware, getStats);
router.get('/admin/dashboard/appointments', authMiddleware, getAppointmentsForDay);

module.exports = router;
