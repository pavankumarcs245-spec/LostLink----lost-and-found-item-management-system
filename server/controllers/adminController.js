import User from '../models/User.js';
import Report from '../models/Report.js';
import Product from '../models/Product.js';
import Order from '../models/Order.js';
import ContactMessage from '../models/ContactMessage.js';
import Notification from '../models/Notification.js';
import Cart from '../models/Cart.js';
import { createNotification } from './notificationController.js';
import { applyReportStatusTransition } from './reportController.js';

const escapeRegex = (str) => String(str).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const asString = (val, fallback = '') => (typeof val === 'string' ? val : fallback);

let adminMutationQueue = Promise.resolve();
const withAdminMutationLock = (fn) => {
  const run = adminMutationQueue.then(fn, fn);
  adminMutationQueue = run.catch(() => {});
  return run;
};

export const getAdminOverview = async (_req, res, next) => {
  try {
    const [
      totalUsers,
      activeUsers,
      suspendedUsers,
      adminUsers,
      totalReports,
      openLostReports,
      openFoundReports,
      recoveredReports,
      claimedReports,
      pendingClaimsAgg,
      totalProducts,
      totalOrders,
      totalMessages,
    ] = await Promise.all([
      User.countDocuments(),
      User.countDocuments({ isActive: { $ne: false } }),
      User.countDocuments({ isActive: false }),
      User.countDocuments({ role: 'admin' }),
      Report.countDocuments(),
      Report.countDocuments({ type: 'lost', status: { $ne: 'recovered' } }),
      Report.countDocuments({ type: 'found', status: { $ne: 'recovered' } }),
      Report.countDocuments({ status: 'recovered' }),
      Report.countDocuments({ status: 'claimed' }),
      Report.aggregate([
        { $unwind: '$claims' },
        { $match: { 'claims.status': 'pending' } },
        { $count: 'count' },
      ]),
      Product.countDocuments(),
      Order.countDocuments(),
      ContactMessage.countDocuments(),
    ]);

    const pendingClaimsCount = pendingClaimsAgg[0]?.count || 0;

    return res.json({
      stats: {
        totalUsers,
        activeUsers,
        suspendedUsers,
        adminUsers,
        totalReports,
        openLostReports,
        openFoundReports,
        recoveredReports,
        claimedReports,
        pendingClaimsCount,
        totalProducts,
        totalOrders,
        totalMessages,
      },
    });
  } catch (error) {
    return next(error);
  }
};

export const getAdminUsers = async (req, res, next) => {
  try {
    const search = asString(req.query.search);
    const role = asString(req.query.role);
    const isActive = req.query.isActive;
    const filter = {};
    if (search.trim()) {
      const rx = new RegExp(escapeRegex(search.trim()), 'i');
      filter.$or = [{ name: rx }, { email: rx }, { campusLocation: rx }, { department: rx }];
    }
    if (role && ['member', 'admin'].includes(role)) {
      filter.role = role;
    }
    if (isActive !== undefined && isActive !== '' && isActive !== 'all') {
      if (isActive === 'true' || isActive === true) {
        filter.isActive = { $ne: false };
      } else if (isActive === 'false' || isActive === false) {
        filter.isActive = false;
      }
    }

    const [rawUsers, reportCounts] = await Promise.all([
      User.find(filter).select('-password -paymentMethods.tokenHash').sort({ createdAt: -1 }),
      Report.aggregate([{ $group: { _id: '$reporter', count: { $sum: 1 } } }]),
    ]);

    const countMap = new Map(reportCounts.map((entry) => [entry._id?.toString(), entry.count]));
    const users = rawUsers.map((u) => {
      const obj = u.toObject();
      obj.reportCount = countMap.get(u._id.toString()) || 0;
      return obj;
    });

    return res.json({ users });
  } catch (error) {
    return next(error);
  }
};

export const updateAdminUser = async (req, res, next) => {
  try {
    const { role, isActive } = req.body;

    if (role !== undefined && (typeof role !== 'string' || !['member', 'admin'].includes(role))) {
      return res.status(400).json({ message: 'Invalid role. Must be member or admin.' });
    }
    if (isActive !== undefined && typeof isActive !== 'boolean') {
      return res.status(400).json({ message: 'isActive must be a boolean value.' });
    }

    return await withAdminMutationLock(async () => {
      const target = await User.findById(req.params.id).select('-password -paymentMethods.tokenHash');
      if (!target) {
        return res.status(404).json({ message: 'User not found.' });
      }

      if (target._id.equals(req.user._id)) {
        if (role !== undefined && role !== 'admin') {
          return res.status(400).json({ message: 'You cannot demote your own admin account.' });
        }
        if (isActive === false) {
          return res.status(400).json({ message: 'You cannot suspend your own account.' });
        }
      }

      const targetIsCurrentlyActiveAdmin = target.role === 'admin' && target.isActive !== false;
      const wouldLoseAdminAccess =
        targetIsCurrentlyActiveAdmin &&
        ((role !== undefined && role !== 'admin') || isActive === false);

      if (wouldLoseAdminAccess) {
        const otherActiveAdmins = await User.countDocuments({
          role: 'admin',
          isActive: { $ne: false },
          _id: { $ne: target._id },
        });
        if (otherActiveAdmins === 0) {
          return res.status(400).json({
            message: 'Cannot demote or suspend the last active administrator.',
          });
        }
      }

      if (role !== undefined) {
        target.role = role;
      }
      if (isActive !== undefined) {
        target.isActive = isActive;
      }

      await target.save();
      return res.json({ message: 'User updated.', user: target });
    });
  } catch (error) {
    return next(error);
  }
};

export const deleteAdminUser = async (req, res, next) => {
  try {
    return await withAdminMutationLock(async () => {
      const target = await User.findById(req.params.id);
      if (!target) {
        return res.status(404).json({ message: 'User not found.' });
      }
      if (target._id.equals(req.user._id)) {
        return res.status(400).json({ message: 'You cannot delete your own account.' });
      }

      if (target.role === 'admin' && target.isActive !== false) {
        const otherActiveAdmins = await User.countDocuments({
          role: 'admin',
          isActive: { $ne: false },
          _id: { $ne: target._id },
        });
        if (otherActiveAdmins === 0) {
          return res.status(400).json({
            message: 'Cannot delete the last active administrator.',
          });
        }
      }

      await Promise.all([
        Report.deleteMany({ reporter: target._id }),
        Product.deleteMany({ seller: target._id }),
        Cart.deleteMany({ user: target._id }),
        Notification.deleteMany({ recipient: target._id }),
        ContactMessage.deleteMany({ $or: [{ sender: target._id }, { recipient: target._id }] }),
        Report.updateMany(
          { 'claims.claimant': target._id },
          { $pull: { claims: { claimant: target._id } } }
        ),
        Report.updateMany({ recoveredBy: target._id }, { $set: { recoveredBy: null } }),
      ]);

      await Report.updateMany(
        { status: 'claimed', 'claims.status': { $ne: 'pending' } },
        { $set: { status: 'open', recoveredBy: null, recoveredAt: null } }
      );

      await target.deleteOne();

      return res.json({ message: 'User and associated listings removed.' });
    });
  } catch (error) {
    return next(error);
  }
};

export const getAdminReports = async (req, res, next) => {
  try {
    const type = asString(req.query.type);
    const category = asString(req.query.category);
    const status = asString(req.query.status);
    const search = asString(req.query.search);
    const location = asString(req.query.location);
    const filter = {};
    if (type && ['lost', 'found'].includes(type)) filter.type = type;
    if (category && category !== 'All') filter.category = category;
    if (status && status !== 'All') filter.status = status;
    if (location.trim()) {
      filter.location = new RegExp(escapeRegex(location.trim()), 'i');
    }
    if (search.trim()) {
      const rx = new RegExp(escapeRegex(search.trim()), 'i');
      filter.$or = [{ title: rx }, { description: rx }, { location: rx }, { category: rx }];
    }

    const reports = await Report.find(filter)
      .populate('reporter', 'name email campusLocation')
      .populate('claims.claimant', 'name email campusLocation')
      .populate('recoveredBy', 'name campusLocation')
      .sort({ createdAt: -1 });

    return res.json({ reports });
  } catch (error) {
    return next(error);
  }
};

export const updateAdminReportStatus = async (req, res, next) => {
  try {
    const { status, adminNote } = req.body;
    if (typeof status !== 'string' || !['open', 'claimed', 'recovered'].includes(status)) {
      return res.status(400).json({ message: 'Invalid status value.' });
    }
    if (adminNote !== undefined && typeof adminNote !== 'string') {
      return res.status(400).json({ message: 'adminNote must be a valid string.' });
    }

    const report = await Report.findById(req.params.id).populate('reporter', 'name email');
    if (!report) {
      return res.status(404).json({ message: 'Report not found.' });
    }

    applyReportStatusTransition(report, status);
    if (adminNote !== undefined) {
      report.adminNote = String(adminNote).trim();
    }
    await report.save();

    const recipientIds = new Set();
    if (report.reporter?._id) {
      recipientIds.add(report.reporter._id.toString());
    }
    if (report.claims?.length > 0) {
      report.claims.forEach((claim) => {
        if (claim.claimant) {
          recipientIds.add(claim.claimant.toString());
        }
      });
    }

    await Promise.all(
      [...recipientIds].map((recipientId) => {
        const isReporter = report.reporter?._id?.toString() === recipientId;
        return createNotification({
          recipient: recipientId,
          title: `Report status updated to "${status}"`,
          message: isReporter
            ? `An administrator updated your ${report.type} item report "${report.title}" to ${status}.`
            : `An administrator updated the status of "${report.title}" to ${status}.`,
          type: 'admin',
          relatedReport: report._id,
        });
      })
    );

    const populated = await Report.findById(report._id)
      .populate('reporter', 'name email campusLocation')
      .populate('claims.claimant', 'name email campusLocation')
      .populate('recoveredBy', 'name campusLocation');

    return res.json({ message: 'Report status updated by admin.', report: populated });
  } catch (error) {
    return next(error);
  }
};

export const deleteAdminReport = async (req, res, next) => {
  try {
    const report = await Report.findById(req.params.id);
    if (!report) {
      return res.status(404).json({ message: 'Report not found.' });
    }

    const reporterId = report.reporter;
    const reportTitle = report.title;
    const reportType = report.type;

    await Promise.all([
      ContactMessage.deleteMany({ report: report._id }),
      report.deleteOne(),
    ]);

    if (reporterId) {
      await createNotification({
        recipient: reporterId,
        title: `Report removed: "${reportTitle}"`,
        message: `An administrator removed your ${reportType} item report "${reportTitle}".`,
        type: 'admin',
        relatedReport: null,
      });
    }

    return res.json({ message: 'Report removed by admin.' });
  } catch (error) {
    return next(error);
  }
};
