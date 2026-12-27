import express from "express";
import { adminAuth } from "../middlewares/admin.middleware.js";
import {
    getPendingPosts,
    listPosts,
    restorePost,
    approvePost,
    rejectPost,
    updatePostAdmin,
    deletePostAdmin,
    getAllUsersAdmin,
    changeUserRole,
    banUser,
    unbanUser,
    updateUserAdmin,
    deleteUserAdmin,
    createAdmin,
    listAdmins,
    deleteAdmin,
    approveAdmin,
    reopenAdmin,
    getApprovedPosts,
    getRejectedPosts,
    getUserStats
} from "../controller/admin.controller.js";

const router = express.Router();

router.get("/posts", adminAuth, listPosts);
router.get("/posts/pending", adminAuth, getPendingPosts);
router.get("/posts/approved", adminAuth, getApprovedPosts);
router.get("/posts/rejected", adminAuth, getRejectedPosts);

router.patch("/posts/:id/approve", adminAuth, approvePost);
router.patch("/posts/:id/reject", adminAuth, rejectPost);
router.patch("/posts/:id/restore", adminAuth, restorePost);
router.put("/posts/:id", adminAuth, updatePostAdmin);
router.delete("/posts/:id", adminAuth, deletePostAdmin);

router.get("/users", adminAuth, getAllUsersAdmin);
router.patch("/users/:id/role", adminAuth, changeUserRole);
router.patch("/users/:id/ban", adminAuth, banUser);
router.patch("/users/:id/unban", adminAuth, unbanUser);
router.put("/users/:id", adminAuth, updateUserAdmin);
router.delete("/users/:id", adminAuth, deleteUserAdmin);

router.post("/admins", adminAuth, createAdmin);
router.get("/admins", adminAuth, listAdmins);
router.delete("/admins/:id", adminAuth, deleteAdmin);
router.patch("/admins/:id/approve", adminAuth, approveAdmin);
router.patch("/admins/:id/reopen", adminAuth, reopenAdmin);
router.get("/users/stats", adminAuth, getUserStats);

export default router;
