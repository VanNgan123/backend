import { Order, Cart, Product } from '../models/index.js';
import ApiError from '../utils/ApiError.js';

class OrderService {
  /**
   * Create new order
   */
  async createOrder(userId, orderData) {
    const { fullName, email, phone, address, note } = orderData;

    // Get user's cart
    const cart = await Cart.findOne({ userId }).populate('items.productId');
    if (!cart || cart.items.length === 0) {
      throw new ApiError(400, 'Cart is empty');
    }

    // Prepare order items and check stock
    const orderItems = [];
    let totalAmount = 0;

    for (const item of cart.items) {
      const product = item.productId;

      // Check if product exists and has enough stock
      if (!product) {
        throw new ApiError(404, `Product not found`);
      }

      if (product.quantity < item.quantity) {
        throw new ApiError(400, `Insufficient stock for ${product.name}`);
      }

      orderItems.push({
        productId: product._id,
        nameProduct: product.name,
        img: product.image,
        quantity: item.quantity,
        price: item.price,
      });

      totalAmount += item.price * item.quantity;

      // Update product stock
      product.quantity -= item.quantity;
      product.sold += item.quantity;
      await product.save();
    }

    // Create order
    const order = await Order.create({
      userId,
      fullName,
      email,
      phone,
      address,
      note,
      products: orderItems,
      totalAmount,
      status: 'Pending Confirmation',
    });

    // Clear cart
    cart.items = [];
    await cart.save();

    return order;
  }

  /**
   * Get all orders (admin)
   */
  async getAllOrders(page = 1, limit = 10, status = '') {
    const skip = (page - 1) * limit;
    const query = status ? { status } : {};

    const [orders, total] = await Promise.all([
      Order.find(query)
        .populate('userId', 'username email fullname')
        .skip(skip)
        .limit(limit)
        .sort({ createdAt: -1 }),
      Order.countDocuments(query),
    ]);

    return {
      orders,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total,
        pages: Math.ceil(total / limit),
      },
    };
  }

  /**
   * Get user's orders
   */
  async getUserOrders(userId, page = 1, limit = 10) {
    const skip = (page - 1) * limit;

    const [orders, total] = await Promise.all([
      Order.find({ userId }).skip(skip).limit(limit).sort({ createdAt: -1 }),
      Order.countDocuments({ userId }),
    ]);

    return {
      orders,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total,
        pages: Math.ceil(total / limit),
      },
    };
  }

  /**
   * Get order by ID
   */
  async getOrderById(orderId, userId = null, isAdmin = false) {
    const order = await Order.findById(orderId).populate('userId', 'username email fullname');
    
    if (!order) {
      throw new ApiError(404, 'Order not found');
    }

    // Check authorization
    if (!isAdmin && userId && order.userId._id.toString() !== userId.toString()) {
      throw new ApiError(403, 'Not authorized to access this order');
    }

    return order;
  }

  /**
   * Update order status (admin)
   */
  async updateOrderStatus(orderId, status) {
    const validStatuses = ['Pending Confirmation', 'Processing', 'Shipping', 'Delivered', 'Cancelled'];
    
    if (!validStatuses.includes(status)) {
      throw new ApiError(400, 'Invalid order status');
    }

    const order = await Order.findById(orderId);
    if (!order) {
      throw new ApiError(404, 'Order not found');
    }

    order.status = status;
    order.dateUpdate = new Date();
    await order.save();

    return order;
  }

  /**
   * Cancel order
   */
  async cancelOrder(orderId, userId, isAdmin = false) {
    const order = await Order.findById(orderId);
    if (!order) {
      throw new ApiError(404, 'Order not found');
    }

    // Check authorization
    if (!isAdmin && order.userId.toString() !== userId.toString()) {
      throw new ApiError(403, 'Not authorized to cancel this order');
    }

    // Only allow cancellation if order is pending
    if (order.status !== 'Pending Confirmation') {
      throw new ApiError(400, 'Cannot cancel order that is already being processed');
    }

    // Restore product stock
    for (const item of order.products) {
      const product = await Product.findById(item.productId);
      if (product) {
        product.quantity += item.quantity;
        product.sold -= item.quantity;
        await product.save();
      }
    }

    order.status = 'Cancelled';
    order.dateUpdate = new Date();
    await order.save();

    return order;
  }
}

export default new OrderService();
