import 'dotenv/config';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import Cashier from './models/Cashier';
import SubscriptionPlan from './models/SubscriptionPlan';
import Member, { generateShortToken } from './models/Member';
import Subscription from './models/Subscription';
import Payment from './models/Payment';
import Transaction from './models/Transaction';
import Expense from './models/Expense';
import Coach from './models/Coach';
import CoachSalary from './models/CoachSalary';
import Product from './models/Product';
import Sale from './models/Sale';
import Attendance from './models/Attendance';
import SingleVisit from './models/SingleVisit';
import { getBusinessDateString, toCairoUtc } from './utils/businessDay';

/**
 * Populates MongoDB with realistic multi-month demo data (previous month + current month)
 * using strictly fake placeholder phone numbers (01000000001 - 01000000016).
 * Preserves existing admin/user accounts and existing members.
 */
async function seedDemoData() {
  const uri = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/gym_system';
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 60000, family: 4 });
  console.log('✅ Connected to MongoDB for demo seeding...');

  const adminUser = await Cashier.findOne({ role: 'admin' }) || await Cashier.findOne();
  if (!adminUser) {
    throw new Error('No admin cashier found. Run seedAdmin first.');
  }

  // 1. Demo Staff / Cashiers (skip if already created)
  const demoStaffSpecs = [
    { name: 'كاشير صباحي تجريبي', username: 'demo_cashier_boys', role: 'cashier', shiftType: 'BOYS', active: true },
    { name: 'كاشير مسائي تجريبي', username: 'demo_cashier_girls', role: 'cashier', shiftType: 'GIRLS', active: true },
    { name: 'مدرب صالة تجريبي', username: 'demo_trainer_1', role: 'trainer', active: false },
  ];
  const hashedDemoPass = await bcrypt.hash('demo1234', 10);
  for (const spec of demoStaffSpecs) {
    const exists = await Cashier.findOne({ username: spec.username });
    if (!exists) {
      await Cashier.create({
        ...spec,
        password: hashedDemoPass,
        lastActiveAt: spec.active ? new Date(Date.now() - 5 * 60 * 1000) : new Date(Date.now() - 48 * 60 * 60 * 1000),
      });
    }
  }
  console.log('✅ Demo staff ensured');

  // 2. Subscription Plans
  const planSpecs = [
    {
      name: 'الباقة الشهرية',
      durationInDays: 30,
      price: 450,
      freezeDays: 3,
      privateSessionsCount: 0,
      popular: false,
      shiftType: 'BOTH',
      description: 'باقة شهرية مرنة لجميع الأنشطة',
      features: ['دخول مفتوح لصالة الجيم', 'تقييم لياقة أولي', 'متابعة الحضور عبر QR', 'تجميد حتى 3 أيام'],
    },
    {
      name: 'باقة الاحتراف',
      durationInDays: 90,
      price: 850,
      freezeDays: 14,
      privateSessionsCount: 2,
      popular: true,
      shiftType: 'BOTH',
      description: 'الأكثر اشتراكاً مع متابعة خاصة',
      features: ['جميع مزايا الباقة الشهرية', 'جلستان مع مدرب خاص', 'برنامج تمارين مخصص', 'تجميد حتى 14 يوماً'],
    },
    {
      name: 'الباقة السنوية',
      durationInDays: 365,
      price: 3600,
      freezeDays: 30,
      privateSessionsCount: 12,
      popular: false,
      shiftType: 'BOTH',
      description: 'أفضل قيمة طوال العام',
      features: ['جميع مزايا باقة الاحتراف', '12 جلسة تدريب شخصي', 'تقييم تغذية كل شهر', 'تجميد حتى 30 يوماً'],
    },
  ];

  const plansMap: Record<string, any> = {};
  for (const spec of planSpecs) {
    let plan = await SubscriptionPlan.findOne({ name: spec.name, active: true });
    if (!plan) {
      plan = await SubscriptionPlan.create(spec);
    }
    plansMap[spec.name] = plan;
  }
  const monthlyPlan = plansMap['الباقة الشهرية'];
  const proPlan = plansMap['باقة الاحتراف'];
  const annualPlan = plansMap['الباقة السنوية'];
  console.log('✅ Demo plans ensured');

  const isRefresh = process.argv.includes('--refresh');

  // Avoid duplicating demo members/data unless --refresh is passed
  const alreadySeededCount = await Member.countDocuments({ notes: 'DEMO_DATA' });
  if (alreadySeededCount > 0 && !isRefresh) {
    console.log(`ℹ️ Demo data already exists (${alreadySeededCount} demo members). Skipping duplicate insert.`);
    await mongoose.disconnect();
    return;
  }

  if (alreadySeededCount > 0 && isRefresh) {
    const oldDemoMembers = await Member.find({ notes: 'DEMO_DATA' }).select('_id');
    const oldMemberIds = oldDemoMembers.map((m) => m._id);
    const oldDemoExpenses = await Expense.find({ notes: 'DEMO_DATA' }).select('transactionId');
    const oldDemoSalaries = await CoachSalary.find({ notes: 'DEMO_DATA' }).select('_id');
    const oldDemoSales = await Sale.find({ notes: 'DEMO_DATA' }).select('_id');
    const oldDemoVisits = await SingleVisit.find({ notes: 'DEMO_DATA' }).select('transactionId');

    const txIdsToDelete = [
      ...oldDemoExpenses.map((e: any) => e.transactionId).filter(Boolean),
      ...oldDemoVisits.map((v: any) => v.transactionId).filter(Boolean),
    ];

    await Attendance.deleteMany({ member: { $in: oldMemberIds } });
    await Payment.deleteMany({ $or: [{ notes: 'DEMO_DATA' }, { member: { $in: oldMemberIds } }] });
    await Subscription.deleteMany({ $or: [{ notes: 'DEMO_DATA' }, { member: { $in: oldMemberIds } }] });
    await Transaction.deleteMany({
      $or: [
        { _id: { $in: txIdsToDelete } },
        { memberId: { $in: oldMemberIds } },
        { coachSalaryId: { $in: oldDemoSalaries.map((s) => s._id) } },
        { saleId: { $in: oldDemoSales.map((s) => s._id) } },
        { description: /تجريبي/ },
      ],
    });
    await Expense.deleteMany({ notes: 'DEMO_DATA' });
    await CoachSalary.deleteMany({ notes: 'DEMO_DATA' });
    await Sale.deleteMany({ notes: 'DEMO_DATA' });
    await SingleVisit.deleteMany({ notes: 'DEMO_DATA' });
    await Member.deleteMany({ notes: 'DEMO_DATA' });
    console.log('♻️ Cleared previous DEMO_DATA records for fresh seeding...');
  }

  const now = new Date();
  const currYear = now.getFullYear();
  const currMonth = now.getMonth(); // 0-indexed (e.g. 10 = Nov)
  const currDay = now.getDate();

  const makeCairoDate = (year: number, month0: number, day: number, hour = 14, minute = 0) => {
    const safeDay = Math.min(day, new Date(year, month0 + 1, 0).getDate());
    return toCairoUtc(new Date(year, month0, safeDay, hour, minute, 0, 0));
  };

  // 3. Demo Members (strictly non-real test phone numbers 01000000001 - 01000000014)
  const demoMembersData = [
    { name: 'عضو تجريبي - أحمد علي', phone: '01000000001', gender: 'male', shiftType: 'BOYS', dayOffset: -45, plan: proPlan, status: 'active', endInDays: 45, method: 'CASH' },
    { name: 'عضو تجريبي - كريم حسن', phone: '01000000002', gender: 'male', shiftType: 'BOYS', dayOffset: -42, plan: monthlyPlan, status: 'active', endInDays: 1, method: 'CARD' },
    { name: 'عضو تجريبي - يوسف طارق', phone: '01000000003', gender: 'male', shiftType: 'BOYS', dayOffset: -38, plan: annualPlan, status: 'active', endInDays: 320, method: 'CASH' },
    { name: 'عضو تجريبي - عمر محمود', phone: '01000000004', gender: 'male', shiftType: 'BOYS', dayOffset: -35, plan: proPlan, status: 'active', endInDays: 2, method: 'ONLINE' },
    { name: 'عضو تجريبي - مصطفى عادل', phone: '01000000005', gender: 'male', shiftType: 'BOYS', dayOffset: -31, plan: monthlyPlan, status: 'expired', endInDays: -5, method: 'CASH' },
    { name: 'عضو تجريبي - زياد سامي', phone: '01000000006', gender: 'male', shiftType: 'BOYS', dayOffset: -26, plan: proPlan, status: 'active', endInDays: 5, method: 'CARD' },
    { name: 'عضو تجريبي - رامي نبيل', phone: '01000000007', gender: 'male', shiftType: 'BOYS', dayOffset: -20, plan: monthlyPlan, status: 'frozen', endInDays: 18, method: 'CASH' },
    { name: 'عضو تجريبي - سلمى خالد', phone: '01000000008', gender: 'female', shiftType: 'GIRLS', dayOffset: -18, plan: proPlan, status: 'active', endInDays: 72, method: 'ONLINE' },
    { name: 'عضو تجريبي - نورهان أشرف', phone: '01000000009', gender: 'female', shiftType: 'GIRLS', dayOffset: -14, plan: monthlyPlan, status: 'active', endInDays: 4, method: 'CASH' },
    { name: 'عضو تجريبي - مريم فؤاد', phone: '01000000010', gender: 'female', shiftType: 'GIRLS', dayOffset: -10, plan: annualPlan, status: 'active', endInDays: 350, method: 'CARD' },
    { name: 'عضو تجريبي - حسام شريف', phone: '01000000011', gender: 'male', shiftType: 'BOYS', dayOffset: -7, plan: proPlan, status: 'active', endInDays: 83, method: 'CASH' },
    { name: 'عضو تجريبي - أدهم جمال', phone: '01000000012', gender: 'male', shiftType: 'BOYS', dayOffset: -4, plan: monthlyPlan, status: 'active', endInDays: 26, method: 'CASH' },
    { name: 'عضو تجريبي - ياسمين وائل', phone: '01000000013', gender: 'female', shiftType: 'GIRLS', dayOffset: -2, plan: proPlan, status: 'active', endInDays: 88, method: 'ONLINE' },
    { name: 'عضو تجريبي - مازن هشام', phone: '01000000014', gender: 'male', shiftType: 'BOYS', dayOffset: 0, plan: monthlyPlan, status: 'active', endInDays: 30, method: 'CARD' },
  ] as const;

  const createdMembers: any[] = [];
  for (const spec of demoMembersData) {
    const createdAt = new Date(now.getTime() + spec.dayOffset * 24 * 60 * 60 * 1000);
    const member = await Member.create({
      name: spec.name,
      phone: spec.phone,
      gender: spec.gender,
      shiftType: spec.shiftType,
      notes: 'DEMO_DATA',
      active: true,
      isQrActive: spec.status !== 'expired',
      qrToken: generateShortToken(12),
      createdAt,
      updatedAt: createdAt,
    });
    createdMembers.push({ member, spec, createdAt });
  }
  console.log(`✅ Created ${createdMembers.length} demo members`);

  // 4. Subscriptions, Payments & Multi-month Transactions (Prev Month + Current Month)
  const prevMonth = currMonth === 0 ? 11 : currMonth - 1;
  const prevYear = currMonth === 0 ? currYear - 1 : currYear;

  for (let i = 0; i < createdMembers.length; i++) {
    const { member, spec, createdAt } = createdMembers[i];
    const startDate = createdAt;
    const endDate = new Date(now.getTime() + spec.endInDays * 24 * 60 * 60 * 1000);
    const price = spec.plan.price;

    const sub = await Subscription.create({
      member: member._id,
      plan: spec.plan._id,
      startDate,
      endDate,
      pricePaid: price,
      paymentMethod: spec.method,
      status: spec.status,
      subscriptionType: 'days',
      sessionsLimit: 0,
      sessionsUsed: 0,
      freezeStartDate: spec.status === 'frozen' ? new Date(now.getTime() - 2 * 24 * 60 * 60 * 1000) : undefined,
      createdBy: adminUser._id,
      notes: 'DEMO_DATA',
      createdAt: startDate,
      updatedAt: startDate,
    });

    const pay = await Payment.create({
      member: member._id,
      subscription: sub._id,
      amount: price,
      paidAmount: price,
      remainingAmount: 0,
      paymentMethod: spec.method,
      status: 'PAID',
      paymentDate: startDate,
      createdBy: adminUser._id,
      notes: 'DEMO_DATA',
      createdAt: startDate,
    });

    await Transaction.create({
      type: 'income',
      category: 'subscription',
      amount: price,
      date: startDate,
      memberId: member._id,
      shiftType: spec.shiftType,
      subscriptionId: sub._id,
      paymentId: pay._id,
      paymentMethod: spec.method,
      description: `اشتراك ${spec.plan.name} - ${member.name}`,
      createdBy: adminUser._id,
    });
  }

  // Add extra realistic renewal transactions spread across previous & current months for smooth charts
  const extraTxSpecs: { y: number; m: number; d: number; amt: number; method: string; cat: string; idx: number }[] = [
    { y: prevYear, m: prevMonth, d: 3, amt: 850, method: 'CASH', cat: 'renewal', idx: 0 },
    { y: prevYear, m: prevMonth, d: 8, amt: 1200, method: 'CARD', cat: 'renewal', idx: 1 },
    { y: prevYear, m: prevMonth, d: 14, amt: 1700, method: 'CASH', cat: 'subscription', idx: 2 },
    { y: prevYear, m: prevMonth, d: 20, amt: 950, method: 'ONLINE', cat: 'renewal', idx: 3 },
    { y: prevYear, m: prevMonth, d: 26, amt: 1500, method: 'CASH', cat: 'subscription', idx: 4 },
  ];

  const currMonthDailyAmts = [900, 1450, 1150, 1850, 1300, 2100, 1650, 2400, 1750, 1950];
  for (let d = 1; d <= currDay; d++) {
    extraTxSpecs.push({
      y: currYear,
      m: currMonth,
      d,
      amt: currMonthDailyAmts[(d - 1) % currMonthDailyAmts.length],
      method: d % 3 === 0 ? 'CARD' : d % 2 === 0 ? 'ONLINE' : 'CASH',
      cat: d % 2 === 0 ? 'renewal' : 'subscription',
      idx: d,
    });
  }

  for (const t of extraTxSpecs) {
    const dt = makeCairoDate(t.y, t.m, t.d, 16, 30);
    const m = createdMembers[t.idx % createdMembers.length].member;
    await Transaction.create({
      type: 'income',
      category: t.cat,
      amount: t.amt,
      date: dt,
      memberId: m._id,
      shiftType: 'BOYS',
      paymentMethod: t.method as any,
      description: `تجديد اشتراك تجريبي - ${m.name}`,
      createdBy: adminUser._id,
    });
  }
  console.log('✅ Demo subscriptions, payments & cumulative transactions seeded');

  // 5. Demo Expenses (Current + Previous Month)
  const expenseSpecs = [
    { title: 'إيجار المقر (تجريبي)', amount: 6500, category: 'RENT', method: 'BANK_TRANSFER', y: prevYear, m: prevMonth, d: 2 },
    { title: 'فاتورة كهرباء ومرافق', amount: 1450, category: 'UTILITIES', method: 'ONLINE', y: prevYear, m: prevMonth, d: 15 },
    { title: 'إيجار المقر الشهري (تجريبي)', amount: 6500, category: 'RENT', method: 'BANK_TRANSFER', y: currYear, m: currMonth, d: 2 },
    { title: 'رواتب الاستقبال (تجريبي)', amount: 4200, category: 'SALARIES', method: 'CASH', y: currYear, m: currMonth, d: 7 },
    { title: 'صيانة أجهزة الكارديو', amount: 1850, category: 'MAINTENANCE', method: 'CASH', y: currYear, m: currMonth, d: 12 },
    { title: 'فاتورة الكهرباء والمياه', amount: 1600, category: 'UTILITIES', method: 'ONLINE', y: currYear, m: currMonth, d: 18 },
    { title: 'مستلزمات نظافة وتعقيم', amount: 750, category: 'MAINTENANCE', method: 'CASH', y: currYear, m: currMonth, d: Math.min(22, currDay) },
  ];

  for (const exp of expenseSpecs) {
    const dt = makeCairoDate(exp.y, exp.m, exp.d, 13, 0);
    const tx = await Transaction.create({
      type: 'expense',
      category: exp.category.toLowerCase(),
      amount: exp.amount,
      date: dt,
      paymentMethod: exp.method as any,
      description: exp.title,
      shiftType: 'BOYS',
      createdBy: adminUser._id,
    });
    await Expense.create({
      title: exp.title,
      amount: exp.amount,
      category: exp.category,
      paymentMethod: exp.method as any,
      shiftType: 'BOYS',
      transactionId: tx._id,
      date: dt,
      notes: 'DEMO_DATA',
      createdBy: adminUser._id,
    });
  }
  console.log('✅ Demo expenses seeded');

  // 6. Demo Coaches & Salaries
  const coachSpecs = [
    { name: 'كابتن أحمد محمود (تجريبي)', salary: 5500, specialty: 'قوة وبناء عضلات', schedule: 'السبت - الخميس: 8 ص - 4 م', phone: '01000000101', paid: 5500 },
    { name: 'كابتن عمر حسن (تجريبي)', salary: 4800, specialty: 'لياقة وتخسيس', schedule: 'السبت - الخميس: 4 م - 12 ص', phone: '01000000102', paid: 3000 },
    { name: 'كابتن سارة محمد (تجريبي)', salary: 5000, specialty: 'لياقة وتدريب سيدات', schedule: 'الأحد - الجمعة: 10 ص - 6 م', phone: '01000000103', paid: 0 },
  ];
  const currMonthStr = `${currYear}-${String(currMonth + 1).padStart(2, '0')}`;

  for (const cs of coachSpecs) {
    let coach = await Coach.findOne({ name: cs.name, active: true });
    if (!coach) {
      coach = await Coach.create({
        name: cs.name,
        salary: cs.salary,
        specialty: cs.specialty,
        schedule: cs.schedule,
        phone: cs.phone,
        active: true,
      });
    }

    if (cs.paid > 0) {
      const rem = Math.max(0, cs.salary - cs.paid);
      const sal = await CoachSalary.create({
        coach: coach._id,
        month: currMonthStr,
        salaryAmount: cs.salary,
        paidAmount: cs.paid,
        remainingAmount: rem,
        status: rem === 0 ? 'PAID' : 'PARTIAL',
        paymentMethod: 'CASH',
        paymentDate: makeCairoDate(currYear, currMonth, Math.min(10, currDay), 15, 0),
        notes: 'DEMO_DATA',
        createdBy: adminUser._id,
      });

      await Transaction.create({
        type: 'expense',
        category: 'coach_salary',
        amount: cs.paid,
        date: makeCairoDate(currYear, currMonth, Math.min(10, currDay), 15, 0),
        coachId: coach._id,
        coachSalaryId: sal._id,
        paymentMethod: 'CASH',
        description: `صرف راتب ${cs.name}`,
        createdBy: adminUser._id,
      });
    }
  }
  console.log('✅ Demo coaches & salaries seeded');

  // 7. Demo Products & Store Sales
  const productSpecs = [
    { name: 'واي بروتين أيزوليت 1 كجم', category: 'بروتين', price: 850, costPrice: 650, stock: 14, image: 'https://images.unsplash.com/photo-1593095948071-474c5cc2989d?w=400&q=80' },
    { name: 'كرياتين مونوهيدرات 300 جم', category: 'كرياتين', price: 620, costPrice: 450, stock: 18, image: 'https://images.unsplash.com/photo-1584464491033-06628f3a6b7b?w=400&q=80' },
    { name: 'لوح بروتين شوكولاتة', category: 'بروتين بار', price: 65, costPrice: 40, stock: 36, image: 'https://images.unsplash.com/photo-1622484212850-eb596d769edc?w=400&q=80' },
    { name: 'شيك بروتين بارد', category: 'شيك بروتين', price: 55, costPrice: 30, stock: 25, image: 'https://images.unsplash.com/photo-1570197788417-0e82375c9371?w=400&q=80' },
    { name: 'شيكر رياضي احترافي', category: 'شيكر', price: 120, costPrice: 70, stock: 20, image: 'https://images.unsplash.com/photo-1517836357463-d25dfeac3438?w=400&q=80' },
    { name: 'تيشيرت تدريب رياضي', category: 'ملابس رياضية', price: 320, costPrice: 200, stock: 12, image: 'https://images.unsplash.com/photo-1521572163474-6864f9cf17ab?w=400&q=80' },
  ] as const;

  const createdProducts: any[] = [];
  for (const ps of productSpecs) {
    let prod = await Product.findOne({ name: ps.name, active: true });
    if (!prod) {
      prod = await Product.create({ ...ps, active: true });
    }
    createdProducts.push(prod);
  }

  const saleDays = Array.from(new Set([1, 3, Math.max(1, currDay - 2), Math.max(1, currDay - 1), currDay]));
  for (let i = 0; i < saleDays.length; i++) {
    const p1 = createdProducts[i % createdProducts.length];
    const p2 = createdProducts[(i + 2) % createdProducts.length];
    const dt = makeCairoDate(currYear, currMonth, Math.min(saleDays[i], currDay), 18 + (i % 4), 15);
    const total = p1.price + p2.price * 2;
    const method = i % 3 === 0 ? 'cash' : i % 3 === 1 ? 'card' : 'wallet';

    const sale = await Sale.create({
      items: [
        { product: p1._id, name: p1.name, price: p1.price, quantity: 1 },
        { product: p2._id, name: p2.name, price: p2.price, quantity: 2 },
      ],
      subtotal: total,
      discount: 0,
      total,
      paymentMethod: method,
      notes: 'DEMO_DATA',
      member: createdMembers[i % createdMembers.length].member._id,
      cashier: adminUser._id,
      shiftType: 'BOYS',
      createdAt: dt,
      updatedAt: dt,
    });

    await Transaction.create({
      type: 'income',
      category: 'store',
      amount: total,
      date: dt,
      saleId: sale._id,
      shiftType: 'BOYS',
      paymentMethod: method === 'card' ? 'CARD' : method === 'wallet' ? 'ONLINE' : 'CASH',
      description: `مبيعات متجر: ${p1.name}، ${p2.name} (×2)`,
      createdBy: adminUser._id,
    });
  }
  console.log('✅ Demo products & sales seeded');

  // 8. Demo Attendance spread across the current month & today (for weekly bar chart + peak hours + live gym check-ins)
  const peakHours = [17, 18, 19, 20, 18, 19, 11];
  for (let d = 1; d <= currDay; d++) {
    const visitsOnDay = d === currDay ? 5 : (d % 3) + 2;
    for (let v = 0; v < visitsOnDay; v++) {
      const mObj = createdMembers[(d + v) % createdMembers.length];
      const checkInHour = d === currDay ? Math.max(9, now.getHours() - 1) : peakHours[(d + v) % peakHours.length];
      const checkInTime = makeCairoDate(currYear, currMonth, d, checkInHour, (v * 11) % 55);
      const isTodayActive = d === currDay && v < 3;
      const checkOutTime = isTodayActive ? undefined : new Date(checkInTime.getTime() + (55 + (v * 12)) * 60 * 1000);
      const dateStr = getBusinessDateString(checkInTime);

      await Attendance.create({
        member: mObj.member._id,
        checkInTime,
        checkOutTime,
        date: dateStr,
        qrToken: mObj.member.qrToken,
        method: v % 2 === 0 ? 'QR' : 'MANUAL',
        status: isTodayActive ? 'CHECKED_IN' : 'CHECKED_OUT',
        shiftType: mObj.spec.shiftType,
      });
    }
  }
  console.log('✅ Demo attendance records seeded');

  // 9. Demo Single Visits (today)
  const singleVisitSpecs = [
    { name: 'زائر تجريبي - طارق نبيل', sessionName: 'حديد ولياقة', amount: 80, shiftType: 'BOYS' as const, method: 'CASH' as const },
    { name: 'زائر تجريبي - سيف الدين', sessionName: 'كارديو', amount: 100, shiftType: 'BOYS' as const, method: 'CARD' as const },
    { name: 'زائرة تجريبية - هبة عادل', sessionName: 'كلاسات', amount: 90, shiftType: 'GIRLS' as const, method: 'CASH' as const },
  ];
  for (let i = 0; i < singleVisitSpecs.length; i++) {
    const sv = singleVisitSpecs[i];
    const visitedAt = new Date(now.getTime() - (i + 1) * 45 * 60 * 1000);
    const tx = await Transaction.create({
      type: 'income',
      category: 'single_visit',
      amount: sv.amount,
      date: visitedAt,
      shiftType: sv.shiftType,
      paymentMethod: sv.method,
      description: `حصة فردية (${sv.sessionName}) - ${sv.name}`,
      createdBy: adminUser._id,
    });
    await SingleVisit.create({
      name: sv.name,
      sessionName: sv.sessionName,
      phone: `0100000020${i + 1}`,
      amount: sv.amount,
      paymentMethod: sv.method,
      shiftType: sv.shiftType,
      createdBy: adminUser._id,
      visitedAt,
      notes: 'DEMO_DATA',
      transactionId: tx._id,
    });
  }
  console.log('✅ Demo single visits seeded');

  console.log('🎉 All demo data successfully added without real customer phone numbers!');
  await mongoose.disconnect();
}

seedDemoData().catch((err) => {
  console.error('❌ Demo seed failed:', err);
  process.exit(1);
});
