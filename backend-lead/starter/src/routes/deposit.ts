// src/routes/deposit.routes.ts
import { Router, Request, Response } from 'express';
import { DepositService } from '../services/depositService';

const router = Router();

router.post('/', async (req: Request, res: Response) => {
  try {
    const { memberId, amount, turnoverMultiplier } = req.body;
    const result = await DepositService.createDeposit(memberId, amount, turnoverMultiplier);
    return res.status(201).json(result);
  } catch (error: any) {
    if (error.message === 'INVALID_AMOUNT') return res.status(400).json({ error: 'Positive decimal required' });
    if (error.message === 'INVALID_MULTIPLIER') return res.status(400).json({ error: 'Multiplier must be integer >= 0' });
    return res.status(500).json({ error: 'Server Error' });
  }
});

export default router;