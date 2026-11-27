import express from 'express';
import {
  getBudgets,
  upsertBudget,
  deleteBudget,
} from '../controllers/budgetController.js';
import { protect } from '../middleware/auth.js';

const router = express.Router();

router.use(protect);

router.route('/').get(getBudgets).post(upsertBudget);
router.delete('/:id', deleteBudget);

export default router;
