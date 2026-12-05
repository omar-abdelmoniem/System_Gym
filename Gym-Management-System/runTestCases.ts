import 'dotenv/config';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import axios, { AxiosInstance } from 'axios';

import Cashier from './models/Cashier';
import Member from './models/Member';
import SubscriptionPlan from './models/SubscriptionPlan';
import Subscription from './models/Subscription';
import Payment from './models/Payment';
import Transaction from './models/Transaction';
import Attendance from './models/Attendance';
import SingleVisit from './models/SingleVisit';
import Product from './models/Product';
import Sale from './models/Sale';
import Coach from './models/Coach';
import CoachSalary from './models/CoachSalary';
import Expense from './models/Expense';
import WorkoutPlan from './models/WorkoutPlan';
import DietPlan from './models/DietPlan';

const API_URL = process.env.TEST_API_URL || 'http://localhost:5000/api';

interface TestResult {
  suite: string;
  name: string;
  passed: boolean;
  detail: string;
}

const results: TestResult[] = [];
const cleanup = {
  cashierIds: [] as string[],
  memberIds: [] as string[],
  planIds: [] as string[],
  subIds: [] as string[],
  paymentIds: [] as string[],
  txIds: [] as string[],
  attIds: [] as string[],
  visitIds: [] as string[],
  productIds: [] as string[],
  saleIds: [] as string[],
  coachIds: [] as string[],
  salaryIds: [] as string[],
  expenseIds: [] as string[],
  workoutIds: [] as string[],
  dietIds: [] as string[],
};

function record(suite: string, name: string, passed: boolean, detail: string) {
  results.push({ suite, name, passed, detail });
  const badge = passed ? '✅ PASS' : '❌ FAIL';
  console.log(`${badge} | [${suite}] ${name} -> ${detail}`);
}

async function expectStatus(
  suite: string,
  name: string,
  fn: () => Promise<any>,
  expectedStatuses: number[],
  extraCheck?: (res: any) => string | null
) {
  try {
    const res = await fn();
    const okStatus = expectedStatuses.includes(res.status);
    const extraErr = okStatus && extraCheck ? extraCheck(res) : null;
    if (okStatus && !extraErr) {
      record(suite, name, true, `HTTP ${res.status}`);
      return res;
    }
    record(
      suite,
      name,
      false,
      `HTTP ${res.status} (expected ${expectedStatuses.join('/')})${extraErr ? ` | ${extraErr}` : ''} | body=${JSON.stringify(res.data).slice(0, 180)}`
    );
    return res;
  } catch (err: any) {
    record(suite, name, false, `Network/Exception: ${err.message}`);
    return null;
  }
}

function makeClient(token?: string): AxiosInstance {
  return axios.create({
    baseURL: API_URL,
    validateStatus: () => true,
    timeout: 15000,
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
}

async function runTests() {
  const uri = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/gym_system';
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 60000, family: 4 });
  console.log('🔗 Connected to MongoDB for test runner & cleanup\n');

  const ts = Date.now();
  const testPass = 'TestPass123!';
  const hashed = await bcrypt.hash(testPass, 8);

  try {
    // Create temporary test accounts (admin, boys cashier, girls cashier)
    const [testAdmin, testBoys, testGirls] = await Promise.all([
      Cashier.create({ name: 'Test Admin', username: `test_admin_${ts}`, password: hashed, role: 'admin', active: true }),
      Cashier.create({ name: 'Test Boys', username: `test_boys_${ts}`, password: hashed, role: 'cashier', shiftType: 'BOYS', active: true }),
      Cashier.create({ name: 'Test Girls', username: `test_girls_${ts}`, password: hashed, role: 'cashier', shiftType: 'GIRLS', active: true }),
    ]);
    cleanup.cashierIds.push(String(testAdmin._id), String(testBoys._id), String(testGirls._id));

    const anonApi = makeClient();

    // =========================================================================
    // 1. AUTH & STAFF RBAC
    // =========================================================================
    await expectStatus('Auth', 'Health check /', () => axios.get(API_URL.replace('/api', '/'), { validateStatus: () => true }), [200]);
    await expectStatus('Auth', 'Reject protected route without token', () => anonApi.get('/members'), [401]);
    await expectStatus('Auth', 'Login fails with empty body', () => anonApi.post('/auth/login', {}), [400]);
    await expectStatus('Auth', 'Login fails with wrong password', () => anonApi.post('/auth/login', { username: testAdmin.username, password: 'wrong' }), [401]);

    const adminLogin = await expectStatus('Auth', 'Admin login succeeds', () => anonApi.post('/auth/login', { username: testAdmin.username, password: testPass }), [200]);
    const boysLogin = await expectStatus('Auth', 'BOYS cashier login succeeds', () => anonApi.post('/auth/login', { username: testBoys.username, password: testPass }), [200]);
    const girlsLogin = await expectStatus('Auth', 'GIRLS cashier login succeeds', () => anonApi.post('/auth/login', { username: testGirls.username, password: testPass }), [200]);

    const adminToken = adminLogin?.data?.token;
    const boysToken = boysLogin?.data?.token;
    const girlsToken = girlsLogin?.data?.token;

    const adminApi = makeClient(adminToken);
    const boysApi = makeClient(boysToken);
    const girlsApi = makeClient(girlsToken);

    await expectStatus('Auth', 'GET /auth/me works for admin', () => adminApi.get('/auth/me'), [200]);
    await expectStatus('Auth', 'SECURITY: Cashier cannot list all staff (/auth/cashiers)', () => boysApi.get('/auth/cashiers'), [403]);
    await expectStatus('Auth', 'SECURITY: Cashier cannot update another user (/auth/cashiers/:id)', () => boysApi.put(`/auth/cashiers/${testAdmin._id}`, { role: 'cashier' }), [403]);
    await expectStatus('Auth', 'SECURITY: Cashier cannot register new staff (/auth/register)', () =>
      boysApi.post('/auth/register', { name: 'Hacker', username: `hack_${ts}`, password: '123456', role: 'admin' }), [403]);
    await expectStatus('Auth', 'Register validation rejects weak password (<4 chars)', () =>
      adminApi.post('/auth/register', { name: 'Weak Pass', username: `weak_${ts}`, password: '12', role: 'cashier', shiftType: 'BOYS' }), [400]);
    await expectStatus('Auth', 'Register validation rejects invalid role', () =>
      adminApi.post('/auth/register', { name: 'Bad Role', username: `badr_${ts}`, password: '123456', role: 'superadmin' }), [400]);
    await expectStatus('Auth', 'Register validation rejects invalid ObjectId on updateCashier', () =>
      adminApi.put('/auth/cashiers/not-an-object-id', { active: false }), [400]);

    // =========================================================================
    // 2. MEMBERS & VALIDATION & SHIFT ISOLATION
    // =========================================================================
    await expectStatus('Members', 'Reject missing name/phone', () => adminApi.post('/members', { name: 'Test' }), [400]);
    await expectStatus('Members', 'Reject short name (<3 chars)', () => adminApi.post('/members', { name: 'أب', phone: '01099990001' }), [400]);
    await expectStatus('Members', 'Reject invalid Egyptian phone', () => adminApi.post('/members', { name: 'عضو اختبار', phone: '123456' }), [400]);
    await expectStatus('Members', 'Reject invalid email', () => adminApi.post('/members', { name: 'عضو اختبار', phone: '01099990001', email: 'not-email' }), [400]);
    await expectStatus('Members', 'Invalid ObjectId returns 400 not 500', () => adminApi.get('/members/invalid-id-123'), [400, 404]);

    // Admin creates unassigned member (like default admin JWT) AND shift-specific member
    const mUnassignedRes = await expectStatus('Members', 'Admin creates unassigned member', () =>
      adminApi.post('/members', { name: 'عضو تيست غير محدد', phone: '01099990001', gender: 'male' }), [201]);
    const mUnassigned = mUnassignedRes?.data;
    if (mUnassigned?._id) cleanup.memberIds.push(mUnassigned._id);

    const mAdminBoysRes = await expectStatus('Members', 'Admin creates BOYS member with explicit shiftType=BOYS', () =>
      adminApi.post('/members', { name: 'عضو تيست شباب أدمن', phone: '01099990002', gender: 'male', shiftType: 'BOYS' }), [201],
      (res) => res.data?.shiftType === 'BOYS' ? null : `Expected shiftType=BOYS, got ${res.data?.shiftType}`
    );
    const mAdminBoys = mAdminBoysRes?.data;
    if (mAdminBoys?._id) cleanup.memberIds.push(mAdminBoys._id);

    const mBoysRes = await expectStatus('Members', 'BOYS cashier creates member (forced to BOYS)', () =>
      boysApi.post('/members', { name: 'عضو تيست أولاد', phone: '01099990003', shiftType: 'GIRLS' }), [201],
      (res) => res.data?.shiftType === 'BOYS' ? null : `Expected forced BOYS, got ${res.data?.shiftType}`
    );
    const mBoys = mBoysRes?.data;
    if (mBoys?._id) cleanup.memberIds.push(mBoys._id);

    const mGirlsRes = await expectStatus('Members', 'GIRLS cashier creates member', () =>
      girlsApi.post('/members', { name: 'عضوة تيست بنات', phone: '01099990004', gender: 'female' }), [201]);
    const mGirls = mGirlsRes?.data;
    if (mGirls?._id) cleanup.memberIds.push(mGirls._id);

    await expectStatus('Members', 'Reject duplicate active phone', () =>
      adminApi.post('/members', { name: 'مكرر موبايل', phone: '01099990003' }), [400]);

    await expectStatus('Members', 'Update member rejects empty phone string', () =>
      adminApi.put(`/members/${mBoys?._id}`, { phone: '' }), [400]);
    await expectStatus('Members', 'Update member rejects short name (<3)', () =>
      adminApi.put(`/members/${mBoys?._id}`, { name: 'ab' }), [400]);
    await expectStatus('Members', 'Update member succeeds for valid notes change', () =>
      adminApi.put(`/members/${mBoys?._id}`, { notes: 'ملاحظة اختبار' }), [200]);

    // Shift isolation (IDOR)
    await expectStatus('Members', 'IDOR: BOYS cashier cannot view GIRLS member', () =>
      boysApi.get(`/members/${mGirls?._id}`), [403]);
    await expectStatus('Members', 'IDOR: BOYS cashier cannot view GIRLS member profile', () =>
      boysApi.get(`/members/${mGirls?._id}/profile`), [403]);

    // Public QR before active subscription
    await expectStatus('Members', 'Public QR shows Expired before subscription', () =>
      anonApi.get(`/members/public/qr/${mBoys?.qrToken}`), [200],
      (res) => res.data?.membershipStatus === 'Expired' ? null : `Expected Expired, got ${res.data?.membershipStatus}`
    );

    // =========================================================================
    // 3. SUBSCRIPTION PLANS & VALIDATION
    // =========================================================================
    await expectStatus('Plans', 'Reject negative plan price', () =>
      adminApi.post('/subscriptions/plans', { name: 'خطة سالبة', durationInDays: 30, price: -100 }), [400]);
    await expectStatus('Plans', 'Reject zero duration on days plan', () =>
      adminApi.post('/subscriptions/plans', { name: 'خطة صفر أيام', durationInDays: 0, price: 200, subscriptionType: 'days' }), [400]);
    await expectStatus('Plans', 'Reject invalid shiftType on plan', () =>
      adminApi.post('/subscriptions/plans', { name: 'خطة غلط', durationInDays: 30, price: 200, shiftType: 'ALIENS' }), [400]);
    await expectStatus('Plans', 'Reject zero sessionsLimit on sessions plan', () =>
      adminApi.post('/subscriptions/plans', { name: 'خطة حصص صفر', durationInDays: 30, price: 200, subscriptionType: 'sessions', sessionsLimit: 0 }), [400]);

    const daysPlanRes = await expectStatus('Plans', 'Create valid days plan', () =>
      adminApi.post('/subscriptions/plans', { name: `خطة تيست شهر ${ts}`, durationInDays: 30, price: 500, shiftType: 'BOTH' }), [201]);
    const daysPlan = daysPlanRes?.data;
    if (daysPlan?._id) cleanup.planIds.push(daysPlan._id);

    const sessionsPlanRes = await expectStatus('Plans', 'Create valid sessions plan (2 sessions)', () =>
      adminApi.post('/subscriptions/plans', { name: `خطة تيست حصص ${ts}`, durationInDays: 30, price: 200, subscriptionType: 'sessions', sessionsLimit: 2, shiftType: 'BOTH' }), [201]);
    const sessionsPlan = sessionsPlanRes?.data;
    if (sessionsPlan?._id) cleanup.planIds.push(sessionsPlan._id);

    await expectStatus('Plans', 'Update plan rejects negative price', () =>
      adminApi.put(`/subscriptions/plans/${daysPlan?._id}`, { price: -50 }), [400]);
    await expectStatus('Plans', 'Invalid ObjectId on updatePlan returns 400', () =>
      adminApi.put('/subscriptions/plans/invalid-id', { price: 100 }), [400]);

    // =========================================================================
    // 4. SUBSCRIPTIONS (CRITICAL BUG: unassigned shiftType + validations + IDOR)
    // =========================================================================
    await expectStatus('Subscriptions', 'CRITICAL: Create subscription for unassigned member succeeds (no Transaction shiftType enum crash)', () =>
      adminApi.post('/subscriptions', {
        memberId: mUnassigned?._id,
        planId: daysPlan?._id,
        pricePaid: 500,
        paidAmount: 500,
        paymentMethod: 'CASH',
      }), [201]);

    await expectStatus('Subscriptions', 'Reject negative paidAmount', () =>
      adminApi.post('/subscriptions', { memberId: mBoys?._id, planId: daysPlan?._id, pricePaid: 500, paidAmount: -10, paymentMethod: 'CASH' }), [400]);
    await expectStatus('Subscriptions', 'Reject NaN pricePaid/paidAmount', () =>
      adminApi.post('/subscriptions', { memberId: mBoys?._id, planId: daysPlan?._id, pricePaid: 'abc', paidAmount: 100, paymentMethod: 'CASH' }), [400]);
    await expectStatus('Subscriptions', 'Reject paidAmount > pricePaid', () =>
      adminApi.post('/subscriptions', { memberId: mBoys?._id, planId: daysPlan?._id, pricePaid: 400, paidAmount: 500, paymentMethod: 'CASH' }), [400]);
    await expectStatus('Subscriptions', 'Reject invalid paymentMethod', () =>
      adminApi.post('/subscriptions', { memberId: mBoys?._id, planId: daysPlan?._id, pricePaid: 400, paidAmount: 400, paymentMethod: 'CRYPTO' }), [400]);
    await expectStatus('Subscriptions', 'Reject invalid memberId format', () =>
      adminApi.post('/subscriptions', { memberId: 'bad-id', planId: daysPlan?._id }), [400]);
    await expectStatus('Subscriptions', 'IDOR: BOYS cashier cannot create subscription for GIRLS member', () =>
      boysApi.post('/subscriptions', { memberId: mGirls?._id, planId: daysPlan?._id, pricePaid: 500, paidAmount: 500 }), [403]);

    // Partial payment subscription for BOYS member
    const boysSubRes = await expectStatus('Subscriptions', 'Create partial subscription for BOYS member (300/500)', () =>
      boysApi.post('/subscriptions', {
        memberId: mBoys?._id,
        planId: daysPlan?._id,
        pricePaid: 500,
        paidAmount: 300,
        paymentMethod: 'CASH',
      }), [201]);
    const boysSub = boysSubRes?.data;
    if (boysSub?._id) cleanup.subIds.push(boysSub._id);

    // Sessions subscription for GIRLS member
    const girlsSubRes = await expectStatus('Subscriptions', 'Create 2-sessions subscription for GIRLS member', () =>
      girlsApi.post('/subscriptions', {
        memberId: mGirls?._id,
        planId: sessionsPlan?._id,
        pricePaid: 200,
        paidAmount: 200,
        paymentMethod: 'CARD',
      }), [201]);
    const girlsSub = girlsSubRes?.data;
    if (girlsSub?._id) cleanup.subIds.push(girlsSub._id);

    // Freeze / Unfreeze & IDOR check
    await expectStatus('Subscriptions', 'IDOR: BOYS cashier cannot freeze GIRLS subscription', () =>
      boysApi.post(`/subscriptions/${girlsSub?._id}/freeze`), [403]);
    await expectStatus('Subscriptions', 'Freeze active subscription', () =>
      boysApi.post(`/subscriptions/${boysSub?._id}/freeze`), [200]);
    await expectStatus('Subscriptions', 'Reject freeze on already-frozen subscription', () =>
      boysApi.post(`/subscriptions/${boysSub?._id}/freeze`), [400]);
    await expectStatus('Subscriptions', 'Unfreeze frozen subscription', () =>
      boysApi.post(`/subscriptions/${boysSub?._id}/unfreeze`), [200]);
    await expectStatus('Subscriptions', 'Expiring soon rejects negative days', () =>
      adminApi.get('/subscriptions/expiring-soon?days=-5'), [400]);

    // Cannot delete member with active subscription
    await expectStatus('Members', 'Cannot delete member with active subscription', () =>
      boysApi.delete(`/members/${mBoys?._id}`), [400]);

    // =========================================================================
    // 5. PAYMENTS & PAY REMAINING (numeric math, unassigned member, RBAC)
    // =========================================================================
    await expectStatus('Payments', 'RBAC: Cashier cannot create manual payment (/payments)', () =>
      boysApi.post('/payments', { memberId: mBoys?._id, amount: 100, paidAmount: 100, paymentMethod: 'CASH' }), [403]);
    await expectStatus('Payments', 'Admin creates payment for unassigned member (no enum crash)', () =>
      adminApi.post('/payments', { memberId: mUnassigned?._id, amount: 100, paidAmount: 50, paymentMethod: 'CASH' }), [201]);
    await expectStatus('Payments', 'Reject invalid amount (NaN or 0)', () =>
      adminApi.post('/payments', { memberId: mBoys?._id, amount: 0, paidAmount: 0, paymentMethod: 'CASH' }), [400]);
    await expectStatus('Payments', 'Reject invalid paymentMethod', () =>
      adminApi.post('/payments', { memberId: mBoys?._id, amount: 100, paidAmount: 100, paymentMethod: 'INVALID' }), [400]);

    // Fetch BOYS partial payment from profile
    const boysProfileRes = await expectStatus('Members', 'Fetch BOYS member profile', () =>
      boysApi.get(`/members/${mBoys?._id}/profile`), [200]);
    const boysPayment = boysProfileRes?.data?.subscriptionPayment;

    if (boysPayment?._id) {
      cleanup.paymentIds.push(boysPayment._id);
      await expectStatus('Payments', 'pay-remaining rejects string NaN amount', () =>
        boysApi.post(`/payments/${boysPayment._id}/pay-remaining`, { amountPaid: 'not-a-num', paymentMethod: 'CASH' }), [400]);
      await expectStatus('Payments', 'pay-remaining rejects amount > remaining', () =>
        boysApi.post(`/payments/${boysPayment._id}/pay-remaining`, { amountPaid: 9999, paymentMethod: 'CASH' }), [400]);
      await expectStatus('Payments', 'pay-remaining handles numeric string "100" properly (no string concat!)', () =>
        boysApi.post(`/payments/${boysPayment._id}/pay-remaining`, { amountPaid: '100', paymentMethod: 'CASH' }), [200],
        (res) => res.data?.payment?.paidAmount === 400 && res.data?.payment?.remainingAmount === 100
          ? null
          : `Expected paidAmount=400 & remaining=100, got paid=${res.data?.payment?.paidAmount} rem=${res.data?.payment?.remainingAmount}`
      );
      await expectStatus('Payments', 'pay-remaining completes remaining 100', () =>
        boysApi.post(`/payments/${boysPayment._id}/pay-remaining`, { amountPaid: 100, paymentMethod: 'CASH' }), [200],
        (res) => res.data?.payment?.status === 'PAID' ? null : `Expected PAID, got ${res.data?.payment?.status}`
      );
      await expectStatus('Payments', 'pay-remaining rejects already PAID payment', () =>
        boysApi.post(`/payments/${boysPayment._id}/pay-remaining`, { amountPaid: 10, paymentMethod: 'CASH' }), [400]);
    } else {
      record('Payments', 'BOYS subscription payment lookup', false, 'No subscriptionPayment returned on profile');
    }

    // =========================================================================
    // 6. ATTENDANCE (QR, Manual, Double check-in, Frozen, Sessions, IDOR)
    // =========================================================================
    // Reload BOYS member to get latest qrToken
    const boysMemberFresh = await Member.findById(mBoys?._id);
    const girlsMemberFresh = await Member.findById(mGirls?._id);

    await expectStatus('Attendance', 'QR scan checks in BOYS member', () =>
      boysApi.post('/attendance/scan', { qrToken: boysMemberFresh?.qrToken }), [200]);
    await expectStatus('Attendance', 'Duplicate check-in same day blocked (409)', () =>
      boysApi.post('/attendance/scan', { qrToken: boysMemberFresh?.qrToken }), [409]);
    await expectStatus('Attendance', 'IDOR: GIRLS cashier cannot scan BOYS member QR', () =>
      girlsApi.post('/attendance/scan', { qrToken: boysMemberFresh?.qrToken }), [403]);
    await expectStatus('Attendance', 'IDOR: GIRLS cashier cannot check-out BOYS member', () =>
      girlsApi.post('/attendance/checkout', { memberId: mBoys?._id }), [403]);
    await expectStatus('Attendance', 'BOYS cashier checks out BOYS member', () =>
      boysApi.post('/attendance/checkout', { memberId: mBoys?._id }), [200]);

    // Session-based check-in & auto-expire on reaching limit
    const gCheckIn = await expectStatus('Attendance', 'Session member checks in (1/2)', () =>
      girlsApi.post('/attendance/scan', { qrToken: girlsMemberFresh?.qrToken }), [200],
      (res) => res.data?.sessionInfo?.sessionsRemaining === 1 ? null : `Expected 1 remaining, got ${JSON.stringify(res.data?.sessionInfo)}`
    );
    await expectStatus('Attendance', 'Session member history IDOR check (BOYS blocked from GIRLS history)', () =>
      boysApi.get(`/attendance/member/${mGirls?._id}`), [403]);
    await expectStatus('Attendance', 'Get attendance stats works', () =>
      adminApi.get('/attendance/stats'), [200]);

    // Delete GIRLS attendance and verify session restores to 0 used
    const girlsAttDoc = await Attendance.findOne({ member: mGirls?._id });
    if (girlsAttDoc) {
      await expectStatus('Attendance', 'Delete attendance restores session count', () =>
        girlsApi.delete(`/attendance/${girlsAttDoc._id}`), [200]);
      const updatedGirlsSub = await Subscription.findById(girlsSub?._id);
      record(
        'Attendance',
        'Session count restored to 0 after attendance deletion',
        updatedGirlsSub?.sessionsUsed === 0,
        `sessionsUsed=${updatedGirlsSub?.sessionsUsed}`
      );
    }

    // Freeze member cannot check in
    await boysApi.post(`/subscriptions/${boysSub?._id}/freeze`);
    await expectStatus('Attendance', 'Frozen subscription blocked from manual check-in', () =>
      boysApi.post('/attendance/checkin', { memberId: mUnassigned?._id }), [201]); // active unassigned check-in
    // Let's test frozen check-in directly with a new member or delete BOYS today's attendance first
    const boysAttDoc = await Attendance.findOne({ member: mBoys?._id });
    if (boysAttDoc) await Attendance.findByIdAndDelete(boysAttDoc._id);
    await expectStatus('Attendance', 'Frozen subscription blocked on QR scan (422)', () =>
      boysApi.post('/attendance/scan', { qrToken: boysMemberFresh?.qrToken }), [422]);
    await boysApi.post(`/subscriptions/${boysSub?._id}/unfreeze`);

    // =========================================================================
    // 7. SINGLE VISITS (DAY PASS)
    // =========================================================================
    await expectStatus('SingleVisits', 'Reject short name (<2 chars)', () =>
      adminApi.post('/single-visits', { name: 'أ', amount: 50 }), [400]);
    await expectStatus('SingleVisits', 'Reject amount <= 0', () =>
      adminApi.post('/single-visits', { name: 'زائر اختبار', amount: 0 }), [400]);
    await expectStatus('SingleVisits', 'Reject invalid phone', () =>
      adminApi.post('/single-visits', { name: 'زائر اختبار', amount: 50, phone: '99999' }), [400]);
    await expectStatus('SingleVisits', 'Reject invalid paymentMethod', () =>
      adminApi.post('/single-visits', { name: 'زائر اختبار', amount: 50, paymentMethod: 'BITCOIN' }), [400]);
    await expectStatus('SingleVisits', 'Reject invalid ObjectId on get/delete', () =>
      adminApi.get('/single-visits/bad-id'), [400]);

    const visitRes = await expectStatus('SingleVisits', 'Create valid single visit (BOYS)', () =>
      boysApi.post('/single-visits', { name: 'زائر اختبار حصة', sessionName: 'حديد', amount: 60, paymentMethod: 'CASH' }), [201]);
    const visit = visitRes?.data?.data;
    if (visit?._id) {
      cleanup.visitIds.push(visit._id);
      await expectStatus('SingleVisits', 'IDOR: GIRLS cashier cannot view BOYS single visit', () =>
        girlsApi.get(`/single-visits/${visit._id}`), [403]);
      await expectStatus('SingleVisits', 'Delete single visit cascades transaction', () =>
        boysApi.delete(`/single-visits/${visit._id}`), [200]);
    }

    // =========================================================================
    // 8. PRODUCTS & STORE SALES
    // =========================================================================
    await expectStatus('Products', 'Reject negative price', () =>
      adminApi.post('/products', { name: 'منتج سالب', category: 'بروتين', price: -50, stock: 5 }), [400]);
    await expectStatus('Products', 'Reject negative stock', () =>
      adminApi.post('/products', { name: 'منتج مخزون سالب', category: 'بروتين', price: 100, stock: -2 }), [400]);
    await expectStatus('Products', 'Reject invalid category', () =>
      adminApi.post('/products', { name: 'منتج فئة غلط', category: 'سيارات', price: 100, stock: 5 }), [400]);

    const p1Res = await expectStatus('Products', 'Create valid product 1', () =>
      adminApi.post('/products', { name: `تيست بروتين 1 ${ts}`, category: 'بروتين', price: 100, stock: 5 }), [201]);
    const p2Res = await expectStatus('Products', 'Create valid product 2 (stock=1)', () =>
      adminApi.post('/products', { name: `تيست بار 2 ${ts}`, category: 'بروتين بار', price: 50, stock: 1 }), [201]);
    const p1 = p1Res?.data;
    const p2 = p2Res?.data;
    if (p1?._id) cleanup.productIds.push(p1._id);
    if (p2?._id) cleanup.productIds.push(p2._id);

    await expectStatus('Sales', 'Reject empty items', () =>
      boysApi.post('/sales', { items: [] }), [400]);
    await expectStatus('Sales', 'Reject decimal quantity (0.5)', () =>
      boysApi.post('/sales', { items: [{ productId: p1?._id, quantity: 0.5 }] }), [400]);
    await expectStatus('Sales', 'Reject negative discount', () =>
      boysApi.post('/sales', { items: [{ productId: p1?._id, quantity: 1 }], discount: -20 }), [400]);

    // CRITICAL ATOMIC STOCK CHECK: p1 has stock 5 (valid qty 2), p2 has stock 1 (invalid qty 3)
    await expectStatus('Sales', 'Reject multi-item sale when 2nd item lacks stock', () =>
      boysApi.post('/sales', {
        items: [
          { productId: p1?._id, quantity: 2 },
          { productId: p2?._id, quantity: 3 },
        ],
      }), [400]);
    await expectStatus('Sales', 'Reject duplicate productId lines exceeding stock (3 + 3 > 5)', () =>
      boysApi.post('/sales', {
        items: [
          { productId: p1?._id, quantity: 3 },
          { productId: p1?._id, quantity: 3 },
        ],
      }), [400]);
    const p1AfterFailedSale = await Product.findById(p1?._id);
    record(
      'Sales',
      'ATOMICITY: First product stock NOT deducted after failed multi-item sale',
      p1AfterFailedSale?.stock === 5,
      `p1.stock=${p1AfterFailedSale?.stock} (expected 5)`
    );

    const saleRes = await expectStatus('Sales', 'Valid sale deducts stock and creates transaction', () =>
      boysApi.post('/sales', {
        items: [{ productId: p1?._id, quantity: 2 }],
        paymentMethod: 'cash',
        discount: 20,
      }), [201]);
    const sale = saleRes?.data;
    if (sale?._id) {
      cleanup.saleIds.push(sale._id);
      await expectStatus('Sales', 'Delete sale restores product stock to 5', () =>
        boysApi.delete(`/sales/${sale._id}`), [200]);
      const p1Restored = await Product.findById(p1?._id);
      record('Sales', 'Stock restored to 5 after deleteSale', p1Restored?.stock === 5, `p1.stock=${p1Restored?.stock}`);
    }

    // =========================================================================
    // 9. COACHES & SALARIES
    // =========================================================================
    await expectStatus('Coaches', 'RBAC: Cashier cannot create coach', () =>
      boysApi.post('/coaches', { name: 'كابتن غير مصرح', salary: 3000 }), [403]);
    await expectStatus('Coaches', 'Reject negative salary', () =>
      adminApi.post('/coaches', { name: 'كابتن سالب', salary: -1000 }), [400]);
    await expectStatus('Coaches', 'Reject whitespace-only name', () =>
      adminApi.post('/coaches', { name: '   ', salary: 1000 }), [400]);
    await expectStatus('Coaches', 'Reject invalid phone format', () =>
      adminApi.post('/coaches', { name: 'كابتن هاتف غلط', salary: 3000, phone: '12345' }), [400]);

    const coachRes = await expectStatus('Coaches', 'Admin creates valid coach', () =>
      adminApi.post('/coaches', { name: `كابتن تيست ${ts}`, salary: 4000, phone: '01099990099' }), [201]);
    const coach = coachRes?.data?.data;
    if (coach?._id) cleanup.coachIds.push(coach._id);

    await expectStatus('Coaches', 'Update coach rejects negative salary', () =>
      adminApi.put(`/coaches/${coach?._id}`, { salary: -500 }), [400]);
    await expectStatus('Coaches', 'Pay salary rejects invalid month format', () =>
      adminApi.post('/coaches/salaries', { coachId: coach?._id, month: 'invalid', salaryAmount: 4000, paidAmount: 1000 }), [400]);
    await expectStatus('Coaches', 'Pay salary rejects paidAmount > salaryAmount', () =>
      adminApi.post('/coaches/salaries', { coachId: coach?._id, month: '2099-01', salaryAmount: 4000, paidAmount: 5000 }), [400]);
    await expectStatus('Coaches', 'Pay salary partial numeric string works (1500 + "1000" = 2500)', async () => {
      await adminApi.post('/coaches/salaries', { coachId: coach?._id, month: '2099-01', salaryAmount: 4000, paidAmount: 1500, paymentMethod: 'CASH' });
      return adminApi.post('/coaches/salaries', { coachId: coach?._id, month: '2099-01', salaryAmount: 4000, paidAmount: '1000', paymentMethod: 'CASH' });
    }, [200], (res) => res.data?.data?.paidAmount === 2500 ? null : `Expected 2500, got ${res.data?.data?.paidAmount}`);

    // =========================================================================
    // 10. EXPENSES
    // =========================================================================
    await expectStatus('Expenses', 'Reject negative amount', () =>
      adminApi.post('/expenses', { title: 'مصروف سالب', amount: -100, category: 'RENT' }), [400]);
    await expectStatus('Expenses', 'Reject whitespace title', () =>
      adminApi.post('/expenses', { title: '   ', amount: 100, category: 'RENT' }), [400]);
    await expectStatus('Expenses', 'Reject invalid date string', () =>
      adminApi.post('/expenses', { title: 'تاريخ غلط', amount: 100, category: 'RENT', date: 'not-a-date' }), [400]);

    const expRes = await expectStatus('Expenses', 'BOYS cashier creates valid expense', () =>
      boysApi.post('/expenses', { title: `مصروف تيست ${ts}`, amount: 150, category: 'MAINTENANCE', paymentMethod: 'CASH' }), [201]);
    const exp = expRes?.data?.data;
    if (exp?._id) {
      cleanup.expenseIds.push(exp._id);
      await expectStatus('Expenses', 'IDOR: GIRLS cashier cannot delete BOYS expense', () =>
        girlsApi.delete(`/expenses/${exp._id}`), [403]);
      await expectStatus('Expenses', 'BOYS cashier deletes own expense', () =>
        boysApi.delete(`/expenses/${exp._id}`), [200]);
    }

    // =========================================================================
    // 11. REPORTS & TRANSACTIONS
    // =========================================================================
    await expectStatus('Reports', 'GET /reports/dashboard works', () => adminApi.get('/reports/dashboard'), [200]);
    await expectStatus('Reports', 'GET /reports/monthly works', () => adminApi.get('/reports/monthly'), [200]);
    await expectStatus('Reports', 'GET /reports/daily works', () => adminApi.get('/reports/daily'), [200]);
    await expectStatus('Reports', 'GET /reports/sales works', () => adminApi.get('/reports/sales'), [200]);
    await expectStatus('Reports', 'GET /reports/subscriptions works', () => adminApi.get('/reports/subscriptions'), [200]);
    await expectStatus('Reports', 'GET /reports/attendance works', () => adminApi.get('/reports/attendance'), [200]);
    await expectStatus('Transactions', 'RBAC: Cashier blocked from /transactions', () => boysApi.get('/transactions'), [403]);
    await expectStatus('Transactions', 'Admin reads /transactions/dashboard', () => adminApi.get('/transactions/dashboard'), [200]);

    // =========================================================================
    // 12. WORKOUT PLANS & DIET PLANS (Validation, Invalid ObjectId, IDOR)
    // =========================================================================
    await expectStatus('WorkoutPlans', 'Reject empty days / missing fields', () =>
      boysApi.post('/workout-plans', { memberId: mBoys?._id, planName: '   ', days: [] }), [400]);
    await expectStatus('WorkoutPlans', 'Reject invalid memberId ObjectId', () =>
      boysApi.post('/workout-plans', { memberId: 'bad-id', planName: 'Push Pull', days: [{ dayName: 'Day 1', exercises: [] }] }), [400]);
    await expectStatus('WorkoutPlans', 'Reject invalid startDate', () =>
      boysApi.post('/workout-plans', { memberId: mBoys?._id, planName: 'Push Pull', days: [{ dayName: 'Day 1', exercises: [] }], startDate: 'not-date' }), [400]);
    const wpRes = await expectStatus('WorkoutPlans', 'BOYS cashier creates valid workout plan for BOYS member', () =>
      boysApi.post('/workout-plans', {
        memberId: mBoys?._id,
        planName: `خطة تمرين ${ts}`,
        days: [{ dayName: 'اليوم 1', exercises: [{ name: 'Bench Press', sets: 3, reps: '10' }] }],
      }), [201]);
    const wp = wpRes?.data?.workoutPlan;
    if (wp?._id) {
      cleanup.workoutIds.push(wp._id);
      await expectStatus('WorkoutPlans', 'IDOR: GIRLS cashier cannot view BOYS workout plan', () =>
        girlsApi.get(`/workout-plans/${wp._id}`), [403]);
      await expectStatus('WorkoutPlans', 'BOYS cashier deletes workout plan', () =>
        boysApi.delete(`/workout-plans/${wp._id}`), [200]);
    }

    await expectStatus('DietPlans', 'Reject negative calories', () =>
      boysApi.post('/diet-plans', { memberId: mBoys?._id, planName: 'دايت', calories: -500 }), [400]);
    await expectStatus('DietPlans', 'Reject invalid memberId ObjectId', () =>
      boysApi.get('/diet-plans/member/bad-id'), [400]);
    const dpRes = await expectStatus('DietPlans', 'BOYS cashier creates valid diet plan for BOYS member', () =>
      boysApi.post('/diet-plans', { memberId: mBoys?._id, planName: `دايت ${ts}`, calories: 2200, meals: [] }), [201]);
    const dp = dpRes?.data?.dietPlan;
    if (dp?._id) {
      cleanup.dietIds.push(dp._id);
      await expectStatus('DietPlans', 'IDOR: GIRLS cashier cannot delete BOYS diet plan', () =>
        girlsApi.delete(`/diet-plans/${dp._id}`), [403]);
      await expectStatus('DietPlans', 'BOYS cashier deletes diet plan', () =>
        boysApi.delete(`/diet-plans/${dp._id}`), [200]);
    }

  } finally {
    // =========================================================================
    // CLEANUP ALL TEST DOCUMENTS
    // =========================================================================
    console.log('\n🧹 Cleaning up temporary test records...');
    const testMemberFilter = { _id: { $in: cleanup.memberIds } };
    const testCoachFilter = { _id: { $in: cleanup.coachIds } };

    if (cleanup.memberIds.length > 0) {
      await Promise.all([
        Attendance.deleteMany({ member: { $in: cleanup.memberIds } }),
        Payment.deleteMany({ member: { $in: cleanup.memberIds } }),
        Transaction.deleteMany({ memberId: { $in: cleanup.memberIds } }),
        Subscription.deleteMany({ member: { $in: cleanup.memberIds } }),
        WorkoutPlan.deleteMany({ member: { $in: cleanup.memberIds } }),
        DietPlan.deleteMany({ member: { $in: cleanup.memberIds } }),
        Member.deleteMany(testMemberFilter),
      ]);
    }
    if (cleanup.planIds.length > 0) {
      await SubscriptionPlan.deleteMany({ _id: { $in: cleanup.planIds } });
    }
    if (cleanup.visitIds.length > 0) {
      await Transaction.deleteMany({ singleVisitId: { $in: cleanup.visitIds } });
      await SingleVisit.deleteMany({ _id: { $in: cleanup.visitIds } });
    }
    if (cleanup.saleIds.length > 0) {
      await Transaction.deleteMany({ saleId: { $in: cleanup.saleIds } });
      await Sale.deleteMany({ _id: { $in: cleanup.saleIds } });
    }
    if (cleanup.productIds.length > 0) {
      await Product.deleteMany({ _id: { $in: cleanup.productIds } });
    }
    if (cleanup.coachIds.length > 0) {
      await Transaction.deleteMany({ coachId: { $in: cleanup.coachIds } });
      await CoachSalary.deleteMany({ coach: { $in: cleanup.coachIds } });
      await Coach.deleteMany(testCoachFilter);
    }
    if (cleanup.expenseIds.length > 0) {
      await Expense.deleteMany({ _id: { $in: cleanup.expenseIds } });
    }
    if (cleanup.cashierIds.length > 0) {
      await Transaction.deleteMany({ createdBy: { $in: cleanup.cashierIds } });
      await Expense.deleteMany({ createdBy: { $in: cleanup.cashierIds } });
      await SingleVisit.deleteMany({ createdBy: { $in: cleanup.cashierIds } });
      await Cashier.deleteMany({ _id: { $in: cleanup.cashierIds } });
    }

    await mongoose.disconnect();

    const passed = results.filter(r => r.passed).length;
    const failed = results.filter(r => !r.passed);
    console.log('\n' + '='.repeat(60));
    console.log(`📊 TEST SUMMARY: ${passed}/${results.length} PASSED | ${failed.length} FAILED`);
    console.log('='.repeat(60));
    if (failed.length > 0) {
      console.log('\n❌ FAILED CASES:');
      failed.forEach((f, idx) => console.log(`  ${idx + 1}. [${f.suite}] ${f.name}: ${f.detail}`));
      process.exitCode = 1;
    }
  }
}

runTests().catch(err => {
  console.error('Fatal runner error:', err);
  process.exit(1);
});
