import { sequelize } from '../db/sequelize';
import { FundingTx } from '../db/models';
import { Wallet } from '../db/models';
import { WalletTx } from '../db/models';
import { dec } from '../lib/money';

export class WithdrawalService {
  static async createWithdrawal(memberId: string, amount: string) {
    const withdrawAmount = dec(amount);

    return await sequelize.transaction(async (t) => {
      const wallet = await Wallet.findOne({
        where: { memberId },
        lock: t.LOCK.UPDATE,
        transaction: t,
      });

      if (!wallet) throw new Error('WALLET_NOT_FOUND');

      // Turnover business rule
      const accrued = dec(wallet.accruedTurnover);
      const required = dec(wallet.requiredTurnover);
      
      if (accrued.lt(required)) {
        const outstanding = required.minus(accrued);
        throw new Error(`TURNOVER_LOCKED:${outstanding.toFixed(4)}`);
      }

      const currentBalance = dec(wallet.balance);
      if (currentBalance.lt(withdrawAmount)) throw new Error('INSUFFICIENT_FUNDS');

      // Immediate debit
      const newBalance = currentBalance.minus(withdrawAmount);
      await wallet.update({ balance: newBalance.toFixed(4) }, { transaction: t });

      const {id: fundingId} = await FundingTx.create({
        walletId: wallet.id,
        memberId,
        type: 'WITHDRAWAL',
        status: 'PENDING',
        amount: withdrawAmount.toFixed(4),
      }, { transaction: t });

      await WalletTx.create({
        walletId: wallet.id,
        type: 'DEBIT',
        amount: withdrawAmount.toFixed(4),
        balanceAfter: newBalance.toFixed(4),
        referenceId: fundingId,
        description: 'Withdrawal Hold',
      }, { transaction: t });

      return { id: fundingId, status: 'PENDING' };
    });
  }
}