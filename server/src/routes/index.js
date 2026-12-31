import { Router } from 'express';
import * as auth from '../controllers/authController.js';
import * as tx from '../controllers/transactionController.js';
import { requireAuth } from '../middleware/authMiddleware.js';
import { getSummary } from '../services/dashboardService.js';
import { handle } from '../utils/http.js';

const router = Router();
router.post('/auth/register', auth.register);
router.post('/auth/login', auth.login);

router.get('/auth/me', requireAuth, auth.me);
router.route('/transactions').all(requireAuth).get(tx.list).post(tx.create);
router.route('/transactions/:id').all(requireAuth).put(tx.update).delete(tx.remove);
router.get(
  '/dashboard',
  requireAuth,
  handle(async (req, res) => res.json({ success: true, data: await getSummary(req.user.businessId) }))
);

export default router;
