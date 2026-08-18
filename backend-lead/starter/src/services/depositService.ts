// src/services/deposit.service.ts
import { Wallet, FundingTx } from '../db/models';
import { dec } from '../lib/money';

export class DepositService {
  static async createDeposit(memberId: string, amount: string, turnoverMultiplier: number = 1) {
    if (!Number.isInteger(turnoverMultiplier) || turnoverMultiplier < 0) throw new Error('INVALID_MULTIPLIER');

    const wallet = await Wallet.findOne({ where: { memberId } });
    if (!wallet) throw new Error('WALLET_NOT_FOUND');

    const depositAmount = dec(amount);

    // Create a pending transaction. No money moves yet.
    const fundingTx = await FundingTx.create({
      walletId: wallet.id,
      memberId,
      type: 'DEPOSIT',
      status: 'PENDING',
      amount: depositAmount.toFixed(4), 
      turnoverMultiplier
    });

    return { id: fundingTx.id, pspRef: fundingTx.pspRef, status: fundingTx.status };
  }
}