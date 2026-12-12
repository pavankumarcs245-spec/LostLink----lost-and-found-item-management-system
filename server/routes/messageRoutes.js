import express from 'express';
import {
  sendContactMessage,
  getMyMessages,
  getReportMessages,
  replyToMessage,
} from '../controllers/messageController.js';
import { protect } from '../middleware/authMiddleware.js';

const router = express.Router();

router.use(protect);

router.post('/', sendContactMessage);
router.get('/mine', getMyMessages);
router.get('/report/:reportId', getReportMessages);
router.patch('/:id/reply', replyToMessage);

export default router;
