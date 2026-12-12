import mongoose from 'mongoose';
import Report from '../models/Report.js';
import Product from '../models/Product.js';
import Cart from '../models/Cart.js';
import Order from '../models/Order.js';
import Notification from '../models/Notification.js';
import ContactMessage from '../models/ContactMessage.js';
import { createNotification } from './notificationController.js';

const escapeRegex = (str) => String(str).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const asString = (val, fallback = '') => (typeof val === 'string' ? val : fallback);

export const getPublicSummary = async (_req, res, next) => {
  try {
    const [openLostCount, openFoundCount, recoveredCount, productsCount, recentReports] =
      await Promise.all([
        Report.countDocuments({ type: 'lost', status: { $ne: 'recovered' } }),
        Report.countDocuments({ type: 'found', status: { $ne: 'recovered' } }),
        Report.countDocuments({ status: 'recovered' }),
        Product.countDocuments({ status: 'available', stock: { $gt: 0 } }),
        Report.find({ status: { $ne: 'recovered' } })
          .select('type title category location dateOccurred image status reward')
          .sort({ createdAt: -1 })
          .limit(6),
      ]);

    return res.json({
      stats: {
        openLostCount,
        openFoundCount,
        recoveredCount,
        productsCount,
      },
      recentReports,
    });
  } catch (error) {
    return next(error);
  }
};

const sanitizeReporter = (reporter, contactPreference) => {
  if (!reporter) return null;
  const allowPhone =
    contactPreference === 'phone' || Boolean(reporter.settings?.showPhoneOnReports);

  return {
    _id: reporter._id,
    name: reporter.name,
    email: contactPreference === 'email' ? reporter.email : undefined,
    phone: allowPhone ? reporter.phone : undefined,
    campusLocation: reporter.campusLocation,
  };
};

const filterClaimsForViewer = (claims = [], reporterId, viewer) => {
  if (!viewer) return [];
  const isOwner = reporterId && reporterId.toString() === viewer._id.toString();
  const isAdmin = viewer.role === 'admin';
  if (isOwner || isAdmin) {
    return claims;
  }
  return claims.filter((claim) => {
    const claimantId = claim.claimant?._id || claim.claimant;
    return claimantId && claimantId.toString() === viewer._id.toString();
  });
};

export const applyReportStatusTransition = (report, status, recoveryNote) => {
  report.status = status;

  if (recoveryNote !== undefined) {
    report.recoveryNote = String(recoveryNote).trim();
  }

  if (status === 'recovered') {
    report.recoveredAt = report.recoveredAt || new Date();
    report.claims.forEach((claim) => {
      if (claim.status === 'pending') {
        claim.status = 'rejected';
      }
    });
  } else {
    report.recoveredAt = null;
    report.recoveredBy = null;
  }
};

export const getDashboardStats = async (req, res, next) => {
  try {
    const userId = req.user._id;

    const [
      openLostCount,
      openFoundCount,
      recoveredTotalCount,
      availableProductsCount,
      myLostCount,
      myFoundCount,
      myRecoveredCount,
      myProductsCount,
      myOrdersCount,
      unreadNotificationsCount,
      unreadMessagesCount,
      cart,
      rawRecentReports,
      recentProducts,
    ] = await Promise.all([
      Report.countDocuments({ type: 'lost', status: { $ne: 'recovered' } }),
      Report.countDocuments({ type: 'found', status: { $ne: 'recovered' } }),
      Report.countDocuments({ status: 'recovered' }),
      Product.countDocuments({ status: 'available', stock: { $gt: 0 } }),
      Report.countDocuments({ reporter: userId, type: 'lost' }),
      Report.countDocuments({ reporter: userId, type: 'found' }),
      Report.countDocuments({ reporter: userId, status: 'recovered' }),
      Product.countDocuments({ seller: userId }),
      Order.countDocuments({ user: userId }),
      Notification.countDocuments({ recipient: userId, isRead: false }),
      ContactMessage.countDocuments({ recipient: userId, status: 'open' }),
      Cart.findOne({ user: userId }),
      Report.find()
        .select('-claims')
        .populate('reporter', 'name campusLocation')
        .sort({ createdAt: -1 })
        .limit(6),
      Product.find({ status: 'available', stock: { $gt: 0 } })
        .populate('seller', 'name campusLocation')
        .sort({ createdAt: -1 })
        .limit(4),
    ]);

    const cartItemsCount = cart
      ? cart.items.reduce((sum, item) => sum + item.quantity, 0)
      : 0;

    return res.json({
      community: {
        openLostCount,
        openFoundCount,
        recoveredTotalCount,
        availableProductsCount,
      },
      personal: {
        myLostCount,
        myFoundCount,
        myRecoveredCount,
        myProductsCount,
        myOrdersCount,
        cartItemsCount,
        unreadNotificationsCount,
        unreadMessagesCount,
      },
      recentReports: rawRecentReports,
      recentProducts,
    });
  } catch (error) {
    return next(error);
  }
};

export const getReports = async (req, res, next) => {
  try {
    const type = asString(req.query.type);
    const category = asString(req.query.category);
    const status = asString(req.query.status);
    const search = asString(req.query.search);
    const location = asString(req.query.location);
    const sort = asString(req.query.sort, 'newest');

    const filter = {};
    if (type && ['lost', 'found'].includes(type)) {
      filter.type = type;
    }
    if (category && category !== 'All') {
      filter.category = category;
    }
    if (status && status !== 'All') {
      filter.status = status;
    }
    if (location.trim()) {
      filter.location = new RegExp(escapeRegex(location.trim()), 'i');
    }
    if (search.trim()) {
      const regex = new RegExp(escapeRegex(search.trim()), 'i');
      filter.$or = [{ title: regex }, { description: regex }, { location: regex }];
    }

    let sortOption = { createdAt: -1 };
    if (sort === 'oldest') sortOption = { createdAt: 1 };
    if (sort === 'reward_desc') sortOption = { reward: -1, createdAt: -1 };

    const rawReports = await Report.find(filter)
      .populate('reporter', 'name email phone campusLocation settings')
      .populate('claims.claimant', 'name campusLocation')
      .sort(sortOption);

    const reports = rawReports.map((doc) => {
      const obj = doc.toObject();
      obj.reporter = sanitizeReporter(doc.reporter, doc.contactPreference);
      obj.claims = filterClaimsForViewer(obj.claims, doc.reporter?._id, req.user);
      return obj;
    });

    return res.json({ reports });
  } catch (error) {
    return next(error);
  }
};

export const getMyReports = async (req, res, next) => {
  try {
    const reports = await Report.find({ reporter: req.user._id })
      .populate('claims.claimant', 'name campusLocation')
      .populate('recoveredBy', 'name campusLocation')
      .sort({ createdAt: -1 });

    const rawClaimedReports = await Report.find({
      'claims.claimant': req.user._id,
      reporter: { $ne: req.user._id },
    })
      .populate('reporter', 'name campusLocation')
      .populate('claims.claimant', 'name campusLocation')
      .sort({ createdAt: -1 });

    const claimedReports = rawClaimedReports.map((doc) => {
      const obj = doc.toObject();
      obj.claims = filterClaimsForViewer(obj.claims, doc.reporter?._id, req.user);
      return obj;
    });

    return res.json({ reports, claimedReports });
  } catch (error) {
    return next(error);
  }
};

export const getReportById = async (req, res, next) => {
  try {
    const claimantFields = req.user.role === 'admin' ? 'name email campusLocation' : 'name campusLocation';

    const doc = await Report.findById(req.params.id)
      .populate('reporter', 'name email phone campusLocation settings')
      .populate('claims.claimant', claimantFields)
      .populate('recoveredBy', 'name campusLocation');

    if (!doc) {
      return res.status(404).json({ message: 'Report not found.' });
    }

    const report = doc.toObject();
    report.reporter = sanitizeReporter(doc.reporter, doc.contactPreference);
    report.claims = filterClaimsForViewer(report.claims, doc.reporter?._id, req.user);

    return res.json({ report });
  } catch (error) {
    return next(error);
  }
};

export const createReport = async (req, res, next) => {
  try {
    const {
      type,
      title,
      description,
      category,
      location,
      dateOccurred,
      reward = 0,
      identifyingDetails = '',
      contactPreference = 'platform',
      imageUrl = '',
    } = req.body;

    if (
      typeof type !== 'string' ||
      typeof title !== 'string' ||
      typeof description !== 'string' ||
      typeof category !== 'string' ||
      typeof location !== 'string' ||
      !type.trim() ||
      !title.trim() ||
      !description.trim() ||
      !category.trim() ||
      !location.trim() ||
      !dateOccurred
    ) {
      return res.status(400).json({
        message: 'Type, title, description, category, location, and date are required.',
      });
    }

    if (
      typeof identifyingDetails !== 'string' ||
      typeof contactPreference !== 'string' ||
      typeof imageUrl !== 'string'
    ) {
      return res.status(400).json({ message: 'Invalid report field type.' });
    }

    const parsedDate = new Date(dateOccurred);
    if (Number.isNaN(parsedDate.getTime())) {
      return res.status(400).json({ message: 'Please provide a valid dateOccurred.' });
    }

    const image = req.file ? `/uploads/${req.file.filename}` : imageUrl.trim();

    const report = await Report.create({
      type: type.trim(),
      title: title.trim(),
      description: description.trim(),
      category: category.trim(),
      location: location.trim(),
      dateOccurred: parsedDate,
      reward: Number(reward) || 0,
      identifyingDetails: identifyingDetails.trim(),
      contactPreference: contactPreference.trim(),
      image,
      reporter: req.user._id,
    });

    const populated = await report.populate('reporter', 'name campusLocation');
    return res.status(201).json({ report: populated });
  } catch (error) {
    return next(error);
  }
};

export const updateReport = async (req, res, next) => {
  try {
    const report = await Report.findById(req.params.id);
    if (!report) {
      return res.status(404).json({ message: 'Report not found.' });
    }

    if (!report.reporter.equals(req.user._id)) {
      return res.status(403).json({ message: 'You can only edit your own reports.' });
    }

    const {
      title,
      description,
      category,
      location,
      dateOccurred,
      reward,
      identifyingDetails,
      contactPreference,
      status,
      recoveryNote,
      imageUrl,
      removeImage,
    } = req.body;

    for (const [key, val] of Object.entries({
      title,
      description,
      category,
      location,
      identifyingDetails,
      contactPreference,
      status,
      recoveryNote,
      imageUrl,
    })) {
      if (val !== undefined && typeof val !== 'string') {
        return res.status(400).json({ message: `Invalid value for ${key}.` });
      }
    }

    if (status !== undefined && !['open', 'claimed', 'recovered'].includes(status)) {
      return res.status(400).json({ message: 'Invalid status value.' });
    }

    if (dateOccurred !== undefined) {
      const parsedDate = new Date(dateOccurred);
      if (Number.isNaN(parsedDate.getTime())) {
        return res.status(400).json({ message: 'Please provide a valid dateOccurred.' });
      }
      report.dateOccurred = parsedDate;
    }

    if (title !== undefined) report.title = title.trim();
    if (description !== undefined) report.description = description.trim();
    if (category !== undefined) report.category = category;
    if (location !== undefined) report.location = location.trim();
    if (reward !== undefined) report.reward = Number(reward) || 0;
    if (identifyingDetails !== undefined) {
      report.identifyingDetails = identifyingDetails.trim();
    }
    if (contactPreference !== undefined) report.contactPreference = contactPreference;

    const previousStatus = report.status;
    if (status !== undefined) {
      applyReportStatusTransition(report, status, recoveryNote);
    } else if (recoveryNote !== undefined) {
      report.recoveryNote = recoveryNote.trim();
    }

    const shouldRemoveImage = removeImage === 'true' || removeImage === true;
    if (req.file) {
      report.image = `/uploads/${req.file.filename}`;
    } else if (shouldRemoveImage) {
      report.image = '';
    } else if (typeof imageUrl === 'string' && imageUrl.trim() !== '') {
      report.image = imageUrl.trim();
    }

    await report.save();

    if (status !== undefined && report.status !== previousStatus && report.claims?.length > 0) {
      const uniqueClaimants = [
        ...new Set(report.claims.map((c) => c.claimant?.toString()).filter(Boolean)),
      ];
      await Promise.all(
        uniqueClaimants.map((claimantId) =>
          createNotification({
            recipient: claimantId,
            title: `Status updated: "${report.title}"`,
            message: `The report status was changed to "${report.status}".`,
            type: 'status_update',
            relatedReport: report._id,
          })
        )
      );
    }

    const populated = await Report.findById(report._id)
      .populate('reporter', 'name campusLocation')
      .populate('claims.claimant', 'name campusLocation')
      .populate('recoveredBy', 'name campusLocation');

    return res.json({ report: populated });
  } catch (error) {
    return next(error);
  }
};

export const submitClaim = async (req, res, next) => {
  try {
    const { note } = req.body;
    if (typeof note !== 'string' || !note.trim()) {
      return res.status(400).json({ message: 'Please provide verification or return details.' });
    }

    const report = await Report.findById(req.params.id);
    if (!report) {
      return res.status(404).json({ message: 'Report not found.' });
    }

    if (report.reporter.equals(req.user._id)) {
      return res.status(400).json({ message: 'You cannot submit a claim on your own report.' });
    }

    if (report.status === 'recovered') {
      return res.status(400).json({ message: 'This item has already been marked as recovered.' });
    }

    report.claims.push({
      claimant: req.user._id,
      note: note.trim(),
      status: 'pending',
    });

    if (report.status === 'open') {
      report.status = 'claimed';
    }

    await report.save();

    await createNotification({
      recipient: report.reporter,
      title: `New claim on "${report.title}"`,
      message: `${req.user.name} submitted a verification claim: "${note.trim().slice(0, 120)}"`,
      type: 'claim',
      relatedReport: report._id,
    });

    const populatedDoc = await Report.findById(report._id)
      .populate('reporter', 'name campusLocation')
      .populate('claims.claimant', 'name campusLocation');

    const populated = populatedDoc.toObject();
    populated.claims = filterClaimsForViewer(populated.claims, populatedDoc.reporter?._id, req.user);

    return res.status(201).json({
      message: 'Claim submitted. The reporter will review your details.',
      report: populated,
    });
  } catch (error) {
    return next(error);
  }
};

export const resolveClaim = async (req, res, next) => {
  try {
    const { action } = req.body; // 'approved' or 'rejected'
    if (typeof action !== 'string' || !['approved', 'rejected'].includes(action)) {
      return res.status(400).json({ message: 'Action must be approved or rejected.' });
    }

    if (
      !mongoose.Types.ObjectId.isValid(req.params.id) ||
      !mongoose.Types.ObjectId.isValid(req.params.claimId)
    ) {
      return res.status(400).json({ message: 'Invalid report or claim identifier.' });
    }

    const report = await Report.findById(req.params.id);
    if (!report) {
      return res.status(404).json({ message: 'Report not found.' });
    }

    if (!report.reporter.equals(req.user._id)) {
      return res.status(403).json({ message: 'Only the report author can resolve claims.' });
    }

    const targetClaim = report.claims.id(req.params.claimId);
    if (!targetClaim) {
      return res.status(404).json({ message: 'Claim not found.' });
    }

    if (action === 'approved') {
      const approvedReport = await Report.findOneAndUpdate(
        {
          _id: req.params.id,
          reporter: req.user._id,
          status: { $ne: 'recovered' },
          claims: { $elemMatch: { _id: targetClaim._id, status: 'pending' } },
        },
        {
          $set: {
            status: 'recovered',
            recoveredBy: targetClaim.claimant,
            recoveredAt: new Date(),
            'claims.$[target].status': 'approved',
          },
        },
        {
          new: true,
          arrayFilters: [{ 'target._id': targetClaim._id, 'target.status': 'pending' }],
        }
      );

      if (!approvedReport) {
        return res.status(409).json({
          message: 'This report is already recovered or the claim has already been resolved.',
        });
      }

      await Report.updateOne(
        { _id: approvedReport._id },
        { $set: { 'claims.$[other].status': 'rejected' } },
        {
          arrayFilters: [
            { 'other._id': { $ne: targetClaim._id }, 'other.status': 'pending' },
          ],
        }
      );
    } else {
      const rejectedReport = await Report.findOneAndUpdate(
        {
          _id: req.params.id,
          reporter: req.user._id,
          claims: { $elemMatch: { _id: targetClaim._id, status: 'pending' } },
        },
        {
          $set: {
            'claims.$.status': 'rejected',
          },
        },
        { new: true }
      );

      if (!rejectedReport) {
        return res.status(409).json({
          message: 'This claim has already been resolved.',
        });
      }

      const hasPending = rejectedReport.claims.some((c) => c.status === 'pending');
      if (!hasPending && rejectedReport.status === 'claimed') {
        await Report.findOneAndUpdate(
          {
            _id: rejectedReport._id,
            status: 'claimed',
            'claims.status': { $ne: 'pending' },
          },
          {
            $set: {
              status: 'open',
              recoveredBy: null,
              recoveredAt: null,
            },
          }
        );
      }
    }

    await createNotification({
      recipient: targetClaim.claimant,
      title:
        action === 'approved'
          ? `Claim approved for "${report.title}"`
          : `Claim update for "${report.title}"`,
      message:
        action === 'approved'
          ? `Your verification claim was approved and the item is marked recovered.`
          : `Your verification claim was declined by the reporter.`,
      type: 'status_update',
      relatedReport: report._id,
    });

    const populated = await Report.findById(report._id)
      .populate('reporter', 'name campusLocation')
      .populate('claims.claimant', 'name campusLocation')
      .populate('recoveredBy', 'name campusLocation');

    return res.json({
      message: action === 'approved' ? 'Item marked as recovered!' : 'Claim rejected.',
      report: populated,
    });
  } catch (error) {
    return next(error);
  }
};

export const markReportStatus = async (req, res, next) => {
  try {
    const { status, recoveryNote } = req.body;
    if (typeof status !== 'string' || !['open', 'claimed', 'recovered'].includes(status)) {
      return res.status(400).json({ message: 'Invalid status value.' });
    }
    if (recoveryNote !== undefined && typeof recoveryNote !== 'string') {
      return res.status(400).json({ message: 'Invalid recoveryNote value.' });
    }

    const report = await Report.findById(req.params.id);
    if (!report) {
      return res.status(404).json({ message: 'Report not found.' });
    }

    if (!report.reporter.equals(req.user._id)) {
      return res.status(403).json({ message: 'Only the report author can update status.' });
    }

    applyReportStatusTransition(report, status, recoveryNote);
    await report.save();

    if (report.claims?.length > 0) {
      const uniqueClaimants = [
        ...new Set(report.claims.map((c) => c.claimant?.toString()).filter(Boolean)),
      ];
      await Promise.all(
        uniqueClaimants.map((claimantId) =>
          createNotification({
            recipient: claimantId,
            title: `Status updated: "${report.title}"`,
            message: `The report status was changed to "${status}".`,
            type: 'status_update',
            relatedReport: report._id,
          })
        )
      );
    }

    const populated = await Report.findById(report._id)
      .populate('reporter', 'name campusLocation')
      .populate('claims.claimant', 'name campusLocation')
      .populate('recoveredBy', 'name campusLocation');

    return res.json({ message: 'Report status updated.', report: populated });
  } catch (error) {
    return next(error);
  }
};

export const deleteReport = async (req, res, next) => {
  try {
    const report = await Report.findById(req.params.id);
    if (!report) {
      return res.status(404).json({ message: 'Report not found.' });
    }

    if (!report.reporter.equals(req.user._id)) {
      return res.status(403).json({ message: 'You can only delete your own reports.' });
    }

    await Promise.all([
      ContactMessage.deleteMany({ report: report._id }),
      Notification.deleteMany({ relatedReport: report._id }),
      report.deleteOne(),
    ]);

    return res.json({ message: 'Report deleted.' });
  } catch (error) {
    return next(error);
  }
};
