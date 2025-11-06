import { Cart, Product } from '../models/index.js';
import ApiError from '../utils/ApiError.js';

class CartService {
  /**
   * Get user's cart
   */
  async getCart(userId) {
    let cart = await Cart.findOne({ userId }).populate('items.productId', 'name price image quantity');
    
    if (!cart) {
      cart = await Cart.create({ userId, items: [] });
    }

    return cart;
  }

  /**
   * Add item to cart
   */
  async addToCart(userId, productId, quantity) {
    // Check if product exists and has enough stock
    const product = await Product.findById(productId);
    if (!product) {
      throw new ApiError(404, 'Product not found');
    }

    if (product.quantity < quantity) {
      throw new ApiError(400, `Only ${product.quantity} items available in stock`);
    }

    // Get or create cart
    let cart = await Cart.findOne({ userId });
    if (!cart) {
      cart = await Cart.create({ userId, items: [] });
    }

    // Check if product already in cart
    const existingItemIndex = cart.items.findIndex(
      (item) => item.productId.toString() === productId
    );

    if (existingItemIndex > -1) {
      // Update quantity
      cart.items[existingItemIndex].quantity += quantity;
      
      // Check stock again
      if (product.quantity < cart.items[existingItemIndex].quantity) {
        throw new ApiError(400, `Only ${product.quantity} items available in stock`);
      }
    } else {
      // Add new item
      cart.items.push({
        productId,
        quantity,
        price: product.price,
      });
    }

    await cart.save();
    return await cart.populate('items.productId', 'name price image quantity');
  }

  /**
   * Update cart item quantity
   */
  async updateCartItem(userId, productId, quantity) {
    const cart = await Cart.findOne({ userId });
    if (!cart) {
      throw new ApiError(404, 'Cart not found');
    }

    // Check product stock
    const product = await Product.findById(productId);
    if (!product) {
      throw new ApiError(404, 'Product not found');
    }

    if (product.quantity < quantity) {
      throw new ApiError(400, `Only ${product.quantity} items available in stock`);
    }

    // Find and update item
    const itemIndex = cart.items.findIndex((item) => item.productId.toString() === productId);
    if (itemIndex === -1) {
      throw new ApiError(404, 'Item not found in cart');
    }

    if (quantity <= 0) {
      // Remove item if quantity is 0 or negative
      cart.items.splice(itemIndex, 1);
    } else {
      cart.items[itemIndex].quantity = quantity;
      cart.items[itemIndex].price = product.price;
    }

    await cart.save();
    return await cart.populate('items.productId', 'name price image quantity');
  }

  /**
   * Remove item from cart
   */
  async removeFromCart(userId, productId) {
    const cart = await Cart.findOne({ userId });
    if (!cart) {
      throw new ApiError(404, 'Cart not found');
    }

    cart.items = cart.items.filter((item) => item.productId.toString() !== productId);
    await cart.save();

    return await cart.populate('items.productId', 'name price image quantity');
  }

  /**
   * Clear cart
   */
  async clearCart(userId) {
    const cart = await Cart.findOne({ userId });
    if (!cart) {
      throw new ApiError(404, 'Cart not found');
    }

    cart.items = [];
    await cart.save();

    return cart;
  }
}

export default new CartService();
