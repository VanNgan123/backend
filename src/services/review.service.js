import { Review, Product } from '../models/index.js';
import ApiError from '../utils/ApiError.js';

class ReviewService {
  /**
   * Create new review
   */
  async createReview(userId, reviewData) {
    const { productId, rating, comment } = reviewData;

    // Check if product exists
    const product = await Product.findById(productId);
    if (!product) {
      throw new ApiError(404, 'Product not found');
    }

    // Check if user already reviewed this product
    const existingReview = await Review.findOne({ userId, productId });
    if (existingReview) {
      throw new ApiError(400, 'You have already reviewed this product');
    }

    // Create review
    const review = await Review.create({
      userId,
      productId,
      rating,
      comment,
    });

    return await review.populate('userId', 'username fullname');
  }

  /**
   * Get product reviews
   */
  async getProductReviews(productId, page = 1, limit = 10) {
    const skip = (page - 1) * limit;

    const [reviews, total] = await Promise.all([
      Review.find({ productId, isApproved: true })
        .populate('userId', 'username fullname')
        .skip(skip)
        .limit(limit)
        .sort({ createdAt: -1 }),
      Review.countDocuments({ productId, isApproved: true }),
    ]);

    return {
      reviews,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total,
        pages: Math.ceil(total / limit),
      },
    };
  }

  /**
   * Get all reviews (admin)
   */
  async getAllReviews(page = 1, limit = 10, isApproved = null) {
    const skip = (page - 1) * limit;
    const query = isApproved !== null ? { isApproved } : {};

    const [reviews, total] = await Promise.all([
      Review.find(query)
        .populate('userId', 'username fullname')
        .populate('productId', 'name')
        .skip(skip)
        .limit(limit)
        .sort({ createdAt: -1 }),
      Review.countDocuments(query),
    ]);

    return {
      reviews,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total,
        pages: Math.ceil(total / limit),
      },
    };
  }

  /**
   * Update review
   */
  async updateReview(reviewId, userId, updateData) {
    const review = await Review.findById(reviewId);
    if (!review) {
      throw new ApiError(404, 'Review not found');
    }

    // Check if user owns the review
    if (review.userId.toString() !== userId.toString()) {
      throw new ApiError(403, 'Not authorized to update this review');
    }

    Object.assign(review, updateData);
    await review.save();

    return await review.populate('userId', 'username fullname');
  }

  /**
   * Delete review
   */
  async deleteReview(reviewId, userId, isAdmin = false) {
    const review = await Review.findById(reviewId);
    if (!review) {
      throw new ApiError(404, 'Review not found');
    }

    // Check authorization
    if (!isAdmin && review.userId.toString() !== userId.toString()) {
      throw new ApiError(403, 'Not authorized to delete this review');
    }

    await review.deleteOne();
    return { message: 'Review deleted successfully' };
  }

  /**
   * Approve review (admin)
   */
  async approveReview(reviewId) {
    const review = await Review.findById(reviewId);
    if (!review) {
      throw new ApiError(404, 'Review not found');
    }

    review.isApproved = true;
    await review.save();

    return review;
  }
}

export default new ReviewService();
