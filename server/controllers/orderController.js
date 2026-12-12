import Cart from '../models/Cart.js';
import Order from '../models/Order.js';
import Product from '../models/Product.js';
import User from '../models/User.js';

const rollbackStock = async (decremented) => {
  if (!decremented.length) return;
  await Promise.all(
    decremented.map((entry) =>
      Product.updateOne(
        { _id: entry.productId },
        { $inc: { stock: entry.quantity }, $set: { status: 'available' } }
      )
    )
  );
};

export const checkoutCart = async (req, res, next) => {
  try {
    const { paymentMethodId, pickupLocation = 'LostLink Campus Desk - Main Hall', notes = '' } =
      req.body || {};

    if (paymentMethodId !== undefined && typeof paymentMethodId !== 'string') {
      return res.status(400).json({ message: 'paymentMethodId must be a valid string.' });
    }
    if (pickupLocation !== undefined && typeof pickupLocation !== 'string') {
      return res.status(400).json({ message: 'pickupLocation must be a valid string.' });
    }
    if (notes !== undefined && typeof notes !== 'string') {
      return res.status(400).json({ message: 'notes must be a valid string.' });
    }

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
    const decremented = [];
    let totalAmount = 0;
    let clearedCart = null;

    try {
      for (const item of cart.items) {
        const product = item.product;
        if (!product) {
          await rollbackStock(decremented);
          return res.status(400).json({
            message: 'One of the items in your cart is no longer available.',
          });
        }

        const updated = await Product.findOneAndUpdate(
          {
            _id: product._id,
            status: 'available',
            stock: { $gte: item.quantity },
          },
          { $inc: { stock: -item.quantity } },
          { new: true }
        );

        if (!updated) {
          await rollbackStock(decremented);
          return res.status(409).json({
            message: `"${product.title}" does not have enough stock remaining.`,
          });
        }

        decremented.push({ productId: updated._id, quantity: item.quantity });

        if (updated.stock <= 0) {
          await Product.updateOne(
            { _id: updated._id, stock: { $lte: 0 } },
            { $set: { status: 'sold', stock: 0 } }
          );
        }

        orderItems.push({
          product: updated._id,
          title: updated.title,
          price: updated.price,
          quantity: item.quantity,
          image: updated.image,
        });
        totalAmount += updated.price * item.quantity;
      }

      clearedCart = await Cart.findOneAndUpdate(
        { user: req.user._id, 'items.0': { $exists: true } },
        { $set: { items: [] } },
        { new: false }
      );

      if (!clearedCart) {
        await rollbackStock(decremented);
        return res.status(400).json({ message: 'Your cart is empty.' });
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

      return res.status(201).json({
        message: 'Order placed successfully.',
        order,
      });
    } catch (innerError) {
      await rollbackStock(decremented);
      if (clearedCart) {
        await Cart.updateOne(
          { user: req.user._id, items: { $size: 0 } },
          { $set: { items: clearedCart.items } }
        );
      }
      throw innerError;
    }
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
