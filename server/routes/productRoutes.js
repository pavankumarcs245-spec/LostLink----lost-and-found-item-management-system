import express from 'express';
import {
  getProducts,
  getMyProducts,
  getProductById,
  createProduct,
  updateProduct,
  deleteProduct,
} from '../controllers/productController.js';
import { protect } from '../middleware/authMiddleware.js';
import { uploadImage } from '../middleware/uploadMiddleware.js';

const router = express.Router();

router.get('/', protect, getProducts);
router.get('/mine', protect, getMyProducts);
router.get('/:id', protect, getProductById);
router.post('/', protect, uploadImage.single('image'), createProduct);
router.put('/:id', protect, uploadImage.single('image'), updateProduct);
router.delete('/:id', protect, deleteProduct);

export default router;
