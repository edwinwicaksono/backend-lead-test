import { sequelize } from '../sequelize';
import { FundingTx, initFundingTx } from './fundingTx';
import { Member, initMember } from './member';
import { Wallet, initWallet } from './wallet';
import { WalletTx,initWalletTx } from './walletTx';

initMember(sequelize);
initWallet(sequelize);
initWalletTx(sequelize);
initFundingTx(sequelize);

Member.hasOne(Wallet, { foreignKey: 'memberId', as: 'wallet' });
Wallet.belongsTo(Member, { foreignKey: 'memberId', as: 'member' });

export { Member, Wallet, WalletTx, FundingTx };
