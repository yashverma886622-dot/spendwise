import User from '../models/User.js';
import Transaction from '../models/Transaction.js';
import Budget from '../models/Budget.js';

export const getAdminOverview = async (req, res, next) => {
  try {
    const [totalUsers, totalTransactions, totalBudgets, users, txCounts] =
      await Promise.all([
        User.countDocuments(),
        Transaction.countDocuments(),
        Budget.countDocuments(),
        User.find()
          .select('name email role createdAt')
          .sort({ createdAt: -1 })
          .lean(),
        Transaction.aggregate([
          {
            $group: {
              _id: '$user',
              transactionCount: { $sum: 1 },
            },
          },
        ]),
      ]);

    const txCountMap = new Map(
      txCounts.map((t) => [String(t._id), t.transactionCount])
    );

    const enrichedUsers = users.map((u) => ({
      ...u,
      transactionCount: txCountMap.get(String(u._id)) || 0,
    }));

    res.json({
      totalUsers,
      totalTransactions,
      totalBudgets,
      users: enrichedUsers,
    });
  } catch (err) {
    next(err);
  }
};
