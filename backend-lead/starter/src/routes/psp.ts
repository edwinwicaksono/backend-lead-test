import { Router, Request, Response } from 'express';
import { PspService } from '../services/pspService';

export const pspRouter = Router();

pspRouter.post('/callbacks', async (req: Request, res: Response) => {
  try {
    const { pspRef, status, amount } = req.body;
    const result = await PspService.processCallback(pspRef, status, amount);
    return res.status(200).json(result);
  } catch (error: any) {
    console.error('\n[PSP Route Error]:', error);
    if (error.message === 'UNKNOWN_REF') return res.status(404).json({ error: 'Unknown pspRef' });
    return res.status(500).json({ error: 'Server Error' });
  }
});