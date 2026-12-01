package com.example.kijanimart_mobile

import android.content.Context
import android.content.SharedPreferences
import androidx.work.Constraints
import androidx.work.ExistingPeriodicWorkPolicy
import androidx.work.ExistingWorkPolicy
import androidx.work.NetworkType
import androidx.work.OneTimeWorkRequestBuilder
import androidx.work.PeriodicWorkRequestBuilder
import androidx.work.WorkManager
import androidx.work.Worker
import androidx.work.WorkerParameters
import org.json.JSONArray
import org.json.JSONObject
import java.io.BufferedReader
import java.io.InputStreamReader
import java.io.OutputStreamWriter
import java.net.HttpURLConnection
import java.net.URL
import java.util.Locale
import java.util.concurrent.TimeUnit
import kotlin.math.abs

/**
 * Pure Native Android WorkManager Worker that syncs KijaniMart notifications in the
 * background (even when the app is minimized, swiped away, or after device reboot)
 * without needing Firebase credentials or spawning a heavy Flutter Dart isolate.
 */
class NotificationSyncWorker(
    context: Context,
    params: WorkerParameters
) : Worker(context, params) {

    companion object {
        private const val PERIODIC_WORK_NAME = "kijanimart_push_sync_periodic"
        private const val IMMEDIATE_WORK_NAME = "kijanimart_push_sync_immediate"
        private const val FLUTTER_PREFS_NAME = "FlutterSharedPreferences"
        private const val KEY_CUSTOMER_SESSION = "flutter.profile"
        private const val KEY_SELLER_SESSION = "flutter.seller_profile"

        fun schedulePeriodic(context: Context) {
            if (!KijaniNotificationHelper.isPushEnabled(context)) {
                cancelAll(context)
                return
            }
            val constraints = Constraints.Builder()
                .setRequiredNetworkType(NetworkType.CONNECTED)
                .build()

            val request = PeriodicWorkRequestBuilder<NotificationSyncWorker>(
                15,
                TimeUnit.MINUTES
            )
                .setConstraints(constraints)
                .build()

            WorkManager.getInstance(context).enqueueUniquePeriodicWork(
                PERIODIC_WORK_NAME,
                ExistingPeriodicWorkPolicy.UPDATE,
                request
            )
        }

        fun triggerImmediateSync(context: Context) {
            if (!KijaniNotificationHelper.isPushEnabled(context)) return
            val constraints = Constraints.Builder()
                .setRequiredNetworkType(NetworkType.CONNECTED)
                .build()

            val request = OneTimeWorkRequestBuilder<NotificationSyncWorker>()
                .setConstraints(constraints)
                .build()

            WorkManager.getInstance(context).enqueueUniqueWork(
                IMMEDIATE_WORK_NAME,
                ExistingWorkPolicy.REPLACE,
                request
            )
        }

        fun cancelAll(context: Context) {
            val wm = WorkManager.getInstance(context)
            wm.cancelUniqueWork(PERIODIC_WORK_NAME)
            wm.cancelUniqueWork(IMMEDIATE_WORK_NAME)
        }
    }

    override fun doWork(): Result {
        val ctx = applicationContext
        if (!KijaniNotificationHelper.isPushEnabled(ctx)) return Result.success()
        if (!KijaniNotificationHelper.canPostNotifications(ctx)) return Result.success()

        val baseUrl = KijaniNotificationHelper.getBaseUrl(ctx)
        val flutterPrefs = ctx.getSharedPreferences(FLUTTER_PREFS_NAME, Context.MODE_PRIVATE)

        try {
            if (KijaniNotificationHelper.isOrdersEnabled(ctx)) {
                syncCustomerOrAdminNotifications(ctx, flutterPrefs, baseUrl)
                syncSellerNotifications(ctx, flutterPrefs, baseUrl)
            }
            if (KijaniNotificationHelper.isDealsEnabled(ctx)) {
                syncFlashDeals(ctx, baseUrl)
            }
        } catch (_: Throwable) {
            // Return success so WorkManager keeps its normal periodic schedule cleanly
        }

        return Result.success()
    }

    private fun syncCustomerOrAdminNotifications(
        ctx: Context,
        flutterPrefs: SharedPreferences,
        baseUrl: String
    ) {
        val session = readAndRefreshSession(flutterPrefs, KEY_CUSTOMER_SESSION, baseUrl) ?: return
        val accessToken = session.optString("accessToken", "")
        if (accessToken.isEmpty()) return

        val user = session.optJSONObject("user") ?: return
        val userId = user.optString("_id", user.optString("email", ""))
        if (userId.isEmpty()) return
        val role = user.optString("role", "USER").uppercase()
        val scope = if (role == "ADMIN") "all" else "mine"

        val url = "$baseUrl/notifications?scope=$scope&limit=25"
        var response = httpGet(url, accessToken)
        if (response.code == 401) {
            val refreshed = forceRefreshSession(flutterPrefs, KEY_CUSTOMER_SESSION, session, baseUrl)
            val newToken = refreshed?.optString("accessToken", "") ?: ""
            if (newToken.isNotEmpty()) {
                response = httpGet(url, newToken)
            }
        }
        if (response.code !in 200..299 || response.body.isEmpty()) return

        val json = JSONObject(response.body)
        val list = json.optJSONArray("notifications") ?: return
        processNotificationList(
            ctx = ctx,
            bucket = "user_$userId",
            list = list,
            isSeller = false
        )
    }

    private fun syncSellerNotifications(
        ctx: Context,
        flutterPrefs: SharedPreferences,
        baseUrl: String
    ) {
        val session = readAndRefreshSession(flutterPrefs, KEY_SELLER_SESSION, baseUrl) ?: return
        val accessToken = session.optString("accessToken", "")
        if (accessToken.isEmpty()) return

        val user = session.optJSONObject("user") ?: return
        val sellerId = user.optString("_id", user.optString("email", ""))
        if (sellerId.isEmpty()) return

        val url = "$baseUrl/seller/notifications"
        var response = httpGet(url, accessToken)
        if (response.code == 401) {
            val refreshed = forceRefreshSession(flutterPrefs, KEY_SELLER_SESSION, session, baseUrl)
            val newToken = refreshed?.optString("accessToken", "") ?: ""
            if (newToken.isNotEmpty()) {
                response = httpGet(url, newToken)
            }
        }
        if (response.code !in 200..299 || response.body.isEmpty()) return

        val json = JSONObject(response.body)
        val list = json.optJSONArray("notifications") ?: return
        processNotificationList(
            ctx = ctx,
            bucket = "seller_$sellerId",
            list = list,
            isSeller = true
        )
    }

    private fun processNotificationList(
        ctx: Context,
        bucket: String,
        list: JSONArray,
        isSeller: Boolean
    ) {
        val allIds = mutableListOf<String>()
        for (i in 0 until list.length()) {
            val item = list.optJSONObject(i) ?: continue
            val id = item.optString("_id", "")
            if (id.isNotEmpty()) allIds.add(id)
        }

        // Baseline existing notifications on first run so users aren't spammed with history
        if (!KijaniNotificationHelper.isBucketInitialized(ctx, bucket)) {
            KijaniNotificationHelper.addSeenIds(ctx, bucket, allIds)
            KijaniNotificationHelper.setBucketInitialized(ctx, bucket, true)
            return
        }

        val seen = KijaniNotificationHelper.getSeenIds(ctx, bucket)
        val newlyShownIds = mutableListOf<String>()
        var shownCount = 0

        for (i in 0 until list.length()) {
            val item = list.optJSONObject(i) ?: continue
            val id = item.optString("_id", "")
            if (id.isEmpty() || seen.contains(id)) continue

            newlyShownIds.add(id)
            val isRead = item.optBoolean("read", false)
            if (isRead) continue

            if (shownCount < 4) {
                val title = item.optString("title", "KijaniMart Update")
                val message = item.optString("message", "Tap to view details.")
                val type = item.optString("type", "SYSTEM")
                val orderId = item.optString("order_id", "")
                val productId = item.optString("product_id", "")
                val link = item.optString("link", "/notifications")

                val payload = JSONObject().apply {
                    put("notification_id", id)
                    put("type", type)
                    put("order_id", orderId)
                    put("product_id", productId)
                    put("link", link)
                    put("is_seller", isSeller)
                }.toString()

                val notifIntId = abs(id.hashCode()).coerceAtLeast(1000)
                KijaniNotificationHelper.showNotification(
                    context = ctx,
                    notificationId = notifIntId,
                    title = title,
                    body = message,
                    channelId = KijaniNotificationHelper.channelForType(type),
                    payloadJson = payload
                )
                shownCount++
            }
        }

        if (newlyShownIds.isNotEmpty()) {
            KijaniNotificationHelper.addSeenIds(ctx, bucket, newlyShownIds)
        }
    }

    private fun syncFlashDeals(ctx: Context, baseUrl: String) {
        val response = httpGet("$baseUrl/products/flash-sales", null)
        if (response.code !in 200..299 || response.body.isEmpty()) return

        val list = try {
            JSONArray(response.body)
        } catch (_: Throwable) {
            return
        }

        val bucket = "flash_deals"
        val currentIds = mutableListOf<String>()
        val activeProducts = mutableListOf<JSONObject>()

        for (i in 0 until list.length()) {
            val prod = list.optJSONObject(i) ?: continue
            val pid = prod.optString("product_id", prod.optString("_id", ""))
            val discount = prod.optInt("discount", 0)
            if (pid.isNotEmpty() && discount > 0) {
                currentIds.add(pid)
                activeProducts.add(prod)
            }
        }

        if (!KijaniNotificationHelper.isBucketInitialized(ctx, bucket)) {
            KijaniNotificationHelper.addSeenIds(ctx, bucket, currentIds)
            KijaniNotificationHelper.setBucketInitialized(ctx, bucket, true)
            return
        }

        val seen = KijaniNotificationHelper.getSeenIds(ctx, bucket)
        val newlySeen = mutableListOf<String>()

        for (prod in activeProducts) {
            val pid = prod.optString("product_id", prod.optString("_id", ""))
            if (pid.isEmpty() || seen.contains(pid)) continue
            newlySeen.add(pid)

            // Show at most 1 consolidated/highlighted flash deal push per background cycle
            if (newlySeen.size == 1) {
                val name = prod.optString("name", "Fresh Highland Produce")
                val discount = prod.optInt("discount", 15)
                val price = prod.optDouble("discounted_price", prod.optDouble("price", 0.0))
                val payload = JSONObject().apply {
                    put("type", "FLASH_DEAL")
                    put("product_id", pid)
                    put("link", "/products?flash=true")
                }.toString()

                KijaniNotificationHelper.showNotification(
                    context = ctx,
                    notificationId = abs("flash_$pid".hashCode()).coerceAtLeast(5000),
                    title = "⚡ Flash Sale Live: -$discount% OFF $name!",
                    body = "Grab $name now for KES ${String.format(Locale.US, "%.2f", price)} before the flash deal timer ends.",
                    channelId = KijaniNotificationHelper.CHANNEL_DEALS,
                    payloadJson = payload
                )
            }
        }

        if (newlySeen.isNotEmpty()) {
            KijaniNotificationHelper.addSeenIds(ctx, bucket, newlySeen)
        }
    }

    private fun readAndRefreshSession(
        flutterPrefs: SharedPreferences,
        prefKey: String,
        baseUrl: String
    ): JSONObject? {
        val raw = flutterPrefs.getString(prefKey, null) ?: return null
        val session = try {
            JSONObject(raw)
        } catch (_: Throwable) {
            return null
        }

        val expMs = session.optLong("accessTokenExpiresAt", 0L)
        val nowMs = System.currentTimeMillis()
        if (expMs > 0L && nowMs + 25_000L >= expMs) {
            return forceRefreshSession(flutterPrefs, prefKey, session, baseUrl) ?: session
        }
        return session
    }

    private fun forceRefreshSession(
        flutterPrefs: SharedPreferences,
        prefKey: String,
        existingSession: JSONObject,
        baseUrl: String
    ): JSONObject? {
        val refreshToken = existingSession.optString("refreshToken", "")
        if (refreshToken.isEmpty()) return null

        val body = JSONObject().apply { put("refreshToken", refreshToken) }.toString()
        val resp = httpPost("$baseUrl/api/v1/refresh-token", body, null)
        if (resp.code !in 200..299 || resp.body.isEmpty()) return null

        return try {
            val refreshed = JSONObject(resp.body)
            val newAccess = refreshed.optString("accessToken", refreshed.optString("token", ""))
            if (newAccess.isEmpty()) return null

            val merged = JSONObject(existingSession.toString())
            merged.put("accessToken", newAccess)
            merged.put("token", newAccess)
            val newRefresh = refreshed.optString("refreshToken", "")
            if (newRefresh.isNotEmpty()) merged.put("refreshToken", newRefresh)
            if (refreshed.has("accessTokenExpiresAt")) {
                merged.put("accessTokenExpiresAt", refreshed.optLong("accessTokenExpiresAt"))
            }
            if (refreshed.has("refreshTokenExpiresAt")) {
                merged.put("refreshTokenExpiresAt", refreshed.optLong("refreshTokenExpiresAt"))
            }
            val newUser = refreshed.optJSONObject("user")
            if (newUser != null) merged.put("user", newUser)

            flutterPrefs.edit().putString(prefKey, merged.toString()).apply()
            merged
        } catch (_: Throwable) {
            null
        }
    }

    private data class HttpResp(val code: Int, val body: String)

    private fun httpGet(urlStr: String, bearerToken: String?): HttpResp {
        var conn: HttpURLConnection? = null
        return try {
            conn = (URL(urlStr).openConnection() as HttpURLConnection).apply {
                requestMethod = "GET"
                connectTimeout = 15_000
                readTimeout = 20_000
                setRequestProperty("Accept", "application/json")
                if (!bearerToken.isNullOrEmpty()) {
                    setRequestProperty("Authorization", "Bearer $bearerToken")
                }
            }
            val code = conn.responseCode
            val stream = if (code in 200..299) conn.inputStream else conn.errorStream
            val text = stream?.let { BufferedReader(InputStreamReader(it)).use { r -> r.readText() } } ?: ""
            HttpResp(code, text)
        } catch (_: Throwable) {
            HttpResp(0, "")
        } finally {
            conn?.disconnect()
        }
    }

    private fun httpPost(urlStr: String, jsonBody: String, bearerToken: String?): HttpResp {
        var conn: HttpURLConnection? = null
        return try {
            conn = (URL(urlStr).openConnection() as HttpURLConnection).apply {
                requestMethod = "POST"
                doOutput = true
                connectTimeout = 15_000
                readTimeout = 20_000
                setRequestProperty("Content-Type", "application/json")
                setRequestProperty("Accept", "application/json")
                if (!bearerToken.isNullOrEmpty()) {
                    setRequestProperty("Authorization", "Bearer $bearerToken")
                }
            }
            OutputStreamWriter(conn.outputStream).use { it.write(jsonBody) }
            val code = conn.responseCode
            val stream = if (code in 200..299) conn.inputStream else conn.errorStream
            val text = stream?.let { BufferedReader(InputStreamReader(it)).use { r -> r.readText() } } ?: ""
            HttpResp(code, text)
        } catch (_: Throwable) {
            HttpResp(0, "")
        } finally {
            conn?.disconnect()
        }
    }
}
