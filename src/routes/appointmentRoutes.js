const { Router } = require('express');
const {
  getAppointments,
  getAppointmentById,
  updateAppointment,
  updateAppointmentStatus,
  deleteAppointment,
} = require('../controllers/appointmentController');
const { authMiddleware } = require('../middleware/authMiddleware');

const router = Router();

router.get('/admin/appointments', authMiddleware, getAppointments);
router.get('/admin/appointments/:id', authMiddleware, getAppointmentById);
router.patch('/admin/appointments/:id', authMiddleware, updateAppointment);
router.patch('/admin/appointments/:id/status', authMiddleware, updateAppointmentStatus);
router.delete('/admin/appointments/:id', authMiddleware, deleteAppointment);

module.exports = router;
