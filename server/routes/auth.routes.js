import { Router } from 'express';
import { getCurrentUser } from '../controllers/auth.controller.js';
import { requireAuth } from '../middleware/requireAuth.js';

const router = Router();

router.get('/api/auth/me', requireAuth, getCurrentUser);

export default router;
