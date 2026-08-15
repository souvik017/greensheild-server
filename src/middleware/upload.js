const multer = require('multer');

const ALLOWED_MIME = ['image/jpeg', 'image/png'];
const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5MB

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_FILE_SIZE },
  fileFilter: (req, file, cb) => {
    if (ALLOWED_MIME.includes(file.mimetype)) {
      cb(null, true);
    } else {
      const error = new Error('Only JPG, JPEG or PNG images are allowed');
      error.statusCode = 400;
      cb(error);
    }
  },
});

module.exports = { upload };
