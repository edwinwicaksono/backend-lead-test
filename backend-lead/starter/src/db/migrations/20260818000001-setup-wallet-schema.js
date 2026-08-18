// src/db/migrations/20260818000001-setup-wallet-schema.js

module.exports = {
  up: async (queryInterface, Sequelize) => {
    // 1. Add turnover tracking columns to existing wallets table
    await queryInterface.addColumn('wallets', 'required_turnover', {
      type: Sequelize.DECIMAL(18, 4),
      allowNull: false,
      defaultValue: '0.0000',
    });
    
    await queryInterface.addColumn('wallets', 'accrued_turnover', {
      type: Sequelize.DECIMAL(18, 4),
      allowNull: false,
      defaultValue: '0.0000',
    });

    // 2. Create the funding transactions table (Deposits / Withdrawals)
    await queryInterface.createTable('funding_txs', {
      id: { type: Sequelize.UUID, primaryKey: true },
      wallet_id: { type: Sequelize.UUID, allowNull: false },
      member_id: { type: Sequelize.UUID, allowNull: false },
      type: { type: Sequelize.ENUM('DEPOSIT', 'WITHDRAWAL'), allowNull: false },
      status: { type: Sequelize.ENUM('PENDING', 'COMPLETED', 'FAILED'), allowNull: false },
      amount: { type: Sequelize.DECIMAL(18, 4), allowNull: false },
      turnover_multiplier: { type: Sequelize.INTEGER, allowNull: false, defaultValue: 1 },
      psp_ref: { type: Sequelize.STRING, unique: true }, // Unique constraint prevents duplicate PSP refs
      created_at: { type: Sequelize.DATE, allowNull: false },
      updated_at: { type: Sequelize.DATE, allowNull: false },
    });

    // 3. Create the append-only ledger table
    await queryInterface.createTable('wallet_txs', {
      id: { type: Sequelize.UUID, primaryKey: true },
      wallet_id: { type: Sequelize.UUID, allowNull: false },
      type: { type: Sequelize.ENUM('CREDIT', 'DEBIT'), allowNull: false },
      amount: { type: Sequelize.DECIMAL(18, 4), allowNull: false },
      balance_after: { type: Sequelize.DECIMAL(18, 4), allowNull: false },
      reference_id: { type: Sequelize.UUID }, // Ties back to funding_txs or wager IDs
      description: { type: Sequelize.STRING },
      created_at: { type: Sequelize.DATE, allowNull: false },
    });
  },

  down: async (queryInterface) => {
    await queryInterface.dropTable('wallet_txs');
    await queryInterface.dropTable('funding_txs');
    await queryInterface.removeColumn('wallets', 'required_turnover');
    await queryInterface.removeColumn('wallets', 'accrued_turnover');
  }
};