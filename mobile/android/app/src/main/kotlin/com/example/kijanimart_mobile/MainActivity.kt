package com.example.kijanimart_mobile

import android.Manifest
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.provider.Settings
import androidx.core.app.ActivityCompat
import io.flutter.embedding.android.FlutterActivity
import io.flutter.embedding.engine.FlutterEngine
import io.flutter.plugin.common.MethodChannel
import kotlin.math.abs

class MainActivity : FlutterActivity() {
    companion object {
        private const val PUSH_CHANNEL = "com.kijanimart/push_notifications"
        private const val REQ_CODE_POST_NOTIFICATIONS = 9412
    }

    private var methodChannel: MethodChannel? = null
    private var pendingPermissionResult: MethodChannel.Result? = null
    private var pendingLaunchPayload: String? = null

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        KijaniNotificationHelper.ensureChannels(this)
        extractNotificationPayload(intent)?.let { payload ->
            pendingLaunchPayload = payload
        }
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        setIntent(intent)
        extractNotificationPayload(intent)?.let { payload ->
            if (methodChannel != null) {
                methodChannel?.invokeMethod("onNotificationTap", payload)
            } else {
                pendingLaunchPayload = payload
            }
        }
    }

    private fun extractNotificationPayload(intent: Intent?): String? {
        if (intent == null) return null
        val payload = intent.getStringExtra(KijaniNotificationHelper.EXTRA_NOTIFICATION_PAYLOAD)
        if (!payload.isNullOrBlank()) {
            intent.removeExtra(KijaniNotificationHelper.EXTRA_NOTIFICATION_PAYLOAD)
            return payload
        }
        return null
    }

    override fun configureFlutterEngine(flutterEngine: FlutterEngine) {
        super.configureFlutterEngine(flutterEngine)
        KijaniNotificationHelper.ensureChannels(this)

        val channel = MethodChannel(flutterEngine.dartExecutor.binaryMessenger, PUSH_CHANNEL)
        methodChannel = channel

        channel.setMethodCallHandler { call, result ->
            when (call.method) {
                "initialize" -> {
                    val baseUrl = call.argument<String>("baseUrl")
                    val pushEnabled = call.argument<Boolean>("pushEnabled") ?: true
                    val ordersEnabled = call.argument<Boolean>("ordersEnabled") ?: true
                    val dealsEnabled = call.argument<Boolean>("dealsEnabled") ?: true

                    KijaniNotificationHelper.ensureChannels(this)
                    KijaniNotificationHelper.saveConfig(
                        context = this,
                        baseUrl = baseUrl,
                        pushEnabled = pushEnabled,
                        ordersEnabled = ordersEnabled,
                        dealsEnabled = dealsEnabled
                    )

                    if (pushEnabled) {
                        NotificationSyncWorker.schedulePeriodic(this)
                    } else {
                        NotificationSyncWorker.cancelAll(this)
                    }

                    val initialPayload = pendingLaunchPayload
                    pendingLaunchPayload = null

                    result.success(
                        mapOf(
                            "hasPermission" to KijaniNotificationHelper.canPostNotifications(this),
                            "sdkInt" to Build.VERSION.SDK_INT,
                            "initialPayload" to initialPayload
                        )
                    )
                }

                "hasPermission" -> {
                    result.success(KijaniNotificationHelper.canPostNotifications(this))
                }

                "requestPermission" -> {
                    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                        if (KijaniNotificationHelper.canPostNotifications(this)) {
                            result.success(true)
                        } else {
                            pendingPermissionResult?.success(false)
                            pendingPermissionResult = result
                            ActivityCompat.requestPermissions(
                                this,
                                arrayOf(Manifest.permission.POST_NOTIFICATIONS),
                                REQ_CODE_POST_NOTIFICATIONS
                            )
                        }
                    } else {
                        result.success(KijaniNotificationHelper.canPostNotifications(this))
                    }
                }

                "openNotificationSettings" -> {
                    try {
                        val settingsIntent = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                            Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).apply {
                                putExtra(Settings.EXTRA_APP_PACKAGE, packageName)
                            }
                        } else {
                            Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS).apply {
                                data = Uri.fromParts("package", packageName, null)
                            }
                        }
                        settingsIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                        startActivity(settingsIntent)
                        result.success(true)
                    } catch (_: Throwable) {
                        result.success(false)
                    }
                }

                "showLocalNotification" -> {
                    val rawId = call.argument<Int>("id")
                    val title = call.argument<String>("title") ?: "KijaniMart"
                    val body = call.argument<String>("body") ?: ""
                    val type = call.argument<String>("type") ?: "SYSTEM"
                    val payload = call.argument<String>("payload") ?: "{}"
                    val channelId = call.argument<String>("channelId")
                        ?: KijaniNotificationHelper.channelForType(type)
                    val notifId = rawId ?: abs((title + body + System.currentTimeMillis()).hashCode())

                    val shown = KijaniNotificationHelper.showNotification(
                        context = this,
                        notificationId = notifId,
                        title = title,
                        body = body,
                        channelId = channelId,
                        payloadJson = payload
                    )
                    result.success(shown)
                }

                "updateConfig" -> {
                    val baseUrl = call.argument<String>("baseUrl")
                    val pushEnabled = call.argument<Boolean>("pushEnabled")
                    val ordersEnabled = call.argument<Boolean>("ordersEnabled")
                    val dealsEnabled = call.argument<Boolean>("dealsEnabled")

                    KijaniNotificationHelper.saveConfig(
                        context = this,
                        baseUrl = baseUrl,
                        pushEnabled = pushEnabled,
                        ordersEnabled = ordersEnabled,
                        dealsEnabled = dealsEnabled
                    )

                    if (KijaniNotificationHelper.isPushEnabled(this)) {
                        NotificationSyncWorker.schedulePeriodic(this)
                    } else {
                        NotificationSyncWorker.cancelAll(this)
                    }
                    result.success(true)
                }

                "markSeenIds" -> {
                    val bucket = call.argument<String>("bucket") ?: ""
                    val ids = call.argument<List<String>>("ids") ?: emptyList()
                    val markInitialized = call.argument<Boolean>("markInitialized") ?: true
                    if (bucket.isNotEmpty()) {
                        if (ids.isNotEmpty()) {
                            KijaniNotificationHelper.addSeenIds(this, bucket, ids)
                        }
                        if (markInitialized) {
                            KijaniNotificationHelper.setBucketInitialized(this, bucket, true)
                        }
                    }
                    result.success(true)
                }

                "clearBucket" -> {
                    val bucket = call.argument<String>("bucket") ?: ""
                    if (bucket.isNotEmpty()) {
                        KijaniNotificationHelper.clearBucket(this, bucket)
                    }
                    result.success(true)
                }

                "triggerBackgroundSyncNow" -> {
                    NotificationSyncWorker.triggerImmediateSync(this)
                    result.success(true)
                }

                "cancelAllNotifications" -> {
                    KijaniNotificationHelper.cancelAll(this)
                    result.success(true)
                }

                else -> result.notImplemented()
            }
        }
    }

    override fun onRequestPermissionsResult(
        requestCode: Int,
        permissions: Array<out String>,
        grantResults: IntArray
    ) {
        if (requestCode == REQ_CODE_POST_NOTIFICATIONS) {
            val granted = grantResults.isNotEmpty() &&
                grantResults[0] == PackageManager.PERMISSION_GRANTED
            pendingPermissionResult?.success(granted)
            pendingPermissionResult = null
            if (granted && KijaniNotificationHelper.isPushEnabled(this)) {
                NotificationSyncWorker.schedulePeriodic(this)
            }
            return
        }
        super.onRequestPermissionsResult(requestCode, permissions, grantResults)
    }
}
