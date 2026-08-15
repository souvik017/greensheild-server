const { Router } = require('express');
const { authMiddleware } = require('../middleware/authMiddleware');
const { upload } = require('../middleware/upload');
const { uploadServiceImage } = require('../controllers/uploadController');

const router = Router();

router.post('/admin/upload', authMiddleware, upload.single('image'), uploadServiceImage);

module.exports = router;
