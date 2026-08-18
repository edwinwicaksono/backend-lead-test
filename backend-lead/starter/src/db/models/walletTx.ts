import { DataTypes, Model, Sequelize } from 'sequelize';

export class WalletTx extends Model {
  public id!: string;
  public walletId!: string;
  public type!: 'CREDIT' | 'DEBIT';
  public amount!: string;
  public balanceAfter!: string;
  public referenceId!: string;
  public description!: string;
}

export function initWalletTx(sequelize: Sequelize): void {
  WalletTx.init(
    {
      id: { type: DataTypes.UUID,defaultValue: DataTypes.UUIDV4, primaryKey: true },
      walletId: { type: DataTypes.UUID, allowNull: false, field: 'wallet_id' },
      type: { type: DataTypes.ENUM('CREDIT', 'DEBIT'), allowNull: false },
      amount: { type: DataTypes.DECIMAL(18, 4), allowNull: false },
      balanceAfter: { type: DataTypes.DECIMAL(18, 4), allowNull: false, field: 'balance_after' },
      referenceId: { type: DataTypes.UUID,defaultValue: DataTypes.UUIDV4, field: 'reference_id' },
      description: { type: DataTypes.STRING },
    },
    { sequelize, tableName: 'wallet_txs', underscored: true },
  );
}
