// tests/wallet-flow.test.ts
import request from 'supertest';
import { createApp } from '../src/app';
import { sequelize } from '../src/db/sequelize';

const app = createApp();

beforeAll(async () => {
  await sequelize.authenticate();
});

beforeEach(async () => {
  await sequelize.truncate({ cascade: true });
});

afterAll(async () => {
  await sequelize.close();
});

describe('Financial Safety & Concurrency Flow (Endpoint-Only)', () => {

  // Helper function to create a fresh member and get their IDs for each test
  async function setupMember(username: string) {
    const memberRes = await request(app).post('/members').send({ username });
    const memberId = memberRes.body.member.id;
    
    const walletRes = await request(app).get(`/members/${memberId}/wallet`);
    const walletId = walletRes.body.id;
    
    return { memberId, walletId };
  }

  describe('POST /psp/callbacks', () => {
    it('ensures concurrent duplicate callbacks do not double-credit', async () => {
      const { memberId } = await setupMember('alice_callbacks');

      // 1. Initialize a Deposit
      const depositRes = await request(app)
        .post('/deposits')
        .send({ memberId, amount: '100.00', turnoverMultiplier: 1 });
      
      expect(depositRes.status).toBe(201);
      const pspRef = depositRes.body.pspRef;

      // 2. Fire 5 identical callbacks concurrently
      const payload = { pspRef, status: 'completed', amount: '100.00' };
      const responses = await Promise.all([
        request(app).post('/psp/callbacks').send(payload),
        request(app).post('/psp/callbacks').send(payload),
        request(app).post('/psp/callbacks').send(payload),
        request(app).post('/psp/callbacks').send(payload),
        request(app).post('/psp/callbacks').send(payload),
      ]);

      // At least one should succeed (return 200)
      const successes = responses.filter(r => r.status === 200);

      if (successes.length === 0) {
        console.error("ALL CALLBACKS FAILED. Here is the response of the first one:");
        console.error(responses[0].status, responses[0].body);
      }
      
      expect(successes.length).toBeGreaterThan(0);

      // 3. Verify balance via endpoint (Should be exactly 100, not 500)
      const walletRes = await request(app).get(`/members/${memberId}/wallet`);
      expect(Number(walletRes.body.balance)).toBe(100.0);
    });
  });

  describe('POST /wallets/:walletId/wagers', () => {
    it('prevents concurrent wagers from overdrawing a wallet balance', async () => {
      const { memberId, walletId } = await setupMember('bob_wagers');

      // 1. Fund the wallet with exactly 50.00
      const depositRes = await request(app).post('/deposits').send({ memberId, amount: '50.00' });
      await request(app).post('/psp/callbacks').send({ pspRef: depositRes.body.pspRef, status: 'completed', amount: '50.00' });

      // 2. Fire 3 concurrent wagers of 30.00 (Total demand: 90.00, Available: 50.00)
      const wagerPayload = { amount: '30.00' };
      const responses = await Promise.all([
        request(app).post(`/wallets/${walletId}/wagers`).send(wagerPayload),
        request(app).post(`/wallets/${walletId}/wagers`).send(wagerPayload),
        request(app).post(`/wallets/${walletId}/wagers`).send(wagerPayload),
      ]);

      // 3. Assert HTTP status codes
      const successes = responses.filter(r => r.status === 201);
      const failures = responses.filter(r => r.status === 422); // Insufficient funds

      expect(successes.length).toBe(1); 
      expect(failures.length).toBe(2); 

      // 4. Verify the final balance is 20.00 (50.00 - 30.00)
      const walletRes = await request(app).get(`/members/${memberId}/wallet`);
      expect(Number(walletRes.body.balance)).toBe(20.0);
    });
  });

  describe('POST /withdrawals (Turnover Lock)', () => {
    it('blocks withdrawals if turnover is unmet, and allows them once met', async () => {
      const { memberId, walletId } = await setupMember('charlie_turnover');

      // 1. Fund wallet with 100.00 and a turnover multiplier of 1 (Requires 100.00 wagered)
      const dep1 = await request(app).post('/deposits').send({ memberId, amount: '100.00', turnoverMultiplier: 1 });
      await request(app).post('/psp/callbacks').send({ pspRef: dep1.body.pspRef, status: 'completed', amount: '100.00' });

      // 2. Attempt early withdrawal -> Expect 422 with outstanding turnover
      const blockedRes = await request(app)
        .post('/withdrawals')
        .send({ memberId, amount: '50.00' });
        
      expect(blockedRes.status).toBe(422);
      expect(Number(blockedRes.body.outstandingTurnover)).toBe(100.0);

      // 3. Place a wager of 100.00 to satisfy the turnover rule (Balance becomes 0.00)
      const wagerRes = await request(app)
        .post(`/wallets/${walletId}/wagers`)
        .send({ amount: '100.00' });
      expect(wagerRes.status).toBe(201);

      // 4. Fund the wallet again to have balance to withdraw. 
      // We pass turnoverMultiplier: 0 so we don't add NEW turnover locks!
      const dep2 = await request(app).post('/deposits').send({ memberId, amount: '50.00', turnoverMultiplier: 0 });
      await request(app).post('/psp/callbacks').send({ pspRef: dep2.body.pspRef, status: 'completed', amount: '50.00' });

      // 5. Attempt withdrawal again -> Expect 201 Success
      const allowedRes = await request(app)
        .post('/withdrawals')
        .send({ memberId, amount: '50.00' });
        
      expect(allowedRes.status).toBe(201);
      expect(allowedRes.body.status).toBe('PENDING'); 
    });
  });
});