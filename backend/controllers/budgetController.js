import Budget from '../models/Budget.js';
import Transaction from '../models/Transaction.js';

const getCurrentMonth = () => {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
};

const getMonthRange = (monthStr) => {
  const [year, month] = monthStr.split('-').map(Number);
  const start = new Date(Date.UTC(year, month - 1, 1, 0, 0, 0, 0));
  const end = new Date(Date.UTC(year, month, 0, 23, 59, 59, 999));
  return { start, end };
};

export const getBudgets = async (req, res, next) => {
  try {
    const month = req.query.month && /^\d{4}-\d{2}$/.test(req.query.month)
      ? req.query.month
      : getCurrentMonth();

    const { start, end } = getMonthRange(month);

    const [budgets, spentAgg] = await Promise.all([
      Budget.find({ user: req.user._id, month }).sort({ category: 1 }).lean(),
      Transaction.aggregate([
        {
          $match: {
            user: req.user._id,
            type: 'expense',
            date: { $gte: start, $lte: end },
          },
        },
        {
          $group: {
            _id: '$category',
            spent: { $sum: '$amount' },
          },
        },
      ]),
    ]);

    const spentMap = new Map(spentAgg.map((s) => [s._id, s.spent]));

    const enriched = budgets.map((b) => {
      const spent = Math.round((spentMap.get(b.category) || 0) * 100) / 100;
      const remaining = Math.round((b.limit - spent) * 100) / 100;
      const percentage = b.limit > 0 ? Math.round((spent / b.limit) * 1000) / 10 : 0;
      return {
        ...b,
        spent,
        remaining,
        percentage,
        overBudget: spent > b.limit,
      };
    });

    const overBudgetCategories = enriched.filter((b) => b.overBudget);

    res.json({
      month,
      budgets: enriched,
      overBudgetCount: overBudgetCategories.length,
      overBudgetCategories: overBudgetCategories.map((b) => ({
        category: b.category,
        spent: b.spent,
        limit: b.limit,
        excess: Math.round((b.spent - b.limit) * 100) / 100,
      })),
    });
  } catch (err) {
    next(err);
  }
};

export const upsertBudget = async (req, res, next) => {
  try {
    const { category, limit, month } = req.body;
    const targetMonth = month && /^\d{4}-\d{2}$/.test(month) ? month : getCurrentMonth();

    if (!category || !category.trim()) {
      return res.status(400).json({ message: 'Category is required' });
    }
    const parsedLimit = Number(limit);
    if (!parsedLimit || parsedLimit < 1) {
      return res.status(400).json({ message: 'Budget limit must be at least ₹1' });
    }

    const budget = await Budget.findOneAndUpdate(
      { user: req.user._id, category: category.trim(), month: targetMonth },
      { limit: parsedLimit },
      { upsert: true, new: true, runValidators: true, setDefaultsOnInsert: true }
    );

    res.status(201).json({ budget });
  } catch (err) {
    next(err);
  }
};

export const deleteBudget = async (req, res, next) => {
  try {
    const { id } = req.params;
    const deleted = await Budget.findOneAndDelete({ _id: id, user: req.user._id });
    if (!deleted) {
      return res.status(404).json({ message: 'Budget not found' });
    }
    res.json({ message: 'Budget deleted' });
  } catch (err) {
    next(err);
  }
};
