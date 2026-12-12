import express from 'express';
import {
  updateProfile,
  updatePassword,
  updateSettings,
  getPaymentMethods,
  addPaymentMethod,
  setDefaultPaymentMethod,
  deletePaymentMethod,
} from '../controllers/accountController.js';
import { protect } from '../middleware/authMiddleware.js';

const router = express.Router();

router.use(protect);

router.put('/profile', updateProfile);
router.put('/password', updatePassword);
router.put('/settings', updateSettings);
router.get('/payment-methods', getPaymentMethods);
router.post('/payment-methods', addPaymentMethod);
router.put('/payment-methods/:methodId/default', setDefaultPaymentMethod);
router.delete('/payment-methods/:methodId', deletePaymentMethod);

export default router;
