import Cart from '../models/Cart.js';
import Order from '../models/Order.js';
import Product from '../models/Product.js';
import User from '../models/User.js';

export const checkoutCart = async (req, res, next) => {
  try {
    const { paymentMethodId, pickupLocation = 'LostLink Campus Desk - Main Hall', notes = '' } =
      req.body;

    const [user, cart] = await Promise.all([
      User.findById(req.user._id),
      Cart.findOne({ user: req.user._id }).populate('items.product'),
    ]);

    if (!user) {
      return res.status(404).json({ message: 'User not found.' });
    }

    if (!cart || cart.items.length === 0) {
      return res.status(400).json({ message: 'Your cart is empty.' });
    }

    const paymentMethod = paymentMethodId
      ? user.paymentMethods.id(paymentMethodId)
      : user.paymentMethods.find((m) => m.isDefault) || user.paymentMethods[0];

    if (!paymentMethod) {
      return res.status(400).json({
        message: 'Please select or add a saved payment method before checking out.',
      });
    }

    const orderItems = [];
    let totalAmount = 0;

    for (const item of cart.items) {
      const product = item.product;
      if (!product || product.status !== 'available') {
        return res.status(400).json({
          message: `One of the items in your cart is no longer available.`,
        });
      }
      if (item.quantity > product.stock) {
        return res.status(400).json({
          message: `Insufficient stock for "${product.title}". Available: ${product.stock}.`,
        });
      }
      orderItems.push({
        product: product._id,
        title: product.title,
        price: product.price,
        quantity: item.quantity,
        image: product.image,
      });
      totalAmount += product.price * item.quantity;
    }

    // Decrement stock in MongoDB
    for (const item of cart.items) {
      const updated = await Product.findById(item.product._id);
      updated.stock -= item.quantity;
      if (updated.stock <= 0) {
        updated.stock = 0;
        updated.status = 'sold';
      }
      await updated.save();
    }

    const order = await Order.create({
      user: user._id,
      items: orderItems,
      totalAmount: Number(totalAmount.toFixed(2)),
      paymentSummary: {
        label: paymentMethod.label,
        brand: paymentMethod.brand,
        last4: paymentMethod.last4,
      },
      pickupLocation: pickupLocation.trim() || 'LostLink Campus Desk - Main Hall',
      notes: notes.trim(),
    });

    cart.items = [];
    await cart.save();

    return res.status(201).json({
      message: 'Order placed successfully.',
      order,
    });
  } catch (error) {
    return next(error);
  }
};

export const getMyOrders = async (req, res, next) => {
  try {
    const orders = await Order.find({ user: req.user._id }).sort({ createdAt: -1 });
    return res.json({ orders });
  } catch (error) {
    return next(error);
  }
};
