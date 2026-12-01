import express from "express";
import auth from "../middleware/auth.js";
import {
    orderConfirmation,
    getUserNotifications,
    markNotificationRead,
    markAllNotificationsRead,
    streamUserNotifications,
    registerPushDevice,
    unregisterPushDevice,
    sendTestPushNotification,
} from "../controller/notifications/Notifications.js";

const router = express.Router();

router.get("/", auth, getUserNotifications);
router.get("/stream", auth, streamUserNotifications);
router.post("/device-token", auth, registerPushDevice);
router.delete("/device-token", auth, unregisterPushDevice);
router.post("/test-push", auth, sendTestPushNotification);
router.patch("/read-all", auth, markAllNotificationsRead);
router.patch("/:id/read", auth, markNotificationRead);
router.post("/order-confirmation", orderConfirmation);

export default router;
