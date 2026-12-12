import crypto from 'crypto';
import User from '../models/User.js';
import { formatUserResponse } from './authController.js';

const detectCardBrand = (digits) => {
  if (digits.startsWith('4')) return 'Visa';
  if (/^5[1-5]/.test(digits) || /^2[2-7]/.test(digits)) return 'Mastercard';
  if (/^3[47]/.test(digits)) return 'Amex';
  if (/^(60|65|81|82|508)/.test(digits)) return 'RuPay';
  return 'Other';
};

export const updateProfile = async (req, res, next) => {
  try {
    const { name, email, phone, campusLocation, bio, department } = req.body;

    for (const [key, val] of Object.entries({
      name,
      email,
      phone,
      campusLocation,
      bio,
      department,
    })) {
      if (val !== undefined && typeof val !== 'string') {
        return res.status(400).json({ message: `Invalid value for ${key}.` });
      }
    }

    const user = await User.findById(req.user._id);

    if (!user) {
      return res.status(404).json({ message: 'User not found.' });
    }

    if (email && email.toLowerCase().trim() !== user.email) {
      const emailTaken = await User.findOne({
        email: email.toLowerCase().trim(),
        _id: { $ne: user._id },
      });
      if (emailTaken) {
        return res.status(409).json({ message: 'That email address is already in use.' });
      }
      user.email = email.toLowerCase().trim();
    }

    if (name !== undefined) user.name = name.trim();
    if (phone !== undefined) user.phone = phone.trim();
    if (campusLocation !== undefined) user.campusLocation = campusLocation.trim();
    if (bio !== undefined) user.bio = bio.trim();
    if (department !== undefined) user.department = department.trim();

    await user.save();

    return res.json({
      message: 'Profile updated successfully.',
      user: formatUserResponse(user),
    });
  } catch (error) {
    return next(error);
  }
};

export const updatePassword = async (req, res, next) => {
  try {
    const { currentPassword, newPassword } = req.body;

    if (
      typeof currentPassword !== 'string' ||
      typeof newPassword !== 'string' ||
      !currentPassword ||
      !newPassword
    ) {
      return res.status(400).json({ message: 'Current and new passwords must be valid strings.' });
    }

    if (newPassword.length < 6) {
      return res.status(400).json({ message: 'New password must be at least 6 characters.' });
    }

    const user = await User.findById(req.user._id).select('+password');
    if (!user) {
      return res.status(404).json({ message: 'User not found.' });
    }

    const isMatch = await user.matchPassword(currentPassword);
    if (!isMatch) {
      return res.status(400).json({ message: 'Current password is incorrect.' });
    }

    user.password = newPassword;
    await user.save();

    return res.json({ message: 'Password updated successfully.' });
  } catch (error) {
    return next(error);
  }
};

export const updateSettings = async (req, res, next) => {
  try {
    const { emailNotifications, recoveryAlerts, showPhoneOnReports, compactCards } = req.body;
    const user = await User.findById(req.user._id);

    if (!user) {
      return res.status(404).json({ message: 'User not found.' });
    }

    if (emailNotifications !== undefined) {
      user.settings.emailNotifications = Boolean(emailNotifications);
    }
    if (recoveryAlerts !== undefined) {
      user.settings.recoveryAlerts = Boolean(recoveryAlerts);
    }
    if (showPhoneOnReports !== undefined) {
      user.settings.showPhoneOnReports = Boolean(showPhoneOnReports);
    }
    if (compactCards !== undefined) {
      user.settings.compactCards = Boolean(compactCards);
    }

    await user.save();

    return res.json({
      message: 'Preferences saved.',
      settings: user.settings,
    });
  } catch (error) {
    return next(error);
  }
};

export const getPaymentMethods = async (req, res, next) => {
  try {
    const user = await User.findById(req.user._id);
    if (!user) {
      return res.status(404).json({ message: 'User not found.' });
    }
    return res.json({ paymentMethods: user.paymentMethods || [] });
  } catch (error) {
    return next(error);
  }
};

export const addPaymentMethod = async (req, res, next) => {
  try {
    const {
      label,
      brand,
      cardNumber,
      upiId,
      expiryMonth = '',
      expiryYear = '',
      cardHolderName,
      isDefault = false,
    } = req.body;

    if (
      typeof label !== 'string' ||
      typeof cardHolderName !== 'string' ||
      !label.trim() ||
      !cardHolderName.trim()
    ) {
      return res.status(400).json({ message: 'Method label and holder name are required.' });
    }
    if (brand !== undefined && typeof brand !== 'string') {
      return res.status(400).json({ message: 'Invalid payment brand.' });
    }
    if (upiId !== undefined && typeof upiId !== 'string') {
      return res.status(400).json({ message: 'Invalid UPI ID format.' });
    }
    if (cardNumber !== undefined && typeof cardNumber !== 'string' && typeof cardNumber !== 'number') {
      return res.status(400).json({ message: 'Invalid card number format.' });
    }

    const user = await User.findById(req.user._id);
    if (!user) {
      return res.status(404).json({ message: 'User not found.' });
    }

    let resolvedBrand = brand || 'Visa';
    let last4 = '';

    if (resolvedBrand === 'UPI') {
      if (!upiId || !/^[\w.\-]{2,}@[a-zA-Z]{2,}$/.test(upiId.trim())) {
        return res.status(400).json({ message: 'Please enter a valid UPI ID (e.g., name@bank).' });
      }
      const trimmedUpi = upiId.trim();
      const [handle, provider] = trimmedUpi.split('@');
      const maskedHandle = handle.length > 3 ? `${handle.slice(0, 2)}***` : `${handle[0]}***`;
      last4 = `${maskedHandle}@${provider}`.slice(0, 12);
    } else {
      const digits = String(cardNumber || '').replace(/\D/g, '');
      if (digits.length < 13 || digits.length > 19) {
        return res.status(400).json({ message: 'Card number must be between 13 and 19 digits.' });
      }
      const monthNum = Number(expiryMonth);
      const yearNum = Number(expiryYear);
      const currentYear = new Date().getFullYear();
      if (!monthNum || monthNum < 1 || monthNum > 12) {
        return res.status(400).json({ message: 'Expiry month must be between 01 and 12.' });
      }
      if (!yearNum || yearNum < currentYear || yearNum > currentYear + 20) {
        return res.status(400).json({ message: 'Please provide a valid future expiry year.' });
      }
      resolvedBrand = brand && brand !== 'Auto' ? brand : detectCardBrand(digits);
      last4 = digits.slice(-4);
    }

    // Never store raw card numbers or CVV; store only masked last4 + cryptographic token hash
    const tokenHash = crypto
      .createHash('sha256')
      .update(`${user._id}:${crypto.randomUUID()}:${last4}`)
      .digest('hex');

    const shouldBeDefault = Boolean(isDefault) || user.paymentMethods.length === 0;
    if (shouldBeDefault) {
      user.paymentMethods.forEach((method) => {
        method.isDefault = false;
      });
    }

    user.paymentMethods.push({
      label: label.trim(),
      brand: resolvedBrand,
      last4,
      expiryMonth: resolvedBrand === 'UPI' ? '' : String(expiryMonth).padStart(2, '0'),
      expiryYear: resolvedBrand === 'UPI' ? '' : String(expiryYear),
      cardHolderName: cardHolderName.trim(),
      tokenHash,
      isDefault: shouldBeDefault,
    });

    await user.save();

    return res.status(201).json({
      message: 'Payment method saved securely.',
      paymentMethods: user.paymentMethods,
    });
  } catch (error) {
    return next(error);
  }
};

export const setDefaultPaymentMethod = async (req, res, next) => {
  try {
    const { methodId } = req.params;
    const user = await User.findById(req.user._id);
    if (!user) {
      return res.status(404).json({ message: 'User not found.' });
    }

    const target = user.paymentMethods.id(methodId);
    if (!target) {
      return res.status(404).json({ message: 'Payment method not found.' });
    }

    user.paymentMethods.forEach((method) => {
      method.isDefault = method._id.equals(target._id);
    });

    await user.save();
    return res.json({
      message: 'Default payment method updated.',
      paymentMethods: user.paymentMethods,
    });
  } catch (error) {
    return next(error);
  }
};

export const deletePaymentMethod = async (req, res, next) => {
  try {
    const { methodId } = req.params;
    const user = await User.findById(req.user._id);
    if (!user) {
      return res.status(404).json({ message: 'User not found.' });
    }

    const target = user.paymentMethods.id(methodId);
    if (!target) {
      return res.status(404).json({ message: 'Payment method not found.' });
    }

    const wasDefault = target.isDefault;
    target.deleteOne();

    if (wasDefault && user.paymentMethods.length > 0) {
      user.paymentMethods[0].isDefault = true;
    }

    await user.save();
    return res.json({
      message: 'Payment method removed.',
      paymentMethods: user.paymentMethods,
    });
  } catch (error) {
    return next(error);
  }
};
