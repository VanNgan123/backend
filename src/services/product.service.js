import { Product } from '../models/index.js';
import ApiError from '../utils/ApiError.js';

class ProductService {
  /**
   * Get all products with filtering and pagination
   */
  async getAllProducts(filters = {}) {
    const {
      page = 1,
      limit = 12,
      categoryId,
      minPrice,
      maxPrice,
      search,
      sortBy = 'createdAt',
      order = 'desc',
    } = filters;

    const skip = (page - 1) * limit;
    const query = { isActive: true };

    // Filter by category
    if (categoryId) {
      query.categoryId = categoryId;
    }

    // Filter by price range
    if (minPrice || maxPrice) {
      query.price = {};
      if (minPrice) query.price.$gte = parseFloat(minPrice);
      if (maxPrice) query.price.$lte = parseFloat(maxPrice);
    }

    // Search by name or description
    if (search) {
      query.$or = [
        { name: { $regex: search, $options: 'i' } },
        { description: { $regex: search, $options: 'i' } },
      ];
    }

    // Sort options
    const sortOptions = {};
    sortOptions[sortBy] = order === 'asc' ? 1 : -1;

    const [products, total] = await Promise.all([
      Product.find(query)
        .populate('categoryId', 'name')
        .skip(skip)
        .limit(limit)
        .sort(sortOptions),
      Product.countDocuments(query),
    ]);

    return {
      products,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total,
        pages: Math.ceil(total / limit),
      },
    };
  }

  /**
   * Get product by ID
   */
  async getProductById(productId) {
    const product = await Product.findById(productId).populate('categoryId', 'name');
    if (!product) {
      throw new ApiError(404, 'Product not found');
    }
    return product;
  }

  /**
   * Create new product
   */
  async createProduct(productData) {
    const product = await Product.create(productData);
    return await product.populate('categoryId', 'name');
  }

  /**
   * Update product
   */
  async updateProduct(productId, updateData) {
    const product = await Product.findByIdAndUpdate(productId, updateData, {
      new: true,
      runValidators: true,
    }).populate('categoryId', 'name');

    if (!product) {
      throw new ApiError(404, 'Product not found');
    }

    return product;
  }

  /**
   * Delete product
   */
  async deleteProduct(productId) {
    const product = await Product.findById(productId);
    if (!product) {
      throw new ApiError(404, 'Product not found');
    }

    await product.deleteOne();
    return { message: 'Product deleted successfully' };
  }

  /**
   * Update product stock
   */
  async updateStock(productId, quantity) {
    const product = await Product.findById(productId);
    if (!product) {
      throw new ApiError(404, 'Product not found');
    }

    if (product.quantity < quantity) {
      throw new ApiError(400, 'Insufficient stock');
    }

    product.quantity -= quantity;
    product.sold += quantity;
    await product.save();

    return product;
  }
}

export default new ProductService();
