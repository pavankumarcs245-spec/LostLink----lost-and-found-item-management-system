import mongoose from 'mongoose';
import ContactMessage from '../models/ContactMessage.js';
import Report from '../models/Report.js';
import User from '../models/User.js';
import { createNotification } from './notificationController.js';

const USER_PUBLIC_FIELDS = 'name campusLocation role';
const REPORT_MESSAGE_FIELDS = 'title type status image category';

export const sendContactMessage = async (req, res, next) => {
  try {
    const { reportId, recipientId, subject, message } = req.body;
    if (
      typeof reportId !== 'string' ||
      !mongoose.Types.ObjectId.isValid(reportId) ||
      typeof message !== 'string' ||
      !message.trim()
    ) {
      return res.status(400).json({ message: 'Valid report ID and message text are required.' });
    }
    if (subject !== undefined && typeof subject !== 'string') {
      return res.status(400).json({ message: 'Subject must be a valid string.' });
    }
    if (recipientId !== undefined && typeof recipientId !== 'string') {
      return res.status(400).json({ message: 'Recipient ID must be a valid string.' });
    }

    const report = await Report.findById(reportId);
    if (!report) {
      return res.status(404).json({ message: 'Report not found.' });
    }

    const isOwner = report.reporter.equals(req.user._id);
    let targetRecipientId;

    if (!isOwner) {
      if (recipientId && !report.reporter.equals(recipientId)) {
        return res.status(403).json({
          message: 'You can only send contact messages directly to the report owner.',
        });
      }
      targetRecipientId = report.reporter;
    } else {
      if (!recipientId) {
        return res.status(400).json({
          message: 'Recipient ID is required when messaging an inquirer or claimant.',
        });
      }
      if (!mongoose.Types.ObjectId.isValid(recipientId)) {
        return res.status(400).json({ message: 'Invalid recipient identifier.' });
      }
      if (req.user._id.equals(recipientId)) {
        return res.status(400).json({ message: 'You cannot send a contact message to yourself.' });
      }

      const [hasPriorMessage, hasClaim] = await Promise.all([
        ContactMessage.exists({ report: report._id, sender: recipientId }),
        Promise.resolve(
          report.claims.some((claim) => claim.claimant && claim.claimant.equals(recipientId))
        ),
      ]);

      if (!hasPriorMessage && !hasClaim) {
        return res.status(403).json({
          message:
            'As the report owner, you can only message users who have inquired about or claimed this report.',
        });
      }
      targetRecipientId = recipientId;
    }

    if (req.user._id.equals(targetRecipientId)) {
      return res.status(400).json({ message: 'You cannot send a contact message to yourself.' });
    }

    const recipientUser = await User.findById(targetRecipientId).select('name isActive');
    if (!recipientUser) {
      return res.status(404).json({ message: 'Recipient user not found.' });
    }
    if (recipientUser.isActive === false) {
      return res.status(400).json({ message: 'Recipient account is currently suspended.' });
    }

    const doc = await ContactMessage.create({
      report: report._id,
      sender: req.user._id,
      recipient: recipientUser._id,
      subject: (subject || `Inquiry about: ${report.title}`).trim(),
      message: message.trim(),
    });

    await createNotification({
      recipient: recipientUser._id,
      title: `New message from ${req.user.name}`,
      message: `Regarding "${report.title}": ${message.trim().slice(0, 120)}`,
      type: 'message',
      relatedReport: report._id,
    });

    const populated = await ContactMessage.findById(doc._id)
      .populate('report', REPORT_MESSAGE_FIELDS)
      .populate('sender', USER_PUBLIC_FIELDS)
      .populate('recipient', USER_PUBLIC_FIELDS);

    return res.status(201).json({
      message: isOwner
        ? 'Message sent to the inquirer.'
        : 'Message sent to the item reporter.',
      contactMessage: populated,
    });
  } catch (error) {
    return next(error);
  }
};

export const getMyMessages = async (req, res, next) => {
  try {
    const [received, sent] = await Promise.all([
      ContactMessage.find({ recipient: req.user._id })
        .populate('report', REPORT_MESSAGE_FIELDS)
        .populate('sender', USER_PUBLIC_FIELDS)
        .populate('recipient', USER_PUBLIC_FIELDS)
        .sort({ createdAt: -1 }),
      ContactMessage.find({ sender: req.user._id })
        .populate('report', REPORT_MESSAGE_FIELDS)
        .populate('sender', USER_PUBLIC_FIELDS)
        .populate('recipient', USER_PUBLIC_FIELDS)
        .sort({ createdAt: -1 }),
    ]);

    const openCount = received.filter((m) => m.status === 'open').length;

    return res.json({ received, sent, openCount });
  } catch (error) {
    return next(error);
  }
};

export const getReportMessages = async (req, res, next) => {
  try {
    const { reportId } = req.params;
    const reportExists = await Report.exists({ _id: reportId });
    if (!reportExists) {
      return res.status(404).json({ message: 'Report not found.' });
    }

    const messages = await ContactMessage.find({
      report: reportId,
      $or: [{ sender: req.user._id }, { recipient: req.user._id }],
    })
      .populate('report', REPORT_MESSAGE_FIELDS)
      .populate('sender', USER_PUBLIC_FIELDS)
      .populate('recipient', USER_PUBLIC_FIELDS)
      .sort({ createdAt: 1 });

    return res.json({ messages });
  } catch (error) {
    return next(error);
  }
};

export const replyToMessage = async (req, res, next) => {
  try {
    const { reply } = req.body;
    if (typeof reply !== 'string' || !reply.trim()) {
      return res.status(400).json({ message: 'Reply text is required.' });
    }

    const msg = await ContactMessage.findById(req.params.id).populate('report', 'title');
    if (!msg) {
      return res.status(404).json({ message: 'Message not found.' });
    }

    if (!msg.recipient.equals(req.user._id)) {
      return res.status(403).json({ message: 'Only the recipient can reply to this inquiry.' });
    }

    const originalSender = await User.findById(msg.sender).select('isActive');
    if (!originalSender) {
      return res.status(404).json({ message: 'Original sender account no longer exists.' });
    }
    if (originalSender.isActive === false) {
      return res.status(400).json({ message: 'Original sender account is currently suspended.' });
    }

    msg.reply = reply.trim();
    msg.repliedAt = new Date();
    msg.status = 'replied';
    await msg.save();

    await createNotification({
      recipient: msg.sender,
      title: `${req.user.name} replied to your inquiry`,
      message: `On "${msg.report?.title || 'Report'}": ${reply.trim().slice(0, 120)}`,
      type: 'message',
      relatedReport: msg.report?._id || null,
    });

    const populated = await ContactMessage.findById(msg._id)
      .populate('report', REPORT_MESSAGE_FIELDS)
      .populate('sender', USER_PUBLIC_FIELDS)
      .populate('recipient', USER_PUBLIC_FIELDS);

    return res.json({ message: 'Reply sent.', contactMessage: populated });
  } catch (error) {
    return next(error);
  }
};
