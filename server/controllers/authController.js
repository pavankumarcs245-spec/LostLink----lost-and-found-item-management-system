import User from '../models/User.js';
import generateToken from '../utils/generateToken.js';

export const formatUserResponse = (user) => ({
  _id: user._id,
  name: user.name,
  email: user.email,
  phone: user.phone,
  role: user.role,
  isActive: user.isActive !== false,
  campusLocation: user.campusLocation,
  bio: user.bio || '',
  department: user.department || '',
  settings: user.settings,
  paymentMethods: user.paymentMethods || [],
  createdAt: user.createdAt,
});

export const registerUser = async (req, res, next) => {
  try {
    const {
      name,
      email,
      password,
      phone = '',
      campusLocation = 'Main Campus',
      bio = '',
      department = '',
    } = req.body;

    if (
      typeof name !== 'string' ||
      typeof email !== 'string' ||
      typeof password !== 'string' ||
      !name.trim() ||
      !email.trim() ||
      !password
    ) {
      return res
        .status(400)
        .json({ message: 'Name, email, and password must be valid non-empty strings.' });
    }

    if (
      typeof phone !== 'string' ||
      typeof campusLocation !== 'string' ||
      typeof bio !== 'string' ||
      typeof department !== 'string'
    ) {
      return res.status(400).json({ message: 'Invalid profile field type.' });
    }

    const normalizedEmail = email.toLowerCase().trim();
    const existingUser = await User.findOne({ email: normalizedEmail });
    if (existingUser) {
      return res.status(409).json({ message: 'An account with this email already exists.' });
    }

    const user = await User.create({
      name: name.trim(),
      email: normalizedEmail,
      password,
      phone: phone.trim(),
      campusLocation: campusLocation.trim() || 'Main Campus',
      bio: bio.trim(),
      department: department.trim(),
    });

    return res.status(201).json({
      token: generateToken(user._id),
      user: formatUserResponse(user),
    });
  } catch (error) {
    return next(error);
  }
};

export const loginUser = async (req, res, next) => {
  try {
    const { email, password } = req.body;

    if (
      typeof email !== 'string' ||
      typeof password !== 'string' ||
      !email.trim() ||
      !password
    ) {
      return res.status(400).json({ message: 'Email and password must be valid strings.' });
    }

    const user = await User.findOne({ email: email.toLowerCase().trim() }).select('+password');
    if (!user) {
      return res.status(401).json({ message: 'Invalid email or password.' });
    }

    const isMatch = await user.matchPassword(password);
    if (!isMatch) {
      return res.status(401).json({ message: 'Invalid email or password.' });
    }

    if (user.isActive === false) {
      return res.status(403).json({
        message: 'Your account has been suspended by an administrator.',
      });
    }

    return res.json({
      token: generateToken(user._id),
      user: formatUserResponse(user),
    });
  } catch (error) {
    return next(error);
  }
};

export const getMe = async (req, res, next) => {
  try {
    const user = await User.findById(req.user._id);
    if (!user) {
      return res.status(404).json({ message: 'User not found.' });
    }
    return res.json({ user: formatUserResponse(user) });
  } catch (error) {
    return next(error);
  }
};
