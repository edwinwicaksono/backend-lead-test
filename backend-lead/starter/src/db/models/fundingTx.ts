import { DataTypes, Model, Sequelize } from 'sequelize';

export class FundingTx extends Model {
  public id!: string;
  public walletId!: string;
  public memberId!: string;
  public type!: 'DEPOSIT' | 'WITHDRAWAL';
  public status!: 'PENDING' | 'COMPLETED' | 'FAILED';
  public amount!: string;
  public turnoverMultiplier!: number;
  public pspRef!: string;
}

export function initFundingTx(sequelize: Sequelize): void {
  FundingTx.init(
    {
        id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
        walletId: { type: DataTypes.UUID, allowNull: false, field: 'wallet_id' },
        memberId: { type: DataTypes.UUID, allowNull: false, field: 'member_id' },
        type: { type: DataTypes.ENUM('DEPOSIT', 'WITHDRAWAL'), allowNull: false },
        status: { type: DataTypes.ENUM('PENDING', 'COMPLETED', 'FAILED'), allowNull: false },
        amount: { type: DataTypes.DECIMAL(18, 4), allowNull: false },
        turnoverMultiplier: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 1, field: 'turnover_multiplier' },
        pspRef: { type: DataTypes.STRING, defaultValue: DataTypes.UUIDV4, unique: true, field: 'psp_ref' },
    },
    { sequelize, tableName: 'funding_txs', underscored: true },
  );
}
