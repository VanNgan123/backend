import { Category } from '../models/index.js';
import ApiError from '../utils/ApiError.js';

class CategoryService {
  /**
   * Get all categories
   */
  async getAllCategories(page = 1, limit = 20) {
    const skip = (page - 1) * limit;

    const [categories, total] = await Promise.all([
      Category.find().skip(skip).limit(limit).sort({ createdAt: -1 }),
      Category.countDocuments(),
    ]);

    return {
      categories,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total,
        pages: Math.ceil(total / limit),
      },
    };
  }

  /**
   * Get category by ID
   */
  async getCategoryById(categoryId) {
    const category = await Category.findById(categoryId);
    if (!category) {
      throw new ApiError(404, 'Category not found');
    }
    return category;
  }

  /**
   * Create new category
   */
  async createCategory(categoryData) {
    const category = await Category.create(categoryData);
    return category;
  }

  /**
   * Update category
   */
  async updateCategory(categoryId, updateData) {
    const category = await Category.findByIdAndUpdate(categoryId, updateData, {
      new: true,
      runValidators: true,
    });

    if (!category) {
      throw new ApiError(404, 'Category not found');
    }

    return category;
  }

  /**
   * Delete category
   */
  async deleteCategory(categoryId) {
    const category = await Category.findById(categoryId);
    if (!category) {
      throw new ApiError(404, 'Category not found');
    }

    await category.deleteOne();
    return { message: 'Category deleted successfully' };
  }
}

export default new CategoryService();
