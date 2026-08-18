import { Router, Request, Response } from 'express';
import { WagerService } from '../services/wagerService';

export const wagerRouter = Router();

wagerRouter.post('/:walletId/wagers', async (req: Request, res: Response) => {
  try {
    const result = await WagerService.placeWager(req.params.walletId, req.body.amount);
    return res.status(201).json(result);
  } catch (error: any) {
    if (error.message === 'INSUFFICIENT_FUNDS') return res.status(422).json({ error: 'Insufficient balance' });
    return res.status(500).json({ error: 'Server Error' });
  }
});