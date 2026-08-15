const { Router } = require('express');
const {
  getPublicServices,
  getPublicServiceBySlug,
  getAllServicesAdmin,
  getServiceByIdAdmin,
  createService,
  updateService,
  updateServiceStatus,
  deleteService,
  bulkCreateServices,
} = require('../controllers/serviceController');
const { authMiddleware } = require('../middleware/authMiddleware');

const router = Router();

router.get('/services', getPublicServices);
router.get('/services/:slug', getPublicServiceBySlug);

router.get('/admin/services', authMiddleware, getAllServicesAdmin);
router.post('/admin/services', authMiddleware, createService);
router.post('/admin/services/bulk', authMiddleware, bulkCreateServices);
router.get('/admin/services/:id', authMiddleware, getServiceByIdAdmin);
router.put('/admin/services/:id', authMiddleware, updateService);
router.patch('/admin/services/:id/status', authMiddleware, updateServiceStatus);
router.delete('/admin/services/:id', authMiddleware, deleteService);

module.exports = router;
