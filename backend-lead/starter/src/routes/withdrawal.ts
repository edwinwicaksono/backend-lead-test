import { Router, Request, Response } from 'express';
import { WithdrawalService } from '../services/withdrawalService';

export const withdrawalRouter = Router();

withdrawalRouter.post('/', async (req: Request, res: Response) => {
  try {
    const result = await WithdrawalService.createWithdrawal(req.body.memberId, req.body.amount);
    return res.status(201).json(result);
  } catch (error: any) {
    if (error.message.startsWith('TURNOVER_LOCKED:')) {
      const outstanding = error.message.split(':')[1];
      return res.status(422).json({ error: 'Turnover rule', outstandingTurnover: outstanding });
    }
    if (error.message === 'INSUFFICIENT_FUNDS') return res.status(422).json({ error: 'Insufficient funds' });
    return res.status(500).json({ error: 'Server Error' });
  }
});