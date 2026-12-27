import express from 'express';
import controller from '../controller/reservoirAlert.controller.js';
import { adminAuth } from '../middlewares/admin.middleware.js';

const router = express.Router();

router.get('/',        controller.getAlerts);    // Trạng thái hiện tại tất cả hồ
router.get('/logs',    controller.getLogs);      // Lịch sử vận hành
router.post('/check',  adminAuth, controller.triggerCheck); // Kiểm tra ngay (có thể gửi thông báo đẩy) – chỉ quản trị
router.get('/check',   adminAuth, controller.triggerCheck);

export default router;
