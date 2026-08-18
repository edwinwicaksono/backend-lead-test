import { sequelize } from '../db/sequelize';
import { Wallet } from '../db/models';
import { FundingTx } from '../db/models';
import { WalletTx } from '../db/models';
import { dec } from '../lib/money';

export class PspService {
  static async processCallback(pspRef: string, status: string, callbackAmount?: string) {
    return await sequelize.transaction(async (t) => {
      // Lock funding row to prevent concurrent webhook processing
      const fundingTx = await FundingTx.findOne({
        where: { pspRef },
        lock: t.LOCK.UPDATE,
        transaction: t,
      });

      if (!fundingTx) throw new Error('UNKNOWN_REF');
      if (fundingTx.status !== 'PENDING') return { message: 'Already processed', status: fundingTx.status };

      if (status === 'failed') {
        await fundingTx.update({ status: 'FAILED' }, { transaction: t });
        return { message: 'Marked as failed', status: 'FAILED' };
      }

      if (status === 'completed') {
        const actualAmount = dec(callbackAmount || fundingTx.amount);
        const addedTurnover = actualAmount.multipliedBy(fundingTx.turnoverMultiplier);

        // Lock wallet to prevent race conditions during balance update
        const wallet = await Wallet.findByPk(fundingTx.walletId, {
          lock: t.LOCK.UPDATE,
          transaction: t,
        });

        if (!wallet) throw new Error('WALLET_NOT_FOUND');

        const newBalance = dec(wallet.balance).plus(actualAmount);
        const newRequiredTurnover = dec(wallet.requiredTurnover).plus(addedTurnover);

        await wallet.update({
          balance: dec(newBalance),
          requiredTurnover: dec(newRequiredTurnover).toFixed(4)
        }, { transaction: t });

        // Immutable ledger record
        await WalletTx.create({
          walletId: wallet.id,
          type: 'CREDIT',
          amount: actualAmount.toFixed(4),
          balanceAfter: newBalance.toFixed(4),
          referenceId: fundingTx.id,
          description: `PSP Deposit: ${pspRef}`,
        }, { transaction: t });

        await fundingTx.update({ status: 'COMPLETED', amount: actualAmount.toFixed(4) }, { transaction: t });
        return { message: 'Success', status: 'COMPLETED' };
      }
      throw new Error('INVALID_STATUS');
    });
  }
}