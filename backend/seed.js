import dotenv from 'dotenv';
import mongoose from 'mongoose';
import User from './models/User.js';
import Transaction from './models/Transaction.js';
import Budget from './models/Budget.js';

dotenv.config();

const monthDate = (monthsAgo, day) => {
  const now = new Date();
  return new Date(Date.UTC(now.getFullYear(), now.getMonth() - monthsAgo, day, 10, 30, 0));
};

const formatYearMonth = (monthsAgo = 0) => {
  const now = new Date();
  const d = new Date(now.getFullYear(), now.getMonth() - monthsAgo, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
};

const upsertUser = async ({ name, email, password, role }) => {
  let user = await User.findOne({ email });
  if (!user) {
    user = new User({ name, email, password, role });
    await user.save();
  } else {
    user.name = name;
    user.role = role;
    user.password = password;
    await user.save();
  }
  return user;
};

const seed = async () => {
  try {
    await mongoose.connect(process.env.MONGO_URI);
    console.log('Connected to MongoDB for seeding...');

    const demoUser = await upsertUser({
      name: 'Aarav Sharma',
      email: 'user@spendwise.com',
      password: 'password123',
      role: 'user',
    });

    const demoAdmin = await upsertUser({
      name: 'Priya Nair',
      email: 'admin@spendwise.com',
      password: 'admin123',
      role: 'admin',
    });

    await Promise.all([
      Transaction.deleteMany({ user: { $in: [demoUser._id, demoAdmin._id] } }),
      Budget.deleteMany({ user: { $in: [demoUser._id, demoAdmin._id] } }),
    ]);

    const userTransactions = [
      // 2 months ago
      { type: 'income', amount: 115000, category: 'Salary', date: monthDate(2, 1), note: 'Monthly tech salary credit' },
      { type: 'income', amount: 18500, category: 'Freelance', date: monthDate(2, 14), note: 'UI consulting sprint' },
      { type: 'expense', amount: 24000, category: 'Housing & Rent', date: monthDate(2, 3), note: '2BHK apartment rent' },
      { type: 'expense', amount: 4200, category: 'Utilities & Bills', date: monthDate(2, 6), note: 'BESCOM electricity & Airtel fiber' },
      { type: 'expense', amount: 6800, category: 'Food & Dining', date: monthDate(2, 9), note: 'BigBasket groceries & dinners' },
      { type: 'expense', amount: 3100, category: 'Transport', date: monthDate(2, 12), note: 'Metro card & Uber rides' },
      { type: 'expense', amount: 5400, category: 'Shopping', date: monthDate(2, 18), note: 'Workwear & accessories' },
      { type: 'expense', amount: 2200, category: 'Entertainment', date: monthDate(2, 22), note: 'IMAX & streaming renewals' },
      { type: 'expense', amount: 15000, category: 'Investments', date: monthDate(2, 25), note: 'Nifty 50 Index SIP' },

      // 1 month ago
      { type: 'income', amount: 115000, category: 'Salary', date: monthDate(1, 1), note: 'Monthly tech salary credit' },
      { type: 'income', amount: 12000, category: 'Dividends & Returns', date: monthDate(1, 11), note: 'Quarterly equity dividend' },
      { type: 'expense', amount: 24000, category: 'Housing & Rent', date: monthDate(1, 3), note: '2BHK apartment rent' },
      { type: 'expense', amount: 4650, category: 'Utilities & Bills', date: monthDate(1, 5), note: 'Power, water & broadband' },
      { type: 'expense', amount: 8900, category: 'Food & Dining', date: monthDate(1, 10), note: 'Team lunches & Swiggy orders' },
      { type: 'expense', amount: 3600, category: 'Transport', date: monthDate(1, 13), note: 'Fuel & airport cab' },
      { type: 'expense', amount: 7200, category: 'Shopping', date: monthDate(1, 16), note: 'Running shoes & home desk lamp' },
      { type: 'expense', amount: 3400, category: 'Healthcare', date: monthDate(1, 20), note: 'Annual dental checkup' },
      { type: 'expense', amount: 15000, category: 'Investments', date: monthDate(1, 25), note: 'Nifty 50 Index SIP' },
      { type: 'expense', amount: 2800, category: 'Entertainment', date: monthDate(1, 27), note: 'Concert tickets' },

      // Current month (triggers over-budget on Food & Dining and Shopping)
      { type: 'income', amount: 120000, category: 'Salary', date: monthDate(0, 1), note: 'Monthly salary (revised)' },
      { type: 'income', amount: 22000, category: 'Freelance', date: monthDate(0, 10), note: 'Fintech dashboard audit' },
      { type: 'expense', amount: 24000, category: 'Housing & Rent', date: monthDate(0, 2), note: '2BHK apartment rent' },
      { type: 'expense', amount: 4300, category: 'Utilities & Bills', date: monthDate(0, 4), note: 'Electricity, gas & fiber' },
      { type: 'expense', amount: 6400, category: 'Food & Dining', date: monthDate(0, 6), note: 'Monthly groceries & organic produce' },
      { type: 'expense', amount: 7800, category: 'Food & Dining', date: monthDate(0, 14), note: 'Family dinner & weekend cafes' },
      { type: 'expense', amount: 3850, category: 'Transport', date: monthDate(0, 9), note: 'Cab commutes & metro pass' },
      { type: 'expense', amount: 11800, category: 'Shopping', date: monthDate(0, 15), note: 'Mechanical keyboard & winter jacket' },
      { type: 'expense', amount: 2450, category: 'Entertainment', date: monthDate(0, 18), note: 'Weekend movie & gaming pass' },
      { type: 'expense', amount: 18000, category: 'Investments', date: monthDate(0, 20), note: 'Mutual fund SIPs' },
    ].map((t) => ({ ...t, user: demoUser._id }));

    const adminTransactions = [
      { user: demoAdmin._id, type: 'income', amount: 165000, category: 'Salary', date: monthDate(0, 1), note: 'Platform lead compensation' },
      { user: demoAdmin._id, type: 'expense', amount: 32000, category: 'Housing & Rent', date: monthDate(0, 3), note: 'Apartment rent' },
      { user: demoAdmin._id, type: 'expense', amount: 7500, category: 'Food & Dining', date: monthDate(0, 11), note: 'Groceries & dining' },
      { user: demoAdmin._id, type: 'expense', amount: 5200, category: 'Utilities & Bills', date: monthDate(0, 12), note: 'Home utilities' },
    ];

    await Transaction.insertMany([...userTransactions, ...adminTransactions]);

    const currentMonth = formatYearMonth(0);
    const userBudgets = [
      { user: demoUser._id, category: 'Housing & Rent', limit: 25000, month: currentMonth },
      { user: demoUser._id, category: 'Food & Dining', limit: 10000, month: currentMonth }, // Spent 14,200 -> Over budget!
      { user: demoUser._id, category: 'Shopping', limit: 8000, month: currentMonth },       // Spent 11,800 -> Over budget!
      { user: demoUser._id, category: 'Transport', limit: 5000, month: currentMonth },
      { user: demoUser._id, category: 'Utilities & Bills', limit: 5500, month: currentMonth },
    ];

    await Budget.insertMany(userBudgets);

    console.log(
      `Seeded successfully: 2 demo users, ${userTransactions.length + adminTransactions.length} transactions, ${userBudgets.length} budgets for ${currentMonth}`
    );
    process.exit(0);
  } catch (err) {
    console.error('Seed error:', err);
    process.exit(1);
  }
};

seed();
