package com.example.kijanimart_mobile

import android.Manifest
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.graphics.Bitmap
import android.graphics.Canvas
import android.media.AudioAttributes
import android.media.RingtoneManager
import android.os.Build
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import androidx.core.content.ContextCompat
import org.json.JSONArray
import java.util.LinkedHashSet

object KijaniNotificationHelper {
    const val CHANNEL_ORDERS = "kijanimart_orders"
    const val CHANNEL_ALERTS = "kijanimart_alerts"
    const val CHANNEL_DEALS = "kijanimart_deals"

    const val EXTRA_NOTIFICATION_PAYLOAD = "kijanimart_notification_payload"

    private const val PREFS_NAME = "kijani_push_prefs"
    private const val KEY_BASE_URL = "base_url"
    private const val KEY_PUSH_ENABLED = "push_enabled"
    private const val KEY_ORDERS_ENABLED = "orders_enabled"
    private const val KEY_DEALS_ENABLED = "deals_enabled"
    private const val DEFAULT_BASE_URL = "https://online-grocery-store-api.onrender.com"
    private const val MAX_SEEN_IDS = 250

    fun ensureChannels(context: Context) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return
        val manager = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
        val soundUri = RingtoneManager.getDefaultUri(RingtoneManager.TYPE_NOTIFICATION)
        val audioAttrs = AudioAttributes.Builder()
            .setUsage(AudioAttributes.USAGE_NOTIFICATION)
            .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
            .build()

        val ordersChannel = NotificationChannel(
            CHANNEL_ORDERS,
            "Order & Delivery Updates",
            NotificationManager.IMPORTANCE_HIGH
        ).apply {
            description = "Real-time checkout confirmations, 20-minute rider dispatch, and delivery review alerts."
            enableVibration(true)
            vibrationPattern = longArrayOf(0, 220, 120, 220)
            setShowBadge(true)
            lockscreenVisibility = NotificationCompat.VISIBILITY_PUBLIC
            setSound(soundUri, audioAttrs)
        }

        val alertsChannel = NotificationChannel(
            CHANNEL_ALERTS,
            "Store, Seller & Stock Alerts",
            NotificationManager.IMPORTANCE_HIGH
        ).apply {
            description = "Platform notifications, low stock alerts, seller order updates, and account notices."
            enableVibration(true)
            vibrationPattern = longArrayOf(0, 180, 100, 180)
            setShowBadge(true)
            lockscreenVisibility = NotificationCompat.VISIBILITY_PUBLIC
            setSound(soundUri, audioAttrs)
        }

        val dealsChannel = NotificationChannel(
            CHANNEL_DEALS,
            "Flash Sales & Fresh Deals",
            NotificationManager.IMPORTANCE_HIGH
        ).apply {
            description = "Limited-time highland flash sales and exclusive price drops on KijaniMart."
            enableVibration(true)
            vibrationPattern = longArrayOf(0, 160)
            setShowBadge(true)
            lockscreenVisibility = NotificationCompat.VISIBILITY_PUBLIC
            setSound(soundUri, audioAttrs)
        }

        manager.createNotificationChannels(listOf(ordersChannel, alertsChannel, dealsChannel))
    }

    fun canPostNotifications(context: Context): Boolean {
        val enabled = NotificationManagerCompat.from(context).areNotificationsEnabled()
        if (!enabled) return false
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            return ContextCompat.checkSelfPermission(
                context,
                Manifest.permission.POST_NOTIFICATIONS
            ) == PackageManager.PERMISSION_GRANTED
        }
        return true
    }

    fun channelForType(type: String?): String {
        val upper = (type ?: "").uppercase()
        return when {
            upper.contains("ORDER") || upper.contains("SHIP") || upper.contains("DELIVER") ->
                CHANNEL_ORDERS
            upper.contains("FLASH") || upper.contains("DEAL") || upper.contains("PROMO") ->
                CHANNEL_DEALS
            else -> CHANNEL_ALERTS
        }
    }

    private fun loadLargeAppIcon(context: Context): Bitmap? {
        return try {
            val drawable = ContextCompat.getDrawable(context, R.mipmap.ic_launcher) ?: return null
            val size = 128
            val bitmap = Bitmap.createBitmap(size, size, Bitmap.Config.ARGB_8888)
            val canvas = Canvas(bitmap)
            drawable.setBounds(0, 0, size, size)
            drawable.draw(canvas)
            bitmap
        } catch (_: Throwable) {
            null
        }
    }

    fun showNotification(
        context: Context,
        notificationId: Int,
        title: String,
        body: String,
        channelId: String = CHANNEL_ORDERS,
        payloadJson: String = "{}"
    ): Boolean {
        ensureChannels(context)
        if (!canPostNotifications(context)) return false

        val cleanTitle = title.ifBlank { "KijaniMart Update" }
        val cleanBody = body.ifBlank { "You have a new update on KijaniMart." }

        val launchIntent = Intent(context, MainActivity::class.java).apply {
            action = "com.example.kijanimart_mobile.OPEN_NOTIFICATION_$notificationId"
            flags = Intent.FLAG_ACTIVITY_SINGLE_TOP or Intent.FLAG_ACTIVITY_CLEAR_TOP or Intent.FLAG_ACTIVITY_NEW_TASK
            putExtra(EXTRA_NOTIFICATION_PAYLOAD, payloadJson)
        }

        val pendingIntentFlags = PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        val pendingIntent = PendingIntent.getActivity(
            context,
            notificationId,
            launchIntent,
            pendingIntentFlags
        )

        val builder = NotificationCompat.Builder(context, channelId)
            .setSmallIcon(R.drawable.ic_stat_kijanimart)
            .setColor(0xFF059669.toInt())
            .setContentTitle(cleanTitle)
            .setContentText(cleanBody)
            .setStyle(
                NotificationCompat.BigTextStyle()
                    .bigText(cleanBody)
                    .setBigContentTitle(cleanTitle)
            )
            .setPriority(NotificationCompat.PRIORITY_HIGH)
            .setCategory(NotificationCompat.CATEGORY_MESSAGE)
            .setDefaults(NotificationCompat.DEFAULT_ALL)
            .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
            .setAutoCancel(true)
            .setContentIntent(pendingIntent)

        loadLargeAppIcon(context)?.let { builder.setLargeIcon(it) }

        return try {
            NotificationManagerCompat.from(context).notify(notificationId, builder.build())
            true
        } catch (_: SecurityException) {
            false
        }
    }

    fun cancelAll(context: Context) {
        NotificationManagerCompat.from(context).cancelAll()
    }

    // ==================== SHARED PREFERENCES CONFIG & DEDUP ====================

    private fun prefs(context: Context) =
        context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)

    fun saveConfig(
        context: Context,
        baseUrl: String? = null,
        pushEnabled: Boolean? = null,
        ordersEnabled: Boolean? = null,
        dealsEnabled: Boolean? = null
    ) {
        val editor = prefs(context).edit()
        if (!baseUrl.isNullOrBlank()) {
            editor.putString(KEY_BASE_URL, baseUrl.trim().trimEnd('/'))
        }
        if (pushEnabled != null) editor.putBoolean(KEY_PUSH_ENABLED, pushEnabled)
        if (ordersEnabled != null) editor.putBoolean(KEY_ORDERS_ENABLED, ordersEnabled)
        if (dealsEnabled != null) editor.putBoolean(KEY_DEALS_ENABLED, dealsEnabled)
        editor.apply()
    }

    fun getBaseUrl(context: Context): String =
        prefs(context).getString(KEY_BASE_URL, DEFAULT_BASE_URL)
            ?.trim()
            ?.trimEnd('/')
            ?.ifEmpty { DEFAULT_BASE_URL }
            ?: DEFAULT_BASE_URL

    fun isPushEnabled(context: Context): Boolean =
        prefs(context).getBoolean(KEY_PUSH_ENABLED, true)

    fun isOrdersEnabled(context: Context): Boolean =
        prefs(context).getBoolean(KEY_ORDERS_ENABLED, true)

    fun isDealsEnabled(context: Context): Boolean =
        prefs(context).getBoolean(KEY_DEALS_ENABLED, true)

    fun isBucketInitialized(context: Context, bucket: String): Boolean =
        prefs(context).getBoolean("init_$bucket", false)

    fun setBucketInitialized(context: Context, bucket: String, value: Boolean) {
        prefs(context).edit().putBoolean("init_$bucket", value).apply()
    }

    fun getSeenIds(context: Context, bucket: String): MutableSet<String> {
        val raw = prefs(context).getString("seen_$bucket", "[]") ?: "[]"
        val set = LinkedHashSet<String>()
        try {
            val arr = JSONArray(raw)
            for (i in 0 until arr.length()) {
                val id = arr.optString(i, "")
                if (id.isNotEmpty()) set.add(id)
            }
        } catch (_: Throwable) {
        }
        return set
    }

    fun addSeenIds(context: Context, bucket: String, ids: Collection<String>) {
        if (ids.isEmpty()) return
        val merged = getSeenIds(context, bucket)
        for (id in ids) {
            if (id.isNotBlank()) merged.add(id.trim())
        }
        val list = merged.toList()
        val trimmed = if (list.size > MAX_SEEN_IDS) {
            list.subList(list.size - MAX_SEEN_IDS, list.size)
        } else {
            list
        }
        val arr = JSONArray()
        for (id in trimmed) arr.put(id)
        prefs(context).edit().putString("seen_$bucket", arr.toString()).apply()
    }

    fun clearBucket(context: Context, bucket: String) {
        prefs(context).edit()
            .remove("seen_$bucket")
            .remove("init_$bucket")
            .apply()
    }
}
