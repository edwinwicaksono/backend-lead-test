import { DataTypes, Model, Sequelize } from 'sequelize';

export class Wallet extends Model {
  declare id: string;
  declare memberId: string;
  // DECIMAL comes back from the pg driver as a string. Keep it that way; see src/lib/money.ts.
  declare balance: string;
  public requiredTurnover!: string; // Added
  public accruedTurnover!: string;  // Added
}

export function initWallet(sequelize: Sequelize): void {
  Wallet.init(
    {
      id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
      memberId: { type: DataTypes.UUID, allowNull: false },
      balance: { type: DataTypes.DECIMAL(36, 18), allowNull: false, defaultValue: '0' },
      requiredTurnover: { type: DataTypes.DECIMAL(18, 4), allowNull: false, defaultValue: '0.0000', field: 'required_turnover' },
      accruedTurnover: { type: DataTypes.DECIMAL(18, 4), allowNull: false, defaultValue: '0.0000', field: 'accrued_turnover' },
    },
    { sequelize, tableName: 'wallets', underscored: true },
  );
}
