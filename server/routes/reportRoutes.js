import express from 'express';
import {
  getPublicSummary,
  getDashboardStats,
  getReports,
  getMyReports,
  getReportById,
  createReport,
  updateReport,
  submitClaim,
  resolveClaim,
  markReportStatus,
  deleteReport,
} from '../controllers/reportController.js';
import { protect } from '../middleware/authMiddleware.js';
import { uploadImage } from '../middleware/uploadMiddleware.js';

const router = express.Router();

// Public landing page summary (safe counts & non-PII previews)
router.get('/public-summary', getPublicSummary);

router.use(protect);

router.get('/dashboard', getDashboardStats);
router.get('/mine', getMyReports);
router.get('/', getReports);
router.post('/', uploadImage.single('image'), createReport);
router.get('/:id', getReportById);
router.put('/:id', uploadImage.single('image'), updateReport);
router.patch('/:id/status', markReportStatus);
router.post('/:id/claims', submitClaim);
router.put('/:id/claims/:claimId', resolveClaim);
router.delete('/:id', deleteReport);

export default router;
