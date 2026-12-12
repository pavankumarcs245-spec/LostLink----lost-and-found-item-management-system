import Notification from '../models/Notification.js';

export const createNotification = async ({
  recipient,
  title,
  message,
  type = 'status_update',
  relatedReport = null,
}) => {
  if (!recipient) return null;
  try {
    return await Notification.create({
      recipient,
      title,
      message,
      type,
      relatedReport,
    });
  } catch (err) {
    console.error('Notification creation error:', err.message);
    return null;
  }
};

export const getMyNotifications = async (req, res, next) => {
  try {
    const unreadOnly = req.query.unreadOnly === 'true' || req.query.unreadOnly === true;
    const filter = { recipient: req.user._id };
    if (unreadOnly) {
      filter.isRead = false;
    }

    const [notifications, unreadCount] = await Promise.all([
      Notification.find(filter)
        .populate('relatedReport', 'title type status')
        .sort({ createdAt: -1 })
        .limit(40),
      Notification.countDocuments({ recipient: req.user._id, isRead: false }),
    ]);

    return res.json({ notifications, unreadCount });
  } catch (error) {
    return next(error);
  }
};

export const markNotificationRead = async (req, res, next) => {
  try {
    const notification = await Notification.findOneAndUpdate(
      { _id: req.params.id, recipient: req.user._id },
      { $set: { isRead: true } },
      { new: true }
    );

    if (!notification) {
      return res.status(404).json({ message: 'Notification not found.' });
    }

    const unreadCount = await Notification.countDocuments({
      recipient: req.user._id,
      isRead: false,
    });

    return res.json({ notification, unreadCount });
  } catch (error) {
    return next(error);
  }
};

export const markAllNotificationsRead = async (req, res, next) => {
  try {
    await Notification.updateMany(
      { recipient: req.user._id, isRead: false },
      { $set: { isRead: true } }
    );
    return res.json({ message: 'All notifications marked as read.', unreadCount: 0 });
  } catch (error) {
    return next(error);
  }
};

export const deleteNotification = async (req, res, next) => {
  try {
    const deleted = await Notification.findOneAndDelete({
      _id: req.params.id,
      recipient: req.user._id,
    });

    if (!deleted) {
      return res.status(404).json({ message: 'Notification not found.' });
    }

    const unreadCount = await Notification.countDocuments({
      recipient: req.user._id,
      isRead: false,
    });

    return res.json({ message: 'Notification deleted.', unreadCount });
  } catch (error) {
    return next(error);
  }
};
