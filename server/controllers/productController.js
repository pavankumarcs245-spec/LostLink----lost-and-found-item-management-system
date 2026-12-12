import Product, { PRODUCT_CATEGORIES } from '../models/Product.js';
import Cart from '../models/Cart.js';

const escapeRegex = (str) => String(str).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const asString = (val, fallback = '') => (typeof val === 'string' ? val : fallback);

export const getProducts = async (req, res, next) => {
  try {
    const search = asString(req.query.search);
    const category = asString(req.query.category);
    const condition = asString(req.query.condition);
    const minPrice = req.query.minPrice;
    const maxPrice = req.query.maxPrice;
    const sort = asString(req.query.sort, 'newest');
    const status = asString(req.query.status, 'available');

    const filter = {};

    if (status && status !== 'all') {
      filter.status = status;
    }

    if (category && category !== 'All') {
      filter.category = category;
    }

    if (condition && condition !== 'All') {
      filter.condition = condition;
    }

    if (minPrice !== undefined && minPrice !== '') {
      filter.price = { ...filter.price, $gte: Number(minPrice) };
    }
    if (maxPrice !== undefined && maxPrice !== '') {
      filter.price = { ...filter.price, $lte: Number(maxPrice) };
    }

    if (search.trim()) {
      const regex = new RegExp(escapeRegex(search.trim()), 'i');
      filter.$or = [{ title: regex }, { description: regex }, { location: regex }];
    }

    let sortOption = { createdAt: -1 };
    if (sort === 'price_asc') sortOption = { price: 1 };
    if (sort === 'price_desc') sortOption = { price: -1 };
    if (sort === 'oldest') sortOption = { createdAt: 1 };

    const products = await Product.find(filter)
      .populate('seller', 'name campusLocation')
      .sort(sortOption);

    return res.json({
      products,
      categories: PRODUCT_CATEGORIES,
    });
  } catch (error) {
    return next(error);
  }
};

export const getMyProducts = async (req, res, next) => {
  try {
    const products = await Product.find({ seller: req.user._id }).sort({ createdAt: -1 });
    return res.json({ products });
  } catch (error) {
    return next(error);
  }
};

export const getProductById = async (req, res, next) => {
  try {
    const product = await Product.findById(req.params.id).populate(
      'seller',
      'name email phone campusLocation settings'
    );

    if (!product) {
      return res.status(404).json({ message: 'Product not found.' });
    }

    return res.json({ product });
  } catch (error) {
    return next(error);
  }
};

export const createProduct = async (req, res, next) => {
  try {
    const {
      title,
      description,
      category,
      price,
      condition = 'Good',
      stock = 1,
      location = 'Campus Hub',
      imageUrl = '',
    } = req.body;

    if (
      typeof title !== 'string' ||
      typeof description !== 'string' ||
      typeof category !== 'string' ||
      !title.trim() ||
      !description.trim() ||
      !category.trim() ||
      price === undefined
    ) {
      return res.status(400).json({
        message: 'Title, description, category, and price are required.',
      });
    }

    if (
      typeof condition !== 'string' ||
      typeof location !== 'string' ||
      typeof imageUrl !== 'string'
    ) {
      return res.status(400).json({ message: 'Invalid product field type.' });
    }

    const image = req.file ? `/uploads/${req.file.filename}` : imageUrl.trim();

    const product = await Product.create({
      title: title.trim(),
      description: description.trim(),
      category,
      price: Number(price),
      condition,
      stock: Number(stock),
      location: location.trim(),
      image,
      seller: req.user._id,
    });

    const populated = await product.populate('seller', 'name campusLocation');
    return res.status(201).json({ product: populated });
  } catch (error) {
    return next(error);
  }
};

export const updateProduct = async (req, res, next) => {
  try {
    const product = await Product.findById(req.params.id);
    if (!product) {
      return res.status(404).json({ message: 'Product not found.' });
    }

    if (!product.seller.equals(req.user._id)) {
      return res.status(403).json({ message: 'You can only update your own product listings.' });
    }

    const {
      title,
      description,
      category,
      price,
      condition,
      stock,
      location,
      status,
      imageUrl,
      removeImage,
    } = req.body;

    for (const [key, val] of Object.entries({
      title,
      description,
      category,
      condition,
      location,
      status,
      imageUrl,
    })) {
      if (val !== undefined && typeof val !== 'string') {
        return res.status(400).json({ message: `Invalid value for ${key}.` });
      }
    }

    if (title !== undefined) product.title = title.trim();
    if (description !== undefined) product.description = description.trim();
    if (category !== undefined) product.category = category;
    if (price !== undefined) product.price = Number(price);
    if (condition !== undefined) product.condition = condition;
    if (stock !== undefined) product.stock = Number(stock);
    if (location !== undefined) product.location = location.trim();
    if (status !== undefined) product.status = status;

    const shouldRemoveImage = removeImage === 'true' || removeImage === true;
    if (req.file) {
      product.image = `/uploads/${req.file.filename}`;
    } else if (shouldRemoveImage) {
      product.image = '';
    } else if (typeof imageUrl === 'string' && imageUrl.trim() !== '') {
      product.image = imageUrl.trim();
    }

    await product.save();
    const populated = await product.populate('seller', 'name campusLocation');
    return res.json({ product: populated });
  } catch (error) {
    return next(error);
  }
};

export const deleteProduct = async (req, res, next) => {
  try {
    const product = await Product.findById(req.params.id);
    if (!product) {
      return res.status(404).json({ message: 'Product not found.' });
    }

    if (!product.seller.equals(req.user._id)) {
      return res.status(403).json({ message: 'You can only delete your own product listings.' });
    }

    await Cart.updateMany({}, { $pull: { items: { product: product._id } } });
    await product.deleteOne();

    return res.json({ message: 'Product listing deleted.' });
  } catch (error) {
    return next(error);
  }
};
