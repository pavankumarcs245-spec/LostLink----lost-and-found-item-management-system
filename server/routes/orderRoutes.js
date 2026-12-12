import express from 'express';
import { checkoutCart, getMyOrders } from '../controllers/orderController.js';
import { protect } from '../middleware/authMiddleware.js';

const router = express.Router();

router.use(protect);

router.get('/', getMyOrders);
router.post('/', checkoutCart);

export default router;
