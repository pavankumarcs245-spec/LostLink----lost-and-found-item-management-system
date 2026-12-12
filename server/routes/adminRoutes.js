import express from 'express';
import {
  getAdminOverview,
  getAdminUsers,
  updateAdminUser,
  deleteAdminUser,
  getAdminReports,
  updateAdminReportStatus,
  deleteAdminReport,
} from '../controllers/adminController.js';
import { protect, adminOnly } from '../middleware/authMiddleware.js';

const router = express.Router();

router.use(protect, adminOnly);

router.get('/overview', getAdminOverview);
router.get('/users', getAdminUsers);
router.patch('/users/:id', updateAdminUser);
router.delete('/users/:id', deleteAdminUser);
router.get('/reports', getAdminReports);
router.patch('/reports/:id/status', updateAdminReportStatus);
router.delete('/reports/:id', deleteAdminReport);

export default router;
