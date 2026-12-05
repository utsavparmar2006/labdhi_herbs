import { Router } from 'express';
import {
  createOrder,
  getOrderById,
  getAllOrders,
  updateOrderStatus,
  getMyOrders,
  trackOrderByNumber,
} from '../controllers/order.controller.js';
import { verifyJWT, verifyOrderManagerOrAdmin } from '../middlewares/auth.middleware.js';
import { orderLimiter } from '../middlewares/rateLimiter.js';

const router = Router();

// Customer authenticated routes
router.get('/my-orders', verifyJWT, getMyOrders);

// Protected route: require user login & anti-spam order rate limit to create order
router.post('/', orderLimiter, verifyJWT, createOrder);
router.get('/track/:orderId', trackOrderByNumber);
router.get('/:id', getOrderById);

// Admin & Order Manager routes for order tracking and status transitions
router.get('/', verifyJWT, verifyOrderManagerOrAdmin, getAllOrders);
router.patch('/:id/status', verifyJWT, verifyOrderManagerOrAdmin, updateOrderStatus);
router.put('/:id/status', verifyJWT, verifyOrderManagerOrAdmin, updateOrderStatus);

export default router;
