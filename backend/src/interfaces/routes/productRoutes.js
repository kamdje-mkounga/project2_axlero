const fs = require('fs');
const path = require('path');
const express = require('express');
const multer = require('multer');
const router = express.Router();
const productController = require('../controllers/ProductController');
const { verifyToken, requireRole } = require('../middleware/authMiddleware');

// Ensure uploads directory exists at project root
const uploadDir = path.join(__dirname, '../../../uploads');
if (!fs.existsSync(uploadDir)) {
    fs.mkdirSync(uploadDir, { recursive: true });
}

// Configure Multer disk storage
const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        cb(null, uploadDir);
    },
    filename: (req, file, cb) => {
        const uniqueSuffix = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
        const ext = path.extname(file.originalname);
        cb(null, `product-${uniqueSuffix}${ext}`);
    },
});

const fileFilter = (req, file, cb) => {
    if (file.mimetype && file.mimetype.startsWith('image/')) {
        cb(null, true);
    } else {
        cb(new Error('Only image files are allowed.'), false);
    }
};

const upload = multer({
    storage,
    fileFilter,
    limits: { fileSize: 5 * 1024 * 1024 }, // 5MB max
});

router.get('/', (req, res) => productController.getProducts(req, res));
router.get('/:id', (req, res) => productController.getProduct(req, res));

// Protected Vendor routes (Requires JWT + Vendor Role)
router.post(
    '/',
    verifyToken,
    requireRole('vendor'),
    upload.single('image'),
    (req, res) => productController.create(req, res)
);

router.put(
    '/:id',
    verifyToken,
    requireRole('vendor'),
    upload.single('image'),
    (req, res) => productController.update(req, res)
);

router.delete('/:id', verifyToken, requireRole('vendor'), (req, res) => productController.remove(req, res));

module.exports = router;