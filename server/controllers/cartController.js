import Cart from '../models/Cart.js';
import Product from '../models/Product.js';

const buildCartPayload = async (userId) => {
  let cart = await Cart.findOne({ user: userId }).populate({
    path: 'items.product',
    populate: { path: 'seller', select: 'name campusLocation' },
  });

  if (!cart) {
    cart = await Cart.create({ user: userId, items: [] });
  }

  // Filter out items whose product was deleted
  const validItems = cart.items.filter((item) => item.product !== null);
  if (validItems.length !== cart.items.length) {
    cart.items = validItems.map((item) => ({
      product: item.product._id,
      quantity: item.quantity,
    }));
    await cart.save();
    cart = await Cart.findById(cart._id).populate({
      path: 'items.product',
      populate: { path: 'seller', select: 'name campusLocation' },
    });
  }

  const totalItems = cart.items.reduce((sum, item) => sum + item.quantity, 0);
  const subtotal = cart.items.reduce(
    (sum, item) => sum + Number(item.product.price || 0) * item.quantity,
    0
  );

  return {
    _id: cart._id,
    items: cart.items,
    totalItems,
    subtotal: Number(subtotal.toFixed(2)),
  };
};

export const getCart = async (req, res, next) => {
  try {
    const cart = await buildCartPayload(req.user._id);
    return res.json({ cart });
  } catch (error) {
    return next(error);
  }
};

export const addToCart = async (req, res, next) => {
  try {
    const { productId, quantity = 1 } = req.body;
    const qty = Number(quantity);

    if (!productId || !qty || qty < 1) {
      return res.status(400).json({ message: 'Valid productId and quantity are required.' });
    }

    const product = await Product.findById(productId);
    if (!product || product.status !== 'available' || product.stock < 1) {
      return res.status(404).json({ message: 'Product is not available.' });
    }

    let cart = await Cart.findOne({ user: req.user._id });
    if (!cart) {
      cart = await Cart.create({ user: req.user._id, items: [] });
    }

    const existingItem = cart.items.find((item) => item.product.equals(product._id));
    const nextQuantity = existingItem ? existingItem.quantity + qty : qty;

    if (nextQuantity > product.stock) {
      return res.status(400).json({
        message: `Only ${product.stock} unit(s) available in stock.`,
      });
    }

    if (existingItem) {
      existingItem.quantity = nextQuantity;
    } else {
      cart.items.push({ product: product._id, quantity: qty });
    }

    await cart.save();
    const payload = await buildCartPayload(req.user._id);
    return res.json({ message: 'Added to cart.', cart: payload });
  } catch (error) {
    return next(error);
  }
};

export const updateCartItem = async (req, res, next) => {
  try {
    const { productId } = req.params;
    const { quantity } = req.body;
    const qty = Number(quantity);

    const cart = await Cart.findOne({ user: req.user._id });
    if (!cart) {
      return res.status(404).json({ message: 'Cart not found.' });
    }

    const itemIndex = cart.items.findIndex((item) => item.product.equals(productId));
    if (itemIndex === -1) {
      return res.status(404).json({ message: 'Item not found in cart.' });
    }

    if (qty <= 0) {
      cart.items.splice(itemIndex, 1);
    } else {
      const product = await Product.findById(productId);
      if (!product) {
        cart.items.splice(itemIndex, 1);
      } else if (qty > product.stock) {
        return res.status(400).json({
          message: `Only ${product.stock} unit(s) available in stock.`,
        });
      } else {
        cart.items[itemIndex].quantity = qty;
      }
    }

    await cart.save();
    const payload = await buildCartPayload(req.user._id);
    return res.json({ cart: payload });
  } catch (error) {
    return next(error);
  }
};

export const removeCartItem = async (req, res, next) => {
  try {
    const { productId } = req.params;
    const cart = await Cart.findOne({ user: req.user._id });

    if (!cart) {
      return res.status(404).json({ message: 'Cart not found.' });
    }

    cart.items = cart.items.filter((item) => !item.product.equals(productId));
    await cart.save();

    const payload = await buildCartPayload(req.user._id);
    return res.json({ message: 'Item removed from cart.', cart: payload });
  } catch (error) {
    return next(error);
  }
};

export const clearCart = async (req, res, next) => {
  try {
    await Cart.findOneAndUpdate(
      { user: req.user._id },
      { $set: { items: [] } },
      { upsert: true }
    );
    const payload = await buildCartPayload(req.user._id);
    return res.json({ message: 'Cart cleared.', cart: payload });
  } catch (error) {
    return next(error);
  }
};
