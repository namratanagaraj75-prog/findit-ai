import { Router } from 'express';
import {
  createFoundReport,
  createLostReport,
  getPublicReports,
} from '../controllers/report.controller.js';
import { requireAuth } from '../middleware/requireAuth.js';

const router = Router();

router.get('/api/reports', getPublicReports);
router.post('/api/reports/lost', requireAuth, createLostReport);
router.post('/api/reports/found', requireAuth, createFoundReport);

export default router;
