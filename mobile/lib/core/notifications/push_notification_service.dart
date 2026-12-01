import 'dart:async';
import 'dart:convert';
import 'dart:io';
import 'package:dio/dio.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter/services.dart';
import 'package:shared_preferences/shared_preferences.dart';
import '../config/api_endpoints.dart';
import '../network/api_client.dart';
import '../network/auth_session_manager.dart';

/// Native Android Push Notification Service for KijaniMart APK:
/// - Requests Android 13+ POST_NOTIFICATIONS runtime permission cleanly
/// - Creates 3 high-priority Android NotificationChannels (Orders, Alerts, Flash Deals)
/// - Receives instant sub-second push events over Server-Sent Events (GET /notifications/stream)
/// - Automatically falls back to smart 15-second foreground sync against GET /notifications
/// - Coordinates with native Kotlin AndroidX WorkManager (NotificationSyncWorker) so alerts
///   continue arriving even when the app is minimized, swiped away, or after device reboot
/// - Deduplicates notifications across foreground & background via shared native seen-ID storage
/// - Handles tap-to-open deep linking (cold-start & warm-resume)
class PushNotificationService extends ChangeNotifier {
  static final PushNotificationService instance =
      PushNotificationService._internal();
  PushNotificationService._internal();

  static const MethodChannel _channel =
      MethodChannel('com.kijanimart/push_notifications');

  static const String _prefPushEnabled = 'kijani_push_enabled_v1';
  static const String _prefOrdersEnabled = 'kijani_push_orders_v1';
  static const String _prefDealsEnabled = 'kijani_push_deals_v1';
  static const String _prefDeviceId = 'kijani_push_device_id_v1';
  static const String _prefPromptedOnce = 'kijani_push_prompted_once_v1';

  SharedPreferences? _prefs;
  bool _initialized = false;
  bool _hasPermission = false;
  bool _pushEnabled = true;
  bool _ordersEnabled = true;
  bool _dealsEnabled = true;
  bool _sseConnected = false;
  bool _sseSupportedOnServer = true;
  bool _syncInFlight = false;
  bool _appInForeground = true;
  int _unreadCount = 0;
  DateTime? _lastSyncedAt;
  String _deviceId = '';
  String? _lastCustomerUserId;
  String? _lastSellerUserId;
  Map<String, dynamic>? _pendingTapPayload;

  final Set<String> _seenCustomerIds = <String>{};
  final Set<String> _seenSellerIds = <String>{};
  bool _customerBaselineDone = false;
  bool _sellerBaselineDone = false;

  Timer? _foregroundPollTimer;
  Timer? _sseReconnectTimer;
  HttpClient? _sseHttpClient;
  StreamSubscription<String>? _sseSub;

  void Function(Map<String, dynamic> payload)? onNotificationTap;
  void Function(int unreadCount)? onUnreadCountChanged;

  bool get isSupportedPlatform => !kIsWeb && Platform.isAndroid;
  bool get hasPermission => _hasPermission;
  bool get pushEnabled => _pushEnabled;
  bool get ordersEnabled => _ordersEnabled;
  bool get dealsEnabled => _dealsEnabled;
  bool get sseConnected => _sseConnected;
  int get unreadCount => _unreadCount;
  DateTime? get lastSyncedAt => _lastSyncedAt;
  String get deviceId => _deviceId;

  Future<void> init() async {
    if (_initialized) return;
    _initialized = true;
    _prefs = await SharedPreferences.getInstance();

    _pushEnabled = _prefs?.getBool(_prefPushEnabled) ?? true;
    _ordersEnabled = _prefs?.getBool(_prefOrdersEnabled) ?? true;
    _dealsEnabled = _prefs?.getBool(_prefDealsEnabled) ?? true;
    _deviceId = _prefs?.getString(_prefDeviceId) ?? '';
    if (_deviceId.isEmpty) {
      _deviceId =
          'android_${DateTime.now().millisecondsSinceEpoch}_${DateTime.now().microsecond}';
      await _prefs?.setString(_prefDeviceId, _deviceId);
    }

    if (isSupportedPlatform) {
      _channel.setMethodCallHandler(_handleNativeMethodCall);
      try {
        final dynamic res = await _channel.invokeMethod('initialize', {
          'baseUrl': ApiEndpoints.baseUrl,
          'pushEnabled': _pushEnabled,
          'ordersEnabled': _ordersEnabled,
          'dealsEnabled': _dealsEnabled,
        });
        if (res is Map) {
          _hasPermission = res['hasPermission'] == true;
          final rawPayload = res['initialPayload']?.toString();
          if (rawPayload != null && rawPayload.isNotEmpty) {
            _pendingTapPayload = _decodePayload(rawPayload);
          }
        }
      } catch (e) {
        debugPrint('PushNotificationService native init warning: $e');
      }
    }

    _lastCustomerUserId = AuthSessionManager.instance.customerSession?.userId;
    _lastSellerUserId = AuthSessionManager.instance.sellerSession?.userId;
    AuthSessionManager.instance.addListener(_onAuthStateChanged);

    _restartForegroundLoop();
    if (_pushEnabled && AuthSessionManager.instance.customerSession != null) {
      unawaited(_registerDeviceWithBackend());
      unawaited(_connectSseStream());
      unawaited(syncNow(showLocalForNew: false));
    }

    notifyListeners();
  }

  /// Requests Android 13+ POST_NOTIFICATIONS permission on first launch/login if not yet asked.
  Future<void> ensurePermissionPromptedOnce() async {
    if (!isSupportedPlatform || !_pushEnabled) return;
    if (_hasPermission) return;
    final alreadyPrompted = _prefs?.getBool(_prefPromptedOnce) ?? false;
    if (alreadyPrompted) return;
    await _prefs?.setBool(_prefPromptedOnce, true);
    await requestPermission();
  }

  Future<bool> requestPermission() async {
    if (!isSupportedPlatform) return false;
    try {
      final granted =
          await _channel.invokeMethod<bool>('requestPermission') ?? false;
      _hasPermission = granted;
      notifyListeners();
      if (granted) {
        await _syncNativeConfig();
        await _registerDeviceWithBackend();
        _restartForegroundLoop();
        unawaited(_connectSseStream());
      }
      return granted;
    } catch (_) {
      return false;
    }
  }

  Future<bool> refreshPermissionStatus() async {
    if (!isSupportedPlatform) return false;
    try {
      final granted =
          await _channel.invokeMethod<bool>('hasPermission') ?? false;
      if (_hasPermission != granted) {
        _hasPermission = granted;
        notifyListeners();
      }
      return granted;
    } catch (_) {
      return _hasPermission;
    }
  }

  Future<void> openSystemNotificationSettings() async {
    if (!isSupportedPlatform) return;
    try {
      await _channel.invokeMethod('openNotificationSettings');
    } catch (_) {}
  }

  void consumePendingTapPayload() {
    final payload = _pendingTapPayload;
    if (payload == null) return;
    _pendingTapPayload = null;
    onNotificationTap?.call(payload);
  }

  Future<void> setPushEnabled(bool enabled) async {
    _pushEnabled = enabled;
    await _prefs?.setBool(_prefPushEnabled, enabled);
    if (enabled && !_hasPermission) {
      await requestPermission();
    }
    await _syncNativeConfig();
    if (enabled) {
      _restartForegroundLoop();
      unawaited(_registerDeviceWithBackend());
      unawaited(_connectSseStream());
    } else {
      _stopForegroundLoop();
      _disconnectSseStream();
      await cancelAllTrayNotifications();
      unawaited(_registerDeviceWithBackend());
    }
    notifyListeners();
  }

  Future<void> setOrdersEnabled(bool enabled) async {
    _ordersEnabled = enabled;
    await _prefs?.setBool(_prefOrdersEnabled, enabled);
    await _syncNativeConfig();
    notifyListeners();
  }

  Future<void> setDealsEnabled(bool enabled) async {
    _dealsEnabled = enabled;
    await _prefs?.setBool(_prefDealsEnabled, enabled);
    await _syncNativeConfig();
    notifyListeners();
  }

  Future<void> _syncNativeConfig() async {
    if (!isSupportedPlatform) return;
    try {
      await _channel.invokeMethod('updateConfig', {
        'baseUrl': ApiEndpoints.baseUrl,
        'pushEnabled': _pushEnabled,
        'ordersEnabled': _ordersEnabled,
        'dealsEnabled': _dealsEnabled,
      });
    } catch (_) {}
  }

  Future<void> cancelAllTrayNotifications() async {
    if (!isSupportedPlatform) return;
    try {
      await _channel.invokeMethod('cancelAllNotifications');
    } catch (_) {}
  }

  Future<void> triggerNativeBackgroundSync() async {
    if (!isSupportedPlatform || !_pushEnabled) return;
    try {
      await _channel.invokeMethod('triggerBackgroundSyncNow');
    } catch (_) {}
  }

  void onAppResumed() {
    _appInForeground = true;
    unawaited(refreshPermissionStatus());
    if (_pushEnabled) {
      _restartForegroundLoop();
      if (AuthSessionManager.instance.customerSession != null) {
        unawaited(_connectSseStream());
      }
      unawaited(syncNow(showLocalForNew: true));
    }
  }

  void onAppPaused() {
    _appInForeground = false;
    _disconnectSseStream();
    _stopForegroundLoop();
    if (_pushEnabled && _hasPermission) {
      unawaited(triggerNativeBackgroundSync());
    }
  }

  // ==================== AUTH SESSION TRANSITIONS ====================

  void _onAuthStateChanged() {
    final nextCustomerId = AuthSessionManager.instance.customerSession?.userId;
    final nextSellerId = AuthSessionManager.instance.sellerSession?.userId;

    if (nextCustomerId != _lastCustomerUserId) {
      final prevId = _lastCustomerUserId;
      _lastCustomerUserId = nextCustomerId;
      _seenCustomerIds.clear();
      _customerBaselineDone = false;
      _disconnectSseStream();

      if (nextCustomerId == null || nextCustomerId.isEmpty) {
        _setUnreadCount(0);
        if (prevId != null && prevId.isNotEmpty) {
          unawaited(_clearNativeBucket('user_$prevId'));
        }
        unawaited(cancelAllTrayNotifications());
      } else {
        unawaited(_syncNativeConfig());
        unawaited(_registerDeviceWithBackend());
        unawaited(syncNow(showLocalForNew: false));
        if (_appInForeground && _pushEnabled) {
          unawaited(_connectSseStream());
        }
      }
    }

    if (nextSellerId != _lastSellerUserId) {
      final prevSellerId = _lastSellerUserId;
      _lastSellerUserId = nextSellerId;
      _seenSellerIds.clear();
      _sellerBaselineDone = false;
      if (nextSellerId == null || nextSellerId.isEmpty) {
        if (prevSellerId != null && prevSellerId.isNotEmpty) {
          unawaited(_clearNativeBucket('seller_$prevSellerId'));
        }
      } else {
        unawaited(syncNow(showLocalForNew: false));
      }
    }
  }

  // ==================== REAL-TIME SSE STREAM ====================

  Future<void> _connectSseStream() async {
    if (!_pushEnabled || !_appInForeground || !_sseSupportedOnServer) return;
    final session = AuthSessionManager.instance.customerSession;
    if (session == null || session.accessToken.isEmpty) return;

    _disconnectSseStream();

    try {
      final scope = session.isAdmin ? 'all' : 'mine';
      final uri = Uri.parse(ApiEndpoints.notificationsStream(scope: scope));

      final client = HttpClient()
        ..connectionTimeout = const Duration(seconds: 15)
        ..idleTimeout = const Duration(minutes: 5);
      _sseHttpClient = client;

      final req = await client.getUrl(uri);
      req.headers.set(HttpHeaders.acceptHeader, 'text/event-stream');
      req.headers.set(HttpHeaders.cacheControlHeader, 'no-cache');
      req.headers.set(
        HttpHeaders.authorizationHeader,
        'Bearer ${session.accessToken}',
      );

      final resp = await req.close();
      if (resp.statusCode == 404) {
        // Deployed server doesn't expose /stream yet; gracefully rely on fast polling + WorkManager
        _sseSupportedOnServer = false;
        _disconnectSseStream();
        return;
      }
      if (resp.statusCode == 401) {
        _disconnectSseStream();
        try {
          await ApiClient.instance.refreshAuthSession(useSeller: false);
          _scheduleSseReconnect(const Duration(seconds: 3));
        } catch (_) {}
        return;
      }
      if (resp.statusCode < 200 || resp.statusCode >= 300) {
        _disconnectSseStream();
        _scheduleSseReconnect(const Duration(seconds: 12));
        return;
      }

      _sseConnected = true;
      notifyListeners();

      String currentEvent = 'message';
      final dataLines = <String>[];

      _sseSub = resp
          .transform(utf8.decoder)
          .transform(const LineSplitter())
          .listen(
        (line) {
          if (line.isEmpty) {
            if (dataLines.isNotEmpty) {
              final raw = dataLines.join('\n');
              _handleSseEvent(currentEvent, raw);
              dataLines.clear();
            }
            currentEvent = 'message';
            return;
          }
          if (line.startsWith(':')) return; // heartbeat comment
          if (line.startsWith('event:')) {
            currentEvent = line.substring(6).trim();
          } else if (line.startsWith('data:')) {
            dataLines.add(line.substring(5).trim());
          }
        },
        onError: (_) {
          _disconnectSseStream();
          if (_appInForeground && _pushEnabled) {
            _scheduleSseReconnect(const Duration(seconds: 8));
          }
        },
        onDone: () {
          _disconnectSseStream();
          if (_appInForeground && _pushEnabled) {
            _scheduleSseReconnect(const Duration(seconds: 6));
          }
        },
        cancelOnError: true,
      );
    } catch (_) {
      _disconnectSseStream();
      if (_appInForeground && _pushEnabled) {
        _scheduleSseReconnect(const Duration(seconds: 12));
      }
    }
  }

  void _handleSseEvent(String eventName, String rawData) {
    if (eventName != 'notification') return;
    try {
      final decoded = jsonDecode(rawData);
      if (decoded is! Map) return;
      final notif = Map<String, dynamic>.from(decoded);
      final id = (notif['_id'] ?? '').toString();
      final userId = AuthSessionManager.instance.customerSession?.userId ?? '';

      if (id.isNotEmpty && _seenCustomerIds.contains(id)) return;
      if (id.isNotEmpty) {
        _seenCustomerIds.add(id);
        if (userId.isNotEmpty) {
          unawaited(_markNativeSeenIds('user_$userId', [id]));
        }
      }

      _setUnreadCount(_unreadCount + 1);
      _lastSyncedAt = DateTime.now();

      if (_pushEnabled && _ordersEnabled) {
        unawaited(_showNotificationFromMap(notif, isSeller: false));
      }
      notifyListeners();
    } catch (_) {}
  }

  void _disconnectSseStream() {
    _sseReconnectTimer?.cancel();
    _sseReconnectTimer = null;
    _sseSub?.cancel();
    _sseSub = null;
    try {
      _sseHttpClient?.close(force: true);
    } catch (_) {}
    _sseHttpClient = null;
    if (_sseConnected) {
      _sseConnected = false;
      notifyListeners();
    }
  }

  void _scheduleSseReconnect(Duration delay) {
    _sseReconnectTimer?.cancel();
    _sseReconnectTimer = Timer(delay, () {
      if (_appInForeground && _pushEnabled && _sseSupportedOnServer) {
        unawaited(_connectSseStream());
      }
    });
  }

  // ==================== FOREGROUND POLLING & SYNC ====================

  void _restartForegroundLoop() {
    _stopForegroundLoop();
    if (!_pushEnabled) return;
    _foregroundPollTimer = Timer.periodic(
      const Duration(seconds: 15),
      (_) {
        if (!_appInForeground || !_pushEnabled) return;
        // If SSE is actively streaming, poll less aggressively (still acts as safety net)
        if (_sseConnected &&
            _lastSyncedAt != null &&
            DateTime.now().difference(_lastSyncedAt!) <
                const Duration(seconds: 45)) {
          return;
        }
        unawaited(syncNow(showLocalForNew: true));
      },
    );
  }

  void _stopForegroundLoop() {
    _foregroundPollTimer?.cancel();
    _foregroundPollTimer = null;
  }

  Future<void> syncNow({bool showLocalForNew = true}) async {
    if (_syncInFlight) return;
    _syncInFlight = true;
    try {
      final customerSession = AuthSessionManager.instance.customerSession;
      if (customerSession != null) {
        await _syncCustomerNotifications(
          customerSession,
          showLocalForNew: showLocalForNew,
        );
      }

      final sellerSession = AuthSessionManager.instance.sellerSession;
      if (sellerSession != null) {
        await _syncSellerNotifications(
          sellerSession,
          showLocalForNew: showLocalForNew,
        );
      }

      _lastSyncedAt = DateTime.now();
      notifyListeners();
    } finally {
      _syncInFlight = false;
    }
  }

  Future<void> _syncCustomerNotifications(
    AuthSessionData session, {
    required bool showLocalForNew,
  }) async {
    try {
      final res = await ApiClient.instance.dio.get(
        ApiEndpoints.notifications(
          scope: session.isAdmin ? 'all' : 'mine',
          limit: 30,
        ),
      );
      if (res.data is! Map) return;
      final data = Map<String, dynamic>.from(res.data as Map);
      final nextUnread = (data['unread_count'] as num?)?.toInt() ?? 0;
      _setUnreadCount(nextUnread);

      final rawList = (data['notifications'] as List?)
              ?.whereType<Map>()
              .map((e) => Map<String, dynamic>.from(e))
              .toList() ??
          const <Map<String, dynamic>>[];

      final allIds = rawList
          .map((n) => (n['_id'] ?? '').toString())
          .where((id) => id.isNotEmpty)
          .toList();

      final bucket = 'user_${session.userId}';

      if (!_customerBaselineDone) {
        _seenCustomerIds.addAll(allIds);
        _customerBaselineDone = true;
        await _markNativeSeenIds(bucket, allIds);
        return;
      }

      final newlySeen = <String>[];
      int shown = 0;

      for (final notif in rawList) {
        final id = (notif['_id'] ?? '').toString();
        if (id.isEmpty || _seenCustomerIds.contains(id)) continue;
        _seenCustomerIds.add(id);
        newlySeen.add(id);

        final isRead = notif['read'] == true;
        if (!isRead && showLocalForNew && _pushEnabled && _ordersEnabled && shown < 3) {
          await _showNotificationFromMap(notif, isSeller: false);
          shown++;
        }
      }

      if (newlySeen.isNotEmpty) {
        await _markNativeSeenIds(bucket, newlySeen);
      }
    } catch (_) {}
  }

  Future<void> _syncSellerNotifications(
    AuthSessionData session, {
    required bool showLocalForNew,
  }) async {
    try {
      final res = await ApiClient.instance.dio.get(
        ApiEndpoints.sellerNotifications,
        options: Options(extra: {'useSellerSession': true}),
      );
      if (res.data is! Map) return;
      final rawList = (res.data['notifications'] as List?)
              ?.whereType<Map>()
              .map((e) => Map<String, dynamic>.from(e))
              .toList() ??
          const <Map<String, dynamic>>[];

      final allIds = rawList
          .map((n) => (n['_id'] ?? '').toString())
          .where((id) => id.isNotEmpty)
          .toList();

      final bucket = 'seller_${session.userId}';

      if (!_sellerBaselineDone) {
        _seenSellerIds.addAll(allIds);
        _sellerBaselineDone = true;
        await _markNativeSeenIds(bucket, allIds);
        return;
      }

      final newlySeen = <String>[];
      int shown = 0;

      for (final notif in rawList) {
        final id = (notif['_id'] ?? '').toString();
        if (id.isEmpty || _seenSellerIds.contains(id)) continue;
        _seenSellerIds.add(id);
        newlySeen.add(id);

        final isRead = notif['read'] == true;
        if (!isRead && showLocalForNew && _pushEnabled && _ordersEnabled && shown < 2) {
          await _showNotificationFromMap(notif, isSeller: true);
          shown++;
        }
      }

      if (newlySeen.isNotEmpty) {
        await _markNativeSeenIds(bucket, newlySeen);
      }
    } catch (_) {}
  }

  // ==================== INSTANT PUSH TRIGGERS & TEST ====================

  Future<bool> showNativeNotification({
    required String title,
    required String body,
    String type = 'SYSTEM',
    Map<String, dynamic>? payload,
    int? id,
  }) async {
    if (!isSupportedPlatform) return false;
    if (!_hasPermission) {
      final granted = await requestPermission();
      if (!granted) return false;
    }
    try {
      final shown = await _channel.invokeMethod<bool>('showLocalNotification', {
        'id': id,
        'title': title,
        'body': body,
        'type': type,
        'payload': jsonEncode(payload ?? {'type': type}),
      });
      return shown == true;
    } catch (_) {
      return false;
    }
  }

  Future<void> _showNotificationFromMap(
    Map<String, dynamic> notif, {
    required bool isSeller,
  }) async {
    final id = (notif['_id'] ?? '').toString();
    final title = (notif['title'] ?? 'KijaniMart Update').toString();
    final body = (notif['message'] ?? 'Tap to view details.').toString();
    final type = (notif['type'] ?? 'SYSTEM').toString();
    final orderId = (notif['order_id'] ?? '').toString();
    final productId = (notif['product_id'] ?? '').toString();
    final link = (notif['link'] ?? '/notifications').toString();

    await showNativeNotification(
      id: id.isNotEmpty ? id.hashCode.abs() + 1000 : null,
      title: title,
      body: body,
      type: type,
      payload: {
        'notification_id': id,
        'type': type,
        'order_id': orderId,
        'product_id': productId,
        'link': link,
        'is_seller': isSeller,
      },
    );
  }

  /// Immediately displays a rich Android notification when an order is confirmed.
  Future<void> notifyOrderConfirmed(String orderId) async {
    if (!_pushEnabled || !_ordersEnabled) return;
    final label = orderId.isNotEmpty ? '#$orderId' : '';
    await showNativeNotification(
      title: 'Order $label Confirmed! 🛒⚡'.replaceAll('  ', ' '),
      body:
          'Your fresh groceries are locked in and being packed for 20-minute express dispatch. Tap to view your POS receipt & track delivery.',
      type: 'ORDER_CONFIRMED',
      payload: {
        'type': 'ORDER_CONFIRMED',
        'order_id': orderId,
        'link': orderId.isNotEmpty ? '/orders/$orderId' : '/orders',
      },
    );
  }

  /// Sends a real Android push notification so the user can test immediately after downloading the APK.
  /// If signed in and backend supports POST /notifications/test-push, creates a real server notification;
  /// otherwise (or if Render isn't redeployed yet), fires a direct native Android heads-up push.
  Future<String> sendTestPushNotification() async {
    if (!isSupportedPlatform) {
      return 'Native Android push notifications run on Android APK devices.';
    }
    if (!_hasPermission) {
      final granted = await requestPermission();
      if (!granted) {
        return 'Permission denied. Please enable Notifications for KijaniMart in Android Settings.';
      }
    }

    final session = AuthSessionManager.instance.customerSession;
    if (session != null) {
      try {
        final res = await ApiClient.instance.dio.post(
          ApiEndpoints.notificationsTestPush,
        );
        if (res.data is Map && res.data['notification'] is Map) {
          final created =
              Map<String, dynamic>.from(res.data['notification'] as Map);
          final id = (created['_id'] ?? '').toString();
          if (id.isNotEmpty && !_seenCustomerIds.contains(id)) {
            _seenCustomerIds.add(id);
            await _markNativeSeenIds('user_${session.userId}', [id]);
            await _showNotificationFromMap(created, isSeller: false);
            _setUnreadCount(_unreadCount + 1);
          }
          return '✓ Server push notification delivered to your Android status bar!';
        }
      } catch (_) {
        // Fallback smoothly to native local push if Render hasn't deployed /test-push yet
      }
    }

    final firstName = session?.firstName.isNotEmpty == true
        ? session!.firstName
        : 'Shopper';
    final shown = await showNativeNotification(
      title: 'KijaniMart Push Alerts Are Live! 🥬⚡',
      body:
          'Hi $firstName! Order confirmations, 20-minute rider updates, and flash deal alerts are active on your device.',
      type: 'ORDER_CONFIRMED',
      payload: {
        'type': 'SYSTEM',
        'link': '/notifications',
      },
    );

    return shown
        ? '✓ Test push notification sent! Check your Android notification bar.'
        : 'Could not display notification. Check Android notification settings.';
  }

  // ==================== BACKEND DEVICE TOKEN REGISTRATION ====================

  Future<void> _registerDeviceWithBackend() async {
    final session = AuthSessionManager.instance.customerSession;
    if (session == null || _deviceId.isEmpty) return;
    try {
      await ApiClient.instance.dio.post(
        ApiEndpoints.notificationsDeviceToken,
        data: {
          'device_id': _deviceId,
          'platform': 'android',
          'token': 'kijani_native_workmanager_sse_$_deviceId',
          'push_enabled': _pushEnabled && _hasPermission,
          'app_version': '1.0.0',
        },
      );
    } catch (_) {
      // Silently ignore if backend doesn't have /device-token deployed yet
    }
  }

  // ==================== NATIVE BRIDGE HELPERS ====================

  Future<void> _markNativeSeenIds(String bucket, List<String> ids) async {
    if (!isSupportedPlatform || bucket.isEmpty) return;
    try {
      await _channel.invokeMethod('markSeenIds', {
        'bucket': bucket,
        'ids': ids,
        'markInitialized': true,
      });
    } catch (_) {}
  }

  Future<void> _clearNativeBucket(String bucket) async {
    if (!isSupportedPlatform || bucket.isEmpty) return;
    try {
      await _channel.invokeMethod('clearBucket', {'bucket': bucket});
    } catch (_) {}
  }

  Future<dynamic> _handleNativeMethodCall(MethodCall call) async {
    if (call.method == 'onNotificationTap') {
      final raw = call.arguments?.toString() ?? '{}';
      final payload = _decodePayload(raw);
      if (onNotificationTap != null) {
        onNotificationTap!(payload);
      } else {
        _pendingTapPayload = payload;
      }
    }
    return null;
  }

  Map<String, dynamic> _decodePayload(String raw) {
    try {
      final parsed = jsonDecode(raw);
      if (parsed is Map) {
        return Map<String, dynamic>.from(parsed);
      }
    } catch (_) {}
    return <String, dynamic>{};
  }

  void _setUnreadCount(int count) {
    final safe = count < 0 ? 0 : count;
    if (_unreadCount != safe) {
      _unreadCount = safe;
      onUnreadCountChanged?.call(safe);
      notifyListeners();
    }
  }
}
