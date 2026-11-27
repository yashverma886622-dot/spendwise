import Transaction from '../models/Transaction.js';
import Budget from '../models/Budget.js';

export const getTransactions = async (req, res, next) => {
  try {
    const {
      startDate,
      endDate,
      category,
      type,
      search,
      page = 1,
      limit = 10,
    } = req.query;

    const query = { user: req.user._id };

    if (type && ['income', 'expense'].includes(type)) {
      query.type = type;
    }

    if (category && category !== 'all') {
      query.category = category;
    }

    if (search && search.trim()) {
      const escaped = search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const regex = new RegExp(escaped, 'i');
      query.$or = [{ note: regex }, { category: regex }];
    }

    if (startDate || endDate) {
      query.date = {};
      if (startDate) {
        query.date.$gte = new Date(`${startDate}T00:00:00.000Z`);
      }
      if (endDate) {
        query.date.$lte = new Date(`${endDate}T23:59:59.999Z`);
      }
    }

    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 10));
    const skip = (pageNum - 1) * limitNum;

    const [transactions, total] = await Promise.all([
      Transaction.find(query)
        .sort({ date: -1, createdAt: -1 })
        .skip(skip)
        .limit(limitNum)
        .lean(),
      Transaction.countDocuments(query),
    ]);

    res.json({
      transactions,
      page: pageNum,
      limit: limitNum,
      total,
      totalPages: Math.max(1, Math.ceil(total / limitNum)),
    });
  } catch (err) {
    next(err);
  }
};

export const createTransaction = async (req, res, next) => {
  try {
    const { type, amount, category, date, note } = req.body;

    if (!type || !['income', 'expense'].includes(type)) {
      return res.status(400).json({ message: 'Valid type (income or expense) is required' });
    }
    const parsedAmount = Number(amount);
    if (!parsedAmount || parsedAmount <= 0) {
      return res.status(400).json({ message: 'Amount must be greater than 0' });
    }
    if (!category || !category.trim()) {
      return res.status(400).json({ message: 'Category is required' });
    }
    if (!date) {
      return res.status(400).json({ message: 'Date is required' });
    }

    const transaction = await Transaction.create({
      user: req.user._id,
      type,
      amount: parsedAmount,
      category: category.trim(),
      date: new Date(date),
      note: (note || '').trim(),
    });

    res.status(201).json({ transaction });
  } catch (err) {
    next(err);
  }
};

export const updateTransaction = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { type, amount, category, date, note } = req.body;

    const existing = await Transaction.findOne({ _id: id, user: req.user._id });
    if (!existing) {
      return res.status(404).json({ message: 'Transaction not found' });
    }

    if (type && ['income', 'expense'].includes(type)) existing.type = type;
    if (amount !== undefined) {
      const parsedAmount = Number(amount);
      if (!parsedAmount || parsedAmount <= 0) {
        return res.status(400).json({ message: 'Amount must be greater than 0' });
      }
      existing.amount = parsedAmount;
    }
    if (category && category.trim()) existing.category = category.trim();
    if (date) existing.date = new Date(date);
    if (note !== undefined) existing.note = String(note).trim();

    await existing.save();
    res.json({ transaction: existing });
  } catch (err) {
    next(err);
  }
};

export const deleteTransaction = async (req, res, next) => {
  try {
    const { id } = req.params;
    const deleted = await Transaction.findOneAndDelete({ _id: id, user: req.user._id });
    if (!deleted) {
      return res.status(404).json({ message: 'Transaction not found' });
    }
    res.json({ message: 'Transaction deleted' });
  } catch (err) {
    next(err);
  }
};

export const getSummary = async (req, res, next) => {
  try {
    const { startDate, endDate } = req.query;
    const matchStage = { user: req.user._id };

    if (startDate || endDate) {
      matchStage.date = {};
      if (startDate) matchStage.date.$gte = new Date(`${startDate}T00:00:00.000Z`);
      if (endDate) matchStage.date.$lte = new Date(`${endDate}T23:59:59.999Z`);
    }

    const [overallAgg, monthlyAgg, categoryAgg] = await Promise.all([
      Transaction.aggregate([
        { $match: matchStage },
        {
          $group: {
            _id: '$type',
            total: { $sum: '$amount' },
          },
        },
      ]),
      Transaction.aggregate([
        { $match: matchStage },
        {
          $group: {
            _id: {
              month: { $dateToString: { format: '%Y-%m', date: '$date' } },
              type: '$type',
            },
            total: { $sum: '$amount' },
          },
        },
        {
          $group: {
            _id: '$_id.month',
            income: {
              $sum: {
                $cond: [{ $eq: ['$_id.type', 'income'] }, '$total', 0],
              },
            },
            expense: {
              $sum: {
                $cond: [{ $eq: ['$_id.type', 'expense'] }, '$total', 0],
              },
            },
          },
        },
        { $sort: { _id: 1 } },
      ]),
      Transaction.aggregate([
        { $match: { ...matchStage, type: 'expense' } },
        {
          $group: {
            _id: '$category',
            total: { $sum: '$amount' },
            count: { $sum: 1 },
          },
        },
        { $sort: { total: -1 } },
      ]),
    ]);

    let totalIncome = 0;
    let totalExpense = 0;
    for (const item of overallAgg) {
      if (item._id === 'income') totalIncome = item.total;
      if (item._id === 'expense') totalExpense = item.total;
    }

    const netBalance = totalIncome - totalExpense;
    const savingsRate =
      totalIncome > 0
        ? Math.round(((totalIncome - totalExpense) / totalIncome) * 1000) / 10
        : 0;

    const monthly = monthlyAgg.map((m) => {
      const [year, mon] = m._id.split('-');
      const d = new Date(Number(year), Number(mon) - 1, 1);
      const label = d.toLocaleDateString('en-IN', {
        month: 'short',
        year: '2-digit',
      });
      return {
        month: m._id,
        label,
        income: Math.round(m.income * 100) / 100,
        expense: Math.round(m.expense * 100) / 100,
      };
    });

    const categoryBreakdown = categoryAgg.map((c) => ({
      category: c._id,
      total: Math.round(c.total * 100) / 100,
      count: c.count,
      percentage:
        totalExpense > 0
          ? Math.round((c.total / totalExpense) * 1000) / 10
          : 0,
    }));

    res.json({
      overall: {
        totalIncome: Math.round(totalIncome * 100) / 100,
        totalExpense: Math.round(totalExpense * 100) / 100,
        netBalance: Math.round(netBalance * 100) / 100,
        savingsRate,
      },
      monthly,
      categoryBreakdown,
    });
  } catch (err) {
    next(err);
  }
};

export const seedMe = async (req, res, next) => {
  try {
    const now = new Date();
    const y = now.getFullYear();
    const m = now.getMonth();
    const currentMonthStr = `${y}-${String(m + 1).padStart(2, '0')}`;

    const safeDay = (d) => Math.min(d, Math.max(1, now.getDate()));
    const currDate = (d) => new Date(Date.UTC(y, m, safeDay(d), 10, 0, 0));
    const prevDate = (d) => new Date(Date.UTC(y, m - 1, d, 10, 0, 0));

    const sampleTransactions = [
      { type: 'income', amount: 95000, category: 'Salary', date: prevDate(1), note: 'Previous month salary' },
      { type: 'expense', amount: 22000, category: 'Housing & Rent', date: prevDate(4), note: 'Apartment rent' },
      { type: 'income', amount: 98000, category: 'Salary', date: currDate(1), note: 'Monthly salary credit' },
      { type: 'income', amount: 16500, category: 'Freelance', date: currDate(6), note: 'Design & consulting sprint' },
      { type: 'expense', amount: 22000, category: 'Housing & Rent', date: currDate(2), note: 'Apartment rent' },
      { type: 'expense', amount: 4200, category: 'Utilities & Bills', date: currDate(4), note: 'Electricity & fiber internet' },
      { type: 'expense', amount: 6850, category: 'Food & Dining', date: currDate(7), note: 'Groceries & weekend dining' },
      { type: 'expense', amount: 3400, category: 'Transport', date: currDate(9), note: 'Metro pass & cab rides' },
      { type: 'expense', amount: 8900, category: 'Shopping', date: currDate(12), note: 'Apparel & home essentials' },
      { type: 'expense', amount: 12000, category: 'Investments', date: currDate(15), note: 'Index fund monthly SIP' },
    ].map((t) => ({ ...t, user: req.user._id }));

    const created = await Transaction.insertMany(sampleTransactions);

    const sampleBudgets = [
      { category: 'Food & Dining', limit: 8000 },
      { category: 'Shopping', limit: 7500 },
      { category: 'Transport', limit: 5000 },
    ];

    await Budget.bulkWrite(
      sampleBudgets.map((b) => ({
        updateOne: {
          filter: { user: req.user._id, category: b.category, month: currentMonthStr },
          update: { $set: { limit: b.limit } },
          upsert: true,
        },
      }))
    );

    res.status(201).json({
      message: 'Sample demo data loaded successfully',
      transactionsAdded: created.length,
      budgetsUpserted: sampleBudgets.length,
    });
  } catch (err) {
    next(err);
  }
};
