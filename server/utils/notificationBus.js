import { EventEmitter } from "events";

/**
 * In-memory real-time notification broadcast bus for KijaniMart.
 * Every newly created Notification document automatically emits on this bus
 * (via Mongoose post-save / post-insertMany hooks) so connected Android APK
 * & Web clients receive sub-second push events over Server-Sent Events (SSE).
 */
export const notificationBus = new EventEmitter();
notificationBus.setMaxListeners(500);

export const emitNotificationCreated = (doc) => {
    if (!doc) return;
    try {
        const plain = typeof doc.toObject === "function" ? doc.toObject() : { ...doc };
        if (plain.read === true) return;
        notificationBus.emit("notification:created", plain);
    } catch {
        // Never disrupt DB writes due to real-time broadcast errors
    }
};
