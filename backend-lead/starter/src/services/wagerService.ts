import { sequelize } from '../db/sequelize';
import { Wallet } from '../db/models';
import { WalletTx } from '../db/models';
import { dec } from '../lib/money';

export class WagerService {
  static async placeWager(walletId: string, amount: string) {
    const wagerAmount = dec(amount);

    return await sequelize.transaction(async (t) => {
      // Lock wallet against concurrent wagers overdrawing balance
      const wallet = await Wallet.findByPk(walletId, {
        lock: t.LOCK.UPDATE,
        transaction: t,
      });

      if (!wallet) throw new Error('WALLET_NOT_FOUND');

      const currentBalance = dec(wallet.balance);
      if (currentBalance.lt(wagerAmount)) throw new Error('INSUFFICIENT_FUNDS');

      const newBalance = currentBalance.minus(wagerAmount);
      const newAccruedTurnover = dec(wallet.accruedTurnover).plus(wagerAmount);

      await wallet.update({
        balance: dec(newBalance).toFixed(4),
        accruedTurnover: dec(newAccruedTurnover).toFixed(4),
      }, { transaction: t });
      
      const result = await WalletTx.create({
        walletId: wallet.id,
        type: 'DEBIT',
        amount: wagerAmount.toFixed(4),
        balanceAfter: newBalance.toFixed(4),
        description: 'Wager',
      }, { transaction: t });

      return { result.id, balance: newBalance.toFixed(4) };
    });
  }
}