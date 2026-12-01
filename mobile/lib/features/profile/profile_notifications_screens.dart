import 'dart:convert';
import 'package:dio/dio.dart';
import 'package:flutter/material.dart';
import 'package:image_picker/image_picker.dart';
import '../../core/config/api_endpoints.dart';
import '../../core/network/api_client.dart';
import '../../core/network/auth_session_manager.dart';
import '../../core/notifications/push_notification_service.dart';
import '../../core/utils/app_utils.dart';
import '../../shared/widgets/shared_widgets.dart';

/// 1. Customer & Admin Profile Dashboard, Pending Reviews, Password Rotation & 365-Day GDPR Self-Suspension
/// Redesigned with Pinterest Executive Profile Hero Card, real Base64/URL Avatar rendering (`KijaniAvatar`),
/// Bento KPI Stat Cards, Segmented Tab Switcher, and Product Thumbnails on Pending Reviews.
class ProfileScreen extends StatefulWidget {
  final String initialTab; // 'profile' | 'reviews' | 'security'
  final VoidCallback onOpenAdminConsole;
  final VoidCallback onOpenOrders;
  final ValueChanged<String> onOpenOrderReceipt;
  final VoidCallback onSignedOut;

  const ProfileScreen({
    super.key,
    this.initialTab = 'profile',
    required this.onOpenAdminConsole,
    required this.onOpenOrders,
    required this.onOpenOrderReceipt,
    required this.onSignedOut,
  });

  @override
  State<ProfileScreen> createState() => _ProfileScreenState();
}

class _ProfileScreenState extends State<ProfileScreen> {
  late String _tab;
  Map<String, dynamic> _stats = {};
  List<Map<String, dynamic>> _recentOrders = [];
  List<Map<String, dynamic>> _pendingReviews = [];
  List<Map<String, dynamic>> _reviewedItems = [];

  final _firstNameCtrl = TextEditingController();
  final _lastNameCtrl = TextEditingController();
  final _phoneCtrl = TextEditingController();
  final _bioCtrl = TextEditingController();
  final _avatarUrlCtrl = TextEditingController();
  final _cityCtrl = TextEditingController();
  final _areaCtrl = TextEditingController();
  final _streetCtrl = TextEditingController();
  final _buildingCtrl = TextEditingController();

  final _currentPwCtrl = TextEditingController();
  final _newPwCtrl = TextEditingController();
  final _suspendPwCtrl = TextEditingController();
  final _suspendReasonCtrl = TextEditingController();

  bool _loading = true;
  bool _saving = false;
  String _toast = '';
  String _error = '';

  @override
  void initState() {
    super.initState();
    _tab = widget.initialTab;
    _seedFromCachedSession();
    _fetchProfileAndReviews();
  }

  void _seedFromCachedSession() {
    final u = AuthSessionManager.instance.customerSession?.user;
    if (u == null) return;
    _firstNameCtrl.text = (u['first_name'] ?? '').toString();
    _lastNameCtrl.text = (u['last_name'] ?? '').toString();
    _phoneCtrl.text = (u['phone'] ?? '').toString();
    _bioCtrl.text = (u['bio'] ?? '').toString();
    _avatarUrlCtrl.text = (u['avatar'] ?? '').toString();
    final addr = u['address'] is Map ? u['address'] as Map : {};
    _cityCtrl.text = (addr['city'] ?? 'Nairobi').toString();
    _areaCtrl.text = (addr['area'] ?? '').toString();
    _streetCtrl.text = (addr['street'] ?? '').toString();
    _buildingCtrl.text = (addr['building_number'] ?? '').toString();
  }

  Future<void> _fetchProfileAndReviews() async {
    setState(() => _loading = true);
    try {
      final results = await Future.wait([
        ApiClient.instance.dio.get(ApiEndpoints.profile),
        ApiClient.instance.dio.get(ApiEndpoints.pendingReviews),
      ]);

      final profData = results[0].data;
      if (profData is Map) {
        if (profData['user'] is Map) {
          final u = Map<String, dynamic>.from(profData['user'] as Map);
          await AuthSessionManager.instance.updateUserFields(u);
          _firstNameCtrl.text = (u['first_name'] ?? '').toString();
          _lastNameCtrl.text = (u['last_name'] ?? '').toString();
          _phoneCtrl.text = (u['phone'] ?? '').toString();
          _bioCtrl.text = (u['bio'] ?? '').toString();
          _avatarUrlCtrl.text = (u['avatar'] ?? '').toString();
          final addr = u['address'] is Map ? u['address'] as Map : {};
          _cityCtrl.text = (addr['city'] ?? 'Nairobi').toString();
          _areaCtrl.text = (addr['area'] ?? '').toString();
          _streetCtrl.text = (addr['street'] ?? '').toString();
          _buildingCtrl.text = (addr['building_number'] ?? '').toString();
        }
        if (profData['stats'] is Map) {
          _stats = Map<String, dynamic>.from(profData['stats'] as Map);
        }
        if (profData['recent_orders'] is List) {
          _recentOrders = (profData['recent_orders'] as List)
              .map((e) => Map<String, dynamic>.from(e as Map))
              .toList();
        }
      }

      final revData = results[1].data;
      if (revData is Map) {
        _pendingReviews = (revData['pending'] as List?)
                ?.map((e) => Map<String, dynamic>.from(e as Map))
                .toList() ??
            [];
        _reviewedItems = (revData['reviewed'] as List?)
                ?.map((e) => Map<String, dynamic>.from(e as Map))
                .toList() ??
            [];
      }
    } catch (_) {
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<void> _pickAvatarImage() async {
    try {
      final picker = ImagePicker();
      final picked = await picker.pickImage(
        source: ImageSource.gallery,
        maxWidth: 360,
        maxHeight: 360,
        imageQuality: 85,
      );
      if (picked == null) return;
      final bytes = await picked.readAsBytes();
      final dataUrl = 'data:image/jpeg;base64,${base64Encode(bytes)}';
      setState(() {
        _avatarUrlCtrl.text = dataUrl;
      });
      await _saveProfile();
    } catch (e) {
      setState(() => _error = 'Could not pick image: $e');
    }
  }

  Future<void> _saveProfile() async {
    setState(() {
      _saving = true;
      _error = '';
      _toast = '';
    });
    try {
      final res = await ApiClient.instance.dio.patch(
        ApiEndpoints.profile,
        data: {
          'first_name': _firstNameCtrl.text.trim(),
          'last_name': _lastNameCtrl.text.trim(),
          'phone': _phoneCtrl.text.trim(),
          'bio': _bioCtrl.text.trim(),
          'avatar': _avatarUrlCtrl.text.trim(),
          'address': {
            'city': _cityCtrl.text.trim(),
            'area': _areaCtrl.text.trim(),
            'street': _streetCtrl.text.trim(),
            'building_number': _buildingCtrl.text.trim(),
          },
        },
      );
      if (res.data is Map && res.data['user'] is Map) {
        await AuthSessionManager.instance.updateUserFields(
          Map<String, dynamic>.from(res.data['user'] as Map),
        );
      }
      setState(() => _toast = '✓ Profile photo & delivery details updated!');
    } on DioException catch (e) {
      setState(() {
        _error = (e.response?.data is Map
                ? e.response?.data['message']?.toString()
                : e.message) ??
            'Failed to update profile.';
      });
    } finally {
      if (mounted) setState(() => _saving = false);
    }
  }

  Future<void> _changePassword() async {
    if (_newPwCtrl.text.length < 8) {
      setState(
        () => _error = 'New password must be at least 8 characters long.',
      );
      return;
    }
    setState(() {
      _saving = true;
      _error = '';
      _toast = '';
    });
    try {
      await ApiClient.instance.dio.patch(
        ApiEndpoints.changePassword,
        data: {
          'current_password': _currentPwCtrl.text,
          'new_password': _newPwCtrl.text,
        },
      );
      _currentPwCtrl.clear();
      _newPwCtrl.clear();
      setState(
        () => _toast = '✓ Password updated & session tokens rotated!',
      );
    } on DioException catch (e) {
      setState(() {
        _error = (e.response?.data is Map
                ? e.response?.data['message']?.toString()
                : e.message) ??
            'Could not change password.';
      });
    } finally {
      if (mounted) setState(() => _saving = false);
    }
  }

  Future<void> _selfSuspendAccount() async {
    if (_suspendPwCtrl.text.isEmpty) {
      setState(
        () =>
            _error = 'Enter your current password to confirm GDPR suspension.',
      );
      return;
    }
    setState(() {
      _saving = true;
      _error = '';
    });
    try {
      await ApiClient.instance.dio.post(
        ApiEndpoints.suspendAccount,
        data: {
          'password': _suspendPwCtrl.text,
          'reason': _suspendReasonCtrl.text.trim(),
        },
      );
      await AuthSessionManager.instance.clearSession(useSeller: false);
      widget.onSignedOut();
    } on DioException catch (e) {
      setState(() {
        _error = (e.response?.data is Map
                ? e.response?.data['message']?.toString()
                : e.message) ??
            'Account suspension failed.';
      });
    } finally {
      if (mounted) setState(() => _saving = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final session = AuthSessionManager.instance.customerSession;
    if (session == null) return const SizedBox.shrink();

    final resolvedAvatar = _avatarUrlCtrl.text.trim().isNotEmpty
        ? _avatarUrlCtrl.text.trim()
        : (session.user['avatar'] ?? '').toString().trim();

    return RefreshIndicator(
      color: KijaniColors.emerald,
      onRefresh: _fetchProfileAndReviews,
      child: ListView(
        padding: const EdgeInsets.fromLTRB(16, 16, 16, 44),
        children: [
          // 1. PINTEREST DEEP-EMERALD PROFILE HERO CARD
          Container(
            clipBehavior: Clip.antiAlias,
            decoration: BoxDecoration(
              borderRadius: BorderRadius.circular(26),
              gradient: const LinearGradient(
                begin: Alignment.topLeft,
                end: Alignment.bottomRight,
                colors: [
                  Color(0xFF064E3B),
                  Color(0xFF047857),
                  Color(0xFF10B981),
                ],
              ),
              boxShadow: [
                BoxShadow(
                  color: const Color(0xFF064E3B).withValues(alpha: 0.25),
                  blurRadius: 22,
                  offset: const Offset(0, 10),
                ),
              ],
            ),
            child: Stack(
              children: [
                Positioned(
                  right: -45,
                  top: -45,
                  child: Container(
                    width: 160,
                    height: 160,
                    decoration: BoxDecoration(
                      shape: BoxShape.circle,
                      color: Colors.white.withValues(alpha: 0.08),
                    ),
                  ),
                ),
                Positioned(
                  left: -35,
                  bottom: -45,
                  child: Container(
                    width: 130,
                    height: 130,
                    decoration: BoxDecoration(
                      shape: BoxShape.circle,
                      color: Colors.white.withValues(alpha: 0.06),
                    ),
                  ),
                ),
                Padding(
                  padding: const EdgeInsets.all(20),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Row(
                        children: [
                          KijaniAvatar(
                            avatarUrl: resolvedAvatar,
                            fallbackName: session.fullName,
                            radius: 36,
                            ringColor: Colors.white,
                            ringWidth: 3,
                            onEditTap: _pickAvatarImage,
                          ),
                          const SizedBox(width: 16),
                          Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Container(
                                  padding: const EdgeInsets.symmetric(
                                    horizontal: 10,
                                    vertical: 3.5,
                                  ),
                                  decoration: BoxDecoration(
                                    color: session.isAdmin
                                        ? const Color(0xFFFBBF24)
                                        : Colors.white.withValues(alpha: 0.18),
                                    borderRadius: BorderRadius.circular(999),
                                  ),
                                  child: Text(
                                    session.isAdmin
                                        ? '🛡️ Store Administrator'
                                        : session.isSeller
                                            ? '🏪 Verified Seller'
                                            : '🌿 Verified Member',
                                    style: TextStyle(
                                      fontSize: 10.5,
                                      fontWeight: FontWeight.w900,
                                      color: session.isAdmin
                                          ? const Color(0xFF78350F)
                                          : Colors.white,
                                    ),
                                  ),
                                ),
                                const SizedBox(height: 6),
                                Text(
                                  session.fullName,
                                  maxLines: 1,
                                  overflow: TextOverflow.ellipsis,
                                  style: const TextStyle(
                                    fontSize: 21,
                                    fontWeight: FontWeight.w900,
                                    color: Colors.white,
                                    letterSpacing: -0.3,
                                  ),
                                ),
                                const SizedBox(height: 2),
                                Text(
                                  session.email,
                                  maxLines: 1,
                                  overflow: TextOverflow.ellipsis,
                                  style: TextStyle(
                                    fontSize: 12,
                                    color: Colors.white.withValues(alpha: 0.85),
                                    fontWeight: FontWeight.w600,
                                  ),
                                ),
                                if (_phoneCtrl.text.trim().isNotEmpty)
                                  Padding(
                                    padding: const EdgeInsets.only(top: 2),
                                    child: Text(
                                      '📞 ${_phoneCtrl.text.trim()}',
                                      style: const TextStyle(
                                        fontSize: 11.5,
                                        color: Color(0xFFA7F3D0),
                                        fontWeight: FontWeight.w700,
                                      ),
                                    ),
                                  ),
                              ],
                            ),
                          ),
                        ],
                      ),
                      const SizedBox(height: 18),
                      Wrap(
                        spacing: 8,
                        runSpacing: 8,
                        children: [
                          _buildHeroActionPill(
                            icon: Icons.photo_camera_outlined,
                            label: 'Change Photo',
                            bg: Colors.white.withValues(alpha: 0.16),
                            fg: Colors.white,
                            onTap: _pickAvatarImage,
                          ),
                          if (session.isAdmin)
                            _buildHeroActionPill(
                              icon: Icons.admin_panel_settings_rounded,
                              label: 'Admin Console',
                              bg: const Color(0xFFFBBF24),
                              fg: const Color(0xFF78350F),
                              onTap: widget.onOpenAdminConsole,
                            ),
                          _buildHeroActionPill(
                            icon: Icons.local_shipping_outlined,
                            label: 'Track Orders',
                            bg: Colors.white,
                            fg: KijaniColors.emeraldDark,
                            onTap: widget.onOpenOrders,
                          ),
                          _buildHeroActionPill(
                            icon: Icons.logout_rounded,
                            label: 'Sign Out',
                            bg: const Color(0xFFFEE2E2),
                            fg: const Color(0xFFB91C1C),
                            onTap: () async {
                              final rt = session.refreshToken;
                              await AuthSessionManager.instance.clearSession(
                                useSeller: false,
                              );
                              if (rt != null) {
                                ApiClient.instance.dio
                                    .post(
                                      ApiEndpoints.logout,
                                      data: {'refreshToken': rt},
                                    )
                                    .catchError(
                                      (_) => Response(
                                        requestOptions: RequestOptions(),
                                      ),
                                    );
                              }
                              widget.onSignedOut();
                            },
                          ),
                        ],
                      ),
                    ],
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(height: 14),

          // 2. BENTO KPI METRICS GRID
          Container(
            padding: const EdgeInsets.all(14),
            decoration: BoxDecoration(
              color: Colors.white,
              borderRadius: BorderRadius.circular(22),
              border: Border.all(color: KijaniColors.slate200),
              boxShadow: [
                BoxShadow(
                  color: KijaniColors.slate900.withValues(alpha: 0.04),
                  blurRadius: 14,
                  offset: const Offset(0, 6),
                ),
              ],
            ),
            child: Column(
              children: [
                Row(
                  children: [
                    Expanded(
                      child: _buildBentoStat(
                        icon: Icons.shopping_bag_rounded,
                        iconColor: KijaniColors.emerald,
                        iconBg: KijaniColors.emeraldLight,
                        label: 'ORDERS PLACED',
                        value: '${_stats['orders_count'] ?? 0}',
                      ),
                    ),
                    const SizedBox(width: 10),
                    Expanded(
                      child: _buildBentoStat(
                        icon: Icons.payments_rounded,
                        iconColor: const Color(0xFFD97706),
                        iconBg: const Color(0xFFFEF3C7),
                        label: 'LIFETIME SPEND',
                        value:
                            '${PricingUtils.formatKES(_stats['total_spent'] as num?)} KES',
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 10),
                Row(
                  children: [
                    Expanded(
                      child: _buildBentoStat(
                        icon: Icons.favorite_rounded,
                        iconColor: const Color(0xFFE11D48),
                        iconBg: const Color(0xFFFFE4E6),
                        label: 'WISHLIST',
                        value: '${session.wishlist.length}',
                      ),
                    ),
                    const SizedBox(width: 8),
                    Expanded(
                      child: _buildBentoStat(
                        icon: Icons.shopping_cart_rounded,
                        iconColor: const Color(0xFF2563EB),
                        iconBg: const Color(0xFFDBEAFE),
                        label: 'IN BASKET',
                        value: '${AuthSessionManager.instance.cartCount}',
                      ),
                    ),
                    const SizedBox(width: 8),
                    Expanded(
                      child: _buildBentoStat(
                        icon: Icons.star_rounded,
                        iconColor: const Color(0xFFD97706),
                        iconBg: const Color(0xFFFEF3C7),
                        label: 'TO REVIEW',
                        value: '${_pendingReviews.length}',
                      ),
                    ),
                  ],
                ),
              ],
            ),
          ),
          const SizedBox(height: 14),

          // 3. SEGMENTED PILL SUB-TABS
          Container(
            padding: const EdgeInsets.all(4),
            decoration: BoxDecoration(
              color: Colors.white,
              borderRadius: BorderRadius.circular(16),
              border: Border.all(color: KijaniColors.slate200),
            ),
            child: Row(
              children: [
                _buildTabPill('profile', 'Account & Address'),
                _buildTabPill(
                  'reviews',
                  'Reviews (${_pendingReviews.length})',
                ),
                _buildTabPill('security', 'Security & GDPR'),
              ],
            ),
          ),
          const SizedBox(height: 14),

          if (_toast.isNotEmpty)
            Container(
              margin: const EdgeInsets.only(bottom: 12),
              padding: const EdgeInsets.all(12),
              decoration: BoxDecoration(
                color: KijaniColors.emeraldLight,
                borderRadius: BorderRadius.circular(14),
                border: Border.all(color: KijaniColors.emeraldBorder),
              ),
              child: Text(
                _toast,
                style: const TextStyle(
                  color: KijaniColors.emeraldDark,
                  fontWeight: FontWeight.w800,
                  fontSize: 12.5,
                ),
              ),
            ),
          if (_error.isNotEmpty)
            Container(
              margin: const EdgeInsets.only(bottom: 12),
              padding: const EdgeInsets.all(12),
              decoration: BoxDecoration(
                color: const Color(0xFFFEE2E2),
                borderRadius: BorderRadius.circular(14),
              ),
              child: Text(
                _error,
                style: const TextStyle(
                  color: KijaniColors.danger,
                  fontWeight: FontWeight.w800,
                  fontSize: 12.5,
                ),
              ),
            ),

          if (_loading)
            const Padding(
              padding: EdgeInsets.all(28),
              child: Center(
                child: CircularProgressIndicator(color: KijaniColors.emerald),
              ),
            )
          else if (_tab == 'profile')
            Container(
              padding: const EdgeInsets.all(18),
              decoration: BoxDecoration(
                color: Colors.white,
                borderRadius: BorderRadius.circular(22),
                border: Border.all(color: KijaniColors.slate200),
              ),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  const Text(
                    'Personal Contact & Default Nairobi Address',
                    style: TextStyle(
                      fontSize: 16.5,
                      fontWeight: FontWeight.w900,
                      color: KijaniColors.slate900,
                    ),
                  ),
                  const SizedBox(height: 4),
                  const Text(
                    'Pre-filled automatically during 20-minute express checkout.',
                    style: TextStyle(
                      fontSize: 12,
                      color: KijaniColors.slate500,
                    ),
                  ),
                  const SizedBox(height: 14),
                  Row(
                    children: [
                      Expanded(
                        child: _buildFilledInput(
                          controller: _firstNameCtrl,
                          label: 'First Name',
                          icon: Icons.person_outline_rounded,
                        ),
                      ),
                      const SizedBox(width: 10),
                      Expanded(
                        child: _buildFilledInput(
                          controller: _lastNameCtrl,
                          label: 'Last Name',
                          icon: Icons.badge_outlined,
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 10),
                  _buildFilledInput(
                    controller: _phoneCtrl,
                    label: 'Phone Number (+254...)',
                    icon: Icons.phone_outlined,
                    keyboardType: TextInputType.phone,
                  ),
                  const SizedBox(height: 10),
                  Row(
                    children: [
                      Expanded(
                        child: _buildFilledInput(
                          controller: _cityCtrl,
                          label: 'City',
                          icon: Icons.location_city_rounded,
                        ),
                      ),
                      const SizedBox(width: 10),
                      Expanded(
                        child: _buildFilledInput(
                          controller: _areaCtrl,
                          label: 'Area / Estate',
                          icon: Icons.map_outlined,
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 10),
                  _buildFilledInput(
                    controller: _streetCtrl,
                    label: 'Street / Road / Landmark',
                    icon: Icons.signpost_outlined,
                  ),
                  const SizedBox(height: 10),
                  _buildFilledInput(
                    controller: _buildingCtrl,
                    label: 'Building / House / Apartment No.',
                    icon: Icons.home_work_outlined,
                  ),
                  const SizedBox(height: 16),
                  SizedBox(
                    height: 50,
                    child: ElevatedButton.icon(
                      style: ElevatedButton.styleFrom(
                        backgroundColor: KijaniColors.emerald,
                        foregroundColor: Colors.white,
                        shape: RoundedRectangleBorder(
                          borderRadius: BorderRadius.circular(16),
                        ),
                      ),
                      onPressed: _saving ? null : _saveProfile,
                      icon: const Icon(Icons.check_circle_outline_rounded, size: 18),
                      label: Text(
                        _saving ? 'Saving Changes...' : 'Save Profile & Address',
                        style: const TextStyle(
                          fontWeight: FontWeight.w900,
                          fontSize: 14,
                        ),
                      ),
                    ),
                  ),
                ],
              ),
            )
          else if (_tab == 'reviews')
            Container(
              padding: const EdgeInsets.all(18),
              decoration: BoxDecoration(
                color: Colors.white,
                borderRadius: BorderRadius.circular(22),
                border: Border.all(color: KijaniColors.slate200),
              ),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    'Delivered Groceries Awaiting Review (${_pendingReviews.length})',
                    style: const TextStyle(
                      fontSize: 16,
                      fontWeight: FontWeight.w900,
                      color: KijaniColors.slate900,
                    ),
                  ),
                  const SizedBox(height: 12),
                  if (_pendingReviews.isEmpty)
                    Container(
                      padding: const EdgeInsets.all(16),
                      decoration: BoxDecoration(
                        color: KijaniColors.emeraldLight,
                        borderRadius: BorderRadius.circular(14),
                      ),
                      child: const Row(
                        children: [
                          Icon(
                            Icons.verified_rounded,
                            color: KijaniColors.emerald,
                          ),
                          SizedBox(width: 10),
                          Expanded(
                            child: Text(
                              'All delivered groceries have been rated. Thank you for helping our farm community!',
                              style: TextStyle(
                                fontSize: 12.5,
                                fontWeight: FontWeight.w700,
                                color: KijaniColors.emeraldDark,
                              ),
                            ),
                          ),
                        ],
                      ),
                    )
                  else
                    ..._pendingReviews.map(
                      (item) => Container(
                        margin: const EdgeInsets.only(bottom: 10),
                        padding: const EdgeInsets.all(12),
                        decoration: BoxDecoration(
                          color: KijaniColors.slate50,
                          borderRadius: BorderRadius.circular(16),
                          border: Border.all(color: KijaniColors.slate200),
                        ),
                        child: Row(
                          children: [
                            KijaniSmartImage(
                              imageUrl: (item['image'] ?? '').toString(),
                              width: 54,
                              height: 54,
                              borderRadius: BorderRadius.circular(12),
                            ),
                            const SizedBox(width: 12),
                            Expanded(
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Text(
                                    (item['name'] ?? 'Grocery Item').toString(),
                                    style: const TextStyle(
                                      fontWeight: FontWeight.w900,
                                      fontSize: 13.5,
                                    ),
                                  ),
                                  const SizedBox(height: 2),
                                  Text(
                                    'Order #${item['order_id']} • ${item['seller_name'] ?? 'KijaniMart'}',
                                    style: const TextStyle(
                                      fontSize: 11.5,
                                      color: KijaniColors.slate500,
                                    ),
                                  ),
                                ],
                              ),
                            ),
                            ElevatedButton(
                              style: ElevatedButton.styleFrom(
                                backgroundColor: KijaniColors.amber,
                                foregroundColor: Colors.white,
                                shape: RoundedRectangleBorder(
                                  borderRadius: BorderRadius.circular(999),
                                ),
                              ),
                              onPressed: () => _showQuickReviewModal(item),
                              child: const Text(
                                'Rate ★',
                                style: TextStyle(fontWeight: FontWeight.w900),
                              ),
                            ),
                          ],
                        ),
                      ),
                    ),
                  if (_reviewedItems.isNotEmpty) ...[
                    const Divider(height: 28),
                    Text(
                      'Your Submitted Reviews (${_reviewedItems.length})',
                      style: const TextStyle(
                        fontSize: 15,
                        fontWeight: FontWeight.w900,
                      ),
                    ),
                    const SizedBox(height: 10),
                    ..._reviewedItems.map(
                      (r) => Container(
                        margin: const EdgeInsets.only(bottom: 8),
                        padding: const EdgeInsets.all(12),
                        decoration: BoxDecoration(
                          color: KijaniColors.slate50,
                          borderRadius: BorderRadius.circular(14),
                        ),
                        child: Row(
                          children: [
                            KijaniSmartImage(
                              imageUrl: (r['image'] ?? '').toString(),
                              width: 44,
                              height: 44,
                              borderRadius: BorderRadius.circular(10),
                            ),
                            const SizedBox(width: 10),
                            Expanded(
                              child: Text(
                                '${r['name']} (#${r['order_id']})\n★ ${r['review']?['product_rating'] ?? 5}/5 — "${r['review']?['comment'] ?? ''}"',
                                style: const TextStyle(
                                  fontSize: 12,
                                  color: KijaniColors.slate700,
                                  height: 1.35,
                                ),
                              ),
                            ),
                          ],
                        ),
                      ),
                    ),
                  ],
                ],
              ),
            )
          else
            Container(
              padding: const EdgeInsets.all(18),
              decoration: BoxDecoration(
                color: Colors.white,
                borderRadius: BorderRadius.circular(22),
                border: Border.all(color: KijaniColors.slate200),
              ),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  const Text(
                    'Change Account Password',
                    style: TextStyle(
                      fontSize: 16,
                      fontWeight: FontWeight.w900,
                      color: KijaniColors.slate900,
                    ),
                  ),
                  const SizedBox(height: 12),
                  _buildFilledInput(
                    controller: _currentPwCtrl,
                    label: 'Current Password',
                    icon: Icons.lock_outline_rounded,
                    obscure: true,
                  ),
                  const SizedBox(height: 10),
                  _buildFilledInput(
                    controller: _newPwCtrl,
                    label: 'New Password (min 8 chars)',
                    icon: Icons.vpn_key_outlined,
                    obscure: true,
                  ),
                  const SizedBox(height: 12),
                  SizedBox(
                    height: 48,
                    child: ElevatedButton(
                      style: ElevatedButton.styleFrom(
                        backgroundColor: KijaniColors.emerald,
                        foregroundColor: Colors.white,
                        shape: RoundedRectangleBorder(
                          borderRadius: BorderRadius.circular(14),
                        ),
                      ),
                      onPressed: _saving ? null : _changePassword,
                      child: const Text(
                        'Update Password & Rotate Tokens',
                        style: TextStyle(fontWeight: FontWeight.w900),
                      ),
                    ),
                  ),
                  const Divider(height: 32),
                  const Text(
                    '🔒 Self-Suspend Account (365-Day GDPR Trash)',
                    style: TextStyle(
                      fontSize: 15,
                      fontWeight: FontWeight.w900,
                      color: KijaniColors.danger,
                    ),
                  ),
                  const SizedBox(height: 6),
                  const Text(
                    'Suspending your account moves your personal profile to GDPR Trash for 365 days in compliance with statutory retention obligations before permanent erasure.',
                    style: TextStyle(
                      fontSize: 12,
                      color: KijaniColors.slate700,
                      height: 1.4,
                    ),
                  ),
                  const SizedBox(height: 12),
                  _buildFilledInput(
                    controller: _suspendPwCtrl,
                    label: 'Confirm Current Password *',
                    icon: Icons.security_rounded,
                    obscure: true,
                  ),
                  const SizedBox(height: 10),
                  _buildFilledInput(
                    controller: _suspendReasonCtrl,
                    label: 'Reason for suspension (optional)',
                    icon: Icons.notes_rounded,
                  ),
                  const SizedBox(height: 12),
                  OutlinedButton(
                    style: OutlinedButton.styleFrom(
                      foregroundColor: KijaniColors.danger,
                      side: const BorderSide(color: KijaniColors.danger),
                      padding: const EdgeInsets.symmetric(vertical: 13),
                      shape: RoundedRectangleBorder(
                        borderRadius: BorderRadius.circular(14),
                      ),
                    ),
                    onPressed: _saving ? null : _selfSuspendAccount,
                    child: const Text(
                      'Suspend My Account into GDPR Trash',
                      style: TextStyle(fontWeight: FontWeight.w800),
                    ),
                  ),
                ],
              ),
            ),

          // 4. RECENT ORDERS CARD
          if (_recentOrders.isNotEmpty) ...[
            const SizedBox(height: 16),
            Container(
              padding: const EdgeInsets.all(18),
              decoration: BoxDecoration(
                color: Colors.white,
                borderRadius: BorderRadius.circular(22),
                border: Border.all(color: KijaniColors.slate200),
              ),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      Expanded(
                        child: Text(
                          'Recent Orders (${_recentOrders.length})',
                          style: const TextStyle(
                            fontSize: 16,
                            fontWeight: FontWeight.w900,
                          ),
                        ),
                      ),
                      TextButton(
                        onPressed: widget.onOpenOrders,
                        child: const Text(
                          'View All →',
                          style: TextStyle(fontWeight: FontWeight.w800),
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 6),
                  ..._recentOrders.map(
                    (o) => Container(
                      margin: const EdgeInsets.only(bottom: 10),
                      padding: const EdgeInsets.all(12),
                      decoration: BoxDecoration(
                        color: KijaniColors.slate50,
                        borderRadius: BorderRadius.circular(16),
                        border: Border.all(color: KijaniColors.slate200),
                      ),
                      child: Row(
                        children: [
                          Container(
                            width: 42,
                            height: 42,
                            decoration: BoxDecoration(
                              color: KijaniColors.emeraldLight,
                              borderRadius: BorderRadius.circular(12),
                            ),
                            child: const Icon(
                              Icons.receipt_long_rounded,
                              color: KijaniColors.emerald,
                              size: 20,
                            ),
                          ),
                          const SizedBox(width: 12),
                          Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text(
                                  '#${o['order_id']} • ${PricingUtils.formatKES(o['total'] as num?)} KES',
                                  style: const TextStyle(
                                    fontSize: 13.5,
                                    fontWeight: FontWeight.w900,
                                    color: KijaniColors.slate900,
                                  ),
                                ),
                                const SizedBox(height: 2),
                                Text(
                                  '${o['items_count'] ?? 1} item(s) • ${o['delivery_method'] == 'PICKUP_STATION' ? '🏪 Pickup Hub' : '🚚 Doorstep'}',
                                  style: const TextStyle(
                                    fontSize: 11.5,
                                    color: KijaniColors.slate500,
                                    fontWeight: FontWeight.w600,
                                  ),
                                ),
                              ],
                            ),
                          ),
                          TextButton(
                            onPressed: () => widget.onOpenOrderReceipt(
                              (o['order_id'] ?? '').toString(),
                            ),
                            child: const Text(
                              'Receipt →',
                              style: TextStyle(
                                fontWeight: FontWeight.w900,
                                color: KijaniColors.emerald,
                              ),
                            ),
                          ),
                        ],
                      ),
                    ),
                  ),
                ],
              ),
            ),
          ],
        ],
      ),
    );
  }

  Widget _buildHeroActionPill({
    required IconData icon,
    required String label,
    required Color bg,
    required Color fg,
    required VoidCallback onTap,
  }) {
    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(999),
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 13, vertical: 8),
        decoration: BoxDecoration(
          color: bg,
          borderRadius: BorderRadius.circular(999),
        ),
        child: Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            Icon(icon, size: 15, color: fg),
            const SizedBox(width: 6),
            Text(
              label,
              style: TextStyle(
                fontSize: 12,
                fontWeight: FontWeight.w800,
                color: fg,
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildBentoStat({
    required IconData icon,
    required Color iconColor,
    required Color iconBg,
    required String label,
    required String value,
  }) {
    return Container(
      padding: const EdgeInsets.all(11),
      decoration: BoxDecoration(
        color: KijaniColors.slate50,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: KijaniColors.slate200),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Container(
                width: 26,
                height: 26,
                decoration: BoxDecoration(
                  color: iconBg,
                  borderRadius: BorderRadius.circular(8),
                ),
                child: Icon(icon, size: 15, color: iconColor),
              ),
              const SizedBox(width: 6),
              Expanded(
                child: Text(
                  label,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: const TextStyle(
                    fontSize: 9.5,
                    fontWeight: FontWeight.w800,
                    color: KijaniColors.slate500,
                  ),
                ),
              ),
            ],
          ),
          const SizedBox(height: 6),
          Text(
            value,
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
            style: const TextStyle(
              fontSize: 15.5,
              fontWeight: FontWeight.w900,
              color: KijaniColors.slate900,
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildFilledInput({
    required TextEditingController controller,
    required String label,
    required IconData icon,
    bool obscure = false,
    TextInputType? keyboardType,
  }) {
    final border = OutlineInputBorder(
      borderRadius: BorderRadius.circular(15),
      borderSide: const BorderSide(color: KijaniColors.slate200),
    );
    return TextField(
      controller: controller,
      obscureText: obscure,
      keyboardType: keyboardType,
      style: const TextStyle(
        fontSize: 13.5,
        fontWeight: FontWeight.w600,
        color: KijaniColors.slate900,
      ),
      decoration: InputDecoration(
        labelText: label,
        labelStyle: const TextStyle(
          fontSize: 12.5,
          color: KijaniColors.slate500,
        ),
        prefixIcon: Icon(icon, size: 19, color: KijaniColors.emerald),
        filled: true,
        fillColor: KijaniColors.slate50,
        contentPadding:
            const EdgeInsets.symmetric(horizontal: 14, vertical: 14),
        border: border,
        enabledBorder: border,
        focusedBorder: border.copyWith(
          borderSide:
              const BorderSide(color: KijaniColors.emerald, width: 1.6),
        ),
      ),
    );
  }

  Future<void> _showQuickReviewModal(Map<String, dynamic> item) async {
    int pStars = 5;
    int sStars = 5;
    final ctrl = TextEditingController();
    await showDialog(
      context: context,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setModalState) => AlertDialog(
          title: Text('Rate ${item['name']}'),
          content: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              Row(
                mainAxisAlignment: MainAxisAlignment.center,
                children: List.generate(
                  5,
                  (i) => IconButton(
                    onPressed: () => setModalState(() => pStars = i + 1),
                    icon: Icon(
                      i < pStars
                          ? Icons.star_rounded
                          : Icons.star_border_rounded,
                      color: KijaniColors.amber,
                    ),
                  ),
                ),
              ),
              TextField(
                controller: ctrl,
                maxLines: 2,
                decoration: const InputDecoration(
                  hintText: 'Write your verified review...',
                  border: OutlineInputBorder(),
                ),
              ),
            ],
          ),
          actions: [
            TextButton(
              onPressed: () => Navigator.pop(ctx),
              child: const Text('Cancel'),
            ),
            ElevatedButton(
              style: ElevatedButton.styleFrom(
                backgroundColor: KijaniColors.emerald,
                foregroundColor: Colors.white,
              ),
              onPressed: () async {
                await ApiClient.instance.dio.post(
                  ApiEndpoints.productReviews(
                    (item['product_id'] ?? '').toString(),
                  ),
                  data: {
                    'product_rating': pStars,
                    'seller_rating': sStars,
                    'comment': ctrl.text.trim().isEmpty
                        ? 'Fresh quality and fast delivery!'
                        : ctrl.text.trim(),
                    'order_id': item['order_id'],
                  },
                );
                if (ctx.mounted) Navigator.pop(ctx);
                _fetchProfileAndReviews();
              },
              child: const Text('Submit Review'),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildTabPill(String key, String label) {
    final active = _tab == key;
    return Expanded(
      child: GestureDetector(
        onTap: () => setState(() => _tab = key),
        child: AnimatedContainer(
          duration: const Duration(milliseconds: 200),
          padding: const EdgeInsets.symmetric(vertical: 10),
          alignment: Alignment.center,
          decoration: BoxDecoration(
            color: active ? KijaniColors.emerald : Colors.transparent,
            borderRadius: BorderRadius.circular(12),
          ),
          child: Text(
            label,
            textAlign: TextAlign.center,
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
            style: TextStyle(
              fontSize: 11.5,
              fontWeight: FontWeight.w800,
              color: active ? Colors.white : KijaniColors.slate700,
            ),
          ),
        ),
      ),
    );
  }
}

/// 2. Platform & Personal Notifications Center with Instant 0ms Admin All/Mine Toggle
/// Redesigned with Pinterest Activity Feed Header, Segmented Scope Toggle, and Icon-Badged Feed Cards.
class NotificationsScreen extends StatefulWidget {
  final ValueChanged<String> onOpenOrder;
  final VoidCallback onOpenAdminConsole;
  final VoidCallback? onOpenLogin;

  const NotificationsScreen({
    super.key,
    required this.onOpenOrder,
    required this.onOpenAdminConsole,
    this.onOpenLogin,
  });

  @override
  State<NotificationsScreen> createState() => _NotificationsScreenState();
}

class _NotificationsScreenState extends State<NotificationsScreen> {
  List<Map<String, dynamic>> _allNotifications = [];
  String _scope = 'all'; // 'all' | 'mine'
  final String _statusFilter = 'ALL'; // 'ALL' | 'UNREAD' | 'READ'
  String _search = '';
  bool _loading = true;
  bool _sendingTestPush = false;
  String _pushBannerMsg = '';

  @override
  void initState() {
    super.initState();
    PushNotificationService.instance.refreshPermissionStatus();
    _fetchNotifications();
  }

  Future<void> _fetchNotifications() async {
    final session = AuthSessionManager.instance.customerSession;
    if (session == null) {
      if (mounted) {
        setState(() {
          _allNotifications = [];
          _loading = false;
        });
      }
      return;
    }
    setState(() => _loading = true);
    final isAdmin = session.isAdmin;
    try {
      final res = await ApiClient.instance.dio.get(
        ApiEndpoints.notifications(scope: isAdmin ? 'all' : 'mine', limit: 60),
      );
      if (res.data is Map && res.data['notifications'] is List) {
        setState(() {
          _allNotifications = (res.data['notifications'] as List)
              .map((e) => Map<String, dynamic>.from(e as Map))
              .toList();
        });
      }
    } catch (_) {
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<void> _markAllRead() async {
    final session = AuthSessionManager.instance.customerSession;
    if (session == null) return;
    final isAdmin = session.isAdmin;
    try {
      await ApiClient.instance.dio.patch(
        ApiEndpoints.markAllNotificationsRead(
          scope: isAdmin ? _scope : 'mine',
        ),
      );
      await PushNotificationService.instance.cancelAllTrayNotifications();
      await PushNotificationService.instance.syncNow(showLocalForNew: false);
      await _fetchNotifications();
    } catch (_) {}
  }

  Future<void> _handleSendTestPush() async {
    setState(() {
      _sendingTestPush = true;
      _pushBannerMsg = '';
    });
    final msg = await PushNotificationService.instance.sendTestPushNotification();
    if (!mounted) return;
    setState(() {
      _sendingTestPush = false;
      _pushBannerMsg = msg;
    });
    if (AuthSessionManager.instance.customerSession != null) {
      await _fetchNotifications();
    }
  }

  Widget _buildPushToggleRow({
    required String title,
    required String subtitle,
    required bool value,
    required ValueChanged<bool> onChanged,
    bool enabled = true,
  }) {
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 6),
      child: Row(
        children: [
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  title,
                  style: TextStyle(
                    fontSize: 13,
                    fontWeight: FontWeight.w800,
                    color: enabled ? KijaniColors.slate900 : KijaniColors.slate500,
                  ),
                ),
                const SizedBox(height: 1),
                Text(
                  subtitle,
                  style: const TextStyle(
                    fontSize: 11,
                    color: KijaniColors.slate500,
                    height: 1.25,
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(width: 8),
          Switch(
            value: value,
            activeThumbColor: Colors.white,
            activeTrackColor: KijaniColors.emerald,
            onChanged: enabled ? onChanged : null,
          ),
        ],
      ),
    );
  }

  Widget _buildPushNotificationControlsCard() {
    return ListenableBuilder(
      listenable: PushNotificationService.instance,
      builder: (context, _) {
        final push = PushNotificationService.instance;
        final isReady = push.hasPermission && push.pushEnabled;

        return Container(
          padding: const EdgeInsets.all(16),
          decoration: BoxDecoration(
            color: Colors.white,
            borderRadius: BorderRadius.circular(22),
            border: Border.all(
              color: isReady ? KijaniColors.emeraldBorder : const Color(0xFFFDE68A),
              width: 1.4,
            ),
            boxShadow: [
              BoxShadow(
                color: KijaniColors.slate900.withValues(alpha: 0.04),
                blurRadius: 14,
                offset: const Offset(0, 5),
              ),
            ],
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                children: [
                  Container(
                    width: 40,
                    height: 40,
                    decoration: BoxDecoration(
                      color: isReady
                          ? KijaniColors.emeraldLight
                          : const Color(0xFFFEF3C7),
                      borderRadius: BorderRadius.circular(13),
                    ),
                    child: Icon(
                      isReady
                          ? Icons.notifications_active_rounded
                          : Icons.notifications_off_rounded,
                      color: isReady
                          ? KijaniColors.emerald
                          : const Color(0xFFD97706),
                      size: 21,
                    ),
                  ),
                  const SizedBox(width: 10),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        const Text(
                          'Android Push Notifications',
                          style: TextStyle(
                            fontSize: 14.5,
                            fontWeight: FontWeight.w900,
                            color: KijaniColors.slate900,
                          ),
                        ),
                        const SizedBox(height: 2),
                        Text(
                          isReady
                              ? (push.sseConnected
                                  ? 'Live SSE + 24/7 Background Sync Active'
                                  : 'Real-Time + Background Sync Active')
                              : (!push.hasPermission
                                  ? 'Tap Enable to allow Android system alerts'
                                  : 'Push notifications are currently paused'),
                          style: const TextStyle(
                            fontSize: 11.5,
                            fontWeight: FontWeight.w600,
                            color: KijaniColors.slate500,
                          ),
                        ),
                      ],
                    ),
                  ),
                  Container(
                    padding: const EdgeInsets.symmetric(
                      horizontal: 9,
                      vertical: 4,
                    ),
                    decoration: BoxDecoration(
                      color: isReady
                          ? KijaniColors.emeraldLight
                          : const Color(0xFFFEF3C7),
                      borderRadius: BorderRadius.circular(999),
                    ),
                    child: Text(
                      isReady ? '● LIVE' : 'OFF',
                      style: TextStyle(
                        fontSize: 10,
                        fontWeight: FontWeight.w900,
                        color: isReady
                            ? KijaniColors.emeraldDark
                            : const Color(0xFF92400E),
                      ),
                    ),
                  ),
                ],
              ),
              if (!push.hasPermission) ...[
                const SizedBox(height: 12),
                Wrap(
                  spacing: 8,
                  runSpacing: 8,
                  children: [
                    ElevatedButton.icon(
                      style: ElevatedButton.styleFrom(
                        backgroundColor: KijaniColors.emerald,
                        foregroundColor: Colors.white,
                        elevation: 0,
                        padding: const EdgeInsets.symmetric(
                          horizontal: 14,
                          vertical: 9,
                        ),
                        shape: RoundedRectangleBorder(
                          borderRadius: BorderRadius.circular(999),
                        ),
                      ),
                      onPressed: () async {
                        final granted = await push.requestPermission();
                        if (!granted && mounted) {
                          setState(() {
                            _pushBannerMsg =
                                'Notifications permission is blocked in Android Settings. Tap "Open Settings" to turn it on.';
                          });
                        }
                      },
                      icon: const Icon(Icons.notifications_on_rounded, size: 16),
                      label: const Text(
                        'Enable Push Notifications',
                        style: TextStyle(
                          fontSize: 12,
                          fontWeight: FontWeight.w800,
                        ),
                      ),
                    ),
                    OutlinedButton.icon(
                      style: OutlinedButton.styleFrom(
                        foregroundColor: KijaniColors.slate700,
                        side: const BorderSide(color: KijaniColors.slate200),
                        padding: const EdgeInsets.symmetric(
                          horizontal: 12,
                          vertical: 9,
                        ),
                        shape: RoundedRectangleBorder(
                          borderRadius: BorderRadius.circular(999),
                        ),
                      ),
                      onPressed: push.openSystemNotificationSettings,
                      icon: const Icon(Icons.settings_outlined, size: 15),
                      label: const Text(
                        'Open Settings',
                        style: TextStyle(
                          fontSize: 12,
                          fontWeight: FontWeight.w800,
                        ),
                      ),
                    ),
                  ],
                ),
              ],
              const SizedBox(height: 10),
              const Divider(height: 1, color: KijaniColors.slate200),
              const SizedBox(height: 4),
              _buildPushToggleRow(
                title: 'Enable Push Alerts on This Phone',
                subtitle:
                    'Heads-up Android notifications even when the app is closed',
                value: push.pushEnabled,
                onChanged: (v) => push.setPushEnabled(v),
              ),
              _buildPushToggleRow(
                title: 'Order, Rider & Delivery Alerts',
                subtitle:
                    'Instant checkout confirmation, dispatch milestones & reviews',
                value: push.ordersEnabled,
                enabled: push.pushEnabled,
                onChanged: (v) => push.setOrdersEnabled(v),
              ),
              _buildPushToggleRow(
                title: 'Flash Sales & Price Drop Alerts',
                subtitle:
                    'Get notified immediately when new limited-time deals go live',
                value: push.dealsEnabled,
                enabled: push.pushEnabled,
                onChanged: (v) => push.setDealsEnabled(v),
              ),
              const SizedBox(height: 10),
              Wrap(
                spacing: 8,
                runSpacing: 8,
                children: [
                  ElevatedButton.icon(
                    style: ElevatedButton.styleFrom(
                      backgroundColor: KijaniColors.slate900,
                      foregroundColor: Colors.white,
                      elevation: 0,
                      padding: const EdgeInsets.symmetric(
                        horizontal: 13,
                        vertical: 9,
                      ),
                      shape: RoundedRectangleBorder(
                        borderRadius: BorderRadius.circular(999),
                      ),
                    ),
                    onPressed: _sendingTestPush ? null : _handleSendTestPush,
                    icon: _sendingTestPush
                        ? const SizedBox(
                            width: 14,
                            height: 14,
                            child: CircularProgressIndicator(
                              strokeWidth: 2,
                              color: Colors.white,
                            ),
                          )
                        : const Icon(Icons.send_rounded, size: 15),
                    label: Text(
                      _sendingTestPush ? 'Sending...' : 'Send Test Push',
                      style: const TextStyle(
                        fontSize: 12,
                        fontWeight: FontWeight.w800,
                      ),
                    ),
                  ),
                  OutlinedButton.icon(
                    style: OutlinedButton.styleFrom(
                      foregroundColor: KijaniColors.emeraldDark,
                      side: const BorderSide(color: KijaniColors.emeraldBorder),
                      backgroundColor: KijaniColors.emeraldLight,
                      padding: const EdgeInsets.symmetric(
                        horizontal: 12,
                        vertical: 9,
                      ),
                      shape: RoundedRectangleBorder(
                        borderRadius: BorderRadius.circular(999),
                      ),
                    ),
                    onPressed: () async {
                      await push.syncNow(showLocalForNew: true);
                      await push.triggerNativeBackgroundSync();
                      await _fetchNotifications();
                      if (mounted) {
                        setState(() {
                          _pushBannerMsg =
                              '✓ Notification sync & Android background worker refreshed.';
                        });
                      }
                    },
                    icon: const Icon(Icons.sync_rounded, size: 15),
                    label: const Text(
                      'Sync Now',
                      style: TextStyle(
                        fontSize: 12,
                        fontWeight: FontWeight.w800,
                      ),
                    ),
                  ),
                ],
              ),
              if (_pushBannerMsg.isNotEmpty) ...[
                const SizedBox(height: 10),
                Container(
                  width: double.infinity,
                  padding: const EdgeInsets.symmetric(
                    horizontal: 12,
                    vertical: 9,
                  ),
                  decoration: BoxDecoration(
                    color: KijaniColors.emeraldLight,
                    borderRadius: BorderRadius.circular(12),
                    border: Border.all(color: KijaniColors.emeraldBorder),
                  ),
                  child: Text(
                    _pushBannerMsg,
                    style: const TextStyle(
                      fontSize: 12,
                      fontWeight: FontWeight.w700,
                      color: KijaniColors.emeraldDark,
                    ),
                  ),
                ),
              ],
            ],
          ),
        );
      },
    );
  }

  @override
  Widget build(BuildContext context) {
    final isAdmin =
        AuthSessionManager.instance.customerSession?.isAdmin ?? false;
    final scoped = (isAdmin && _scope == 'mine')
        ? _allNotifications.where((n) => n['is_mine'] == true).toList()
        : _allNotifications;

    final filtered = scoped.where((n) {
      if (_statusFilter == 'UNREAD' && n['read'] == true) return false;
      if (_statusFilter == 'READ' && n['read'] != true) return false;
      if (_search.isNotEmpty) {
        final hay =
            '${n['title'] ?? ''} ${n['message'] ?? ''} ${n['order_id'] ?? ''} ${n['recipient_name'] ?? ''}'
                .toLowerCase();
        if (!hay.contains(_search.toLowerCase())) return false;
      }
      return true;
    }).toList();

    final unreadCount = scoped.where((n) => n['read'] != true).length;
    final mineCount =
        _allNotifications.where((n) => n['is_mine'] == true).length;

    return RefreshIndicator(
      color: KijaniColors.emerald,
      onRefresh: _fetchNotifications,
      child: ListView(
        padding: const EdgeInsets.fromLTRB(16, 16, 16, 44),
        children: [
          // 1. PINTEREST ACTIVITY FEED HERO CARD
          Container(
            padding: const EdgeInsets.all(18),
            decoration: BoxDecoration(
              borderRadius: BorderRadius.circular(24),
              gradient: const LinearGradient(
                begin: Alignment.topLeft,
                end: Alignment.bottomRight,
                colors: [
                  Color(0xFF064E3B),
                  Color(0xFF047857),
                  Color(0xFF059669),
                ],
              ),
              boxShadow: [
                BoxShadow(
                  color: const Color(0xFF064E3B).withValues(alpha: 0.22),
                  blurRadius: 18,
                  offset: const Offset(0, 8),
                ),
              ],
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    Container(
                      width: 44,
                      height: 44,
                      decoration: BoxDecoration(
                        color: Colors.white.withValues(alpha: 0.16),
                        borderRadius: BorderRadius.circular(14),
                      ),
                      child: const Icon(
                        Icons.notifications_active_rounded,
                        color: Colors.white,
                        size: 23,
                      ),
                    ),
                    const SizedBox(width: 12),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          const Text(
                            'LIVE ACTIVITY & ORDER ALERTS',
                            style: TextStyle(
                              fontSize: 10,
                              fontWeight: FontWeight.w800,
                              color: Color(0xFFA7F3D0),
                              letterSpacing: 0.5,
                            ),
                          ),
                          const SizedBox(height: 2),
                          Text(
                            isAdmin
                                ? 'Platform Notifications'
                                : 'My Notifications',
                            style: const TextStyle(
                              fontSize: 20,
                              fontWeight: FontWeight.w900,
                              color: Colors.white,
                            ),
                          ),
                        ],
                      ),
                    ),
                    if (unreadCount > 0)
                      Container(
                        padding: const EdgeInsets.symmetric(
                          horizontal: 10,
                          vertical: 4,
                        ),
                        decoration: BoxDecoration(
                          color: const Color(0xFFFBBF24),
                          borderRadius: BorderRadius.circular(999),
                        ),
                        child: Text(
                          '$unreadCount unread',
                          style: const TextStyle(
                            fontSize: 11,
                            fontWeight: FontWeight.w900,
                            color: Color(0xFF78350F),
                          ),
                        ),
                      ),
                  ],
                ),
                const SizedBox(height: 14),
                Wrap(
                  spacing: 8,
                  runSpacing: 8,
                  children: [
                    InkWell(
                      onTap: unreadCount > 0 ? _markAllRead : null,
                      borderRadius: BorderRadius.circular(999),
                      child: Container(
                        padding: const EdgeInsets.symmetric(
                          horizontal: 13,
                          vertical: 8,
                        ),
                        decoration: BoxDecoration(
                          color: Colors.white,
                          borderRadius: BorderRadius.circular(999),
                        ),
                        child: Row(
                          mainAxisSize: MainAxisSize.min,
                          children: [
                            const Icon(
                              Icons.done_all_rounded,
                              size: 15,
                              color: KijaniColors.emeraldDark,
                            ),
                            const SizedBox(width: 6),
                            Text(
                              'Mark All Read ($unreadCount)',
                              style: const TextStyle(
                                fontSize: 12,
                                fontWeight: FontWeight.w900,
                                color: KijaniColors.emeraldDark,
                              ),
                            ),
                          ],
                        ),
                      ),
                    ),
                    InkWell(
                      onTap: _fetchNotifications,
                      borderRadius: BorderRadius.circular(999),
                      child: Container(
                        padding: const EdgeInsets.symmetric(
                          horizontal: 12,
                          vertical: 8,
                        ),
                        decoration: BoxDecoration(
                          color: Colors.white.withValues(alpha: 0.16),
                          borderRadius: BorderRadius.circular(999),
                        ),
                        child: const Row(
                          mainAxisSize: MainAxisSize.min,
                          children: [
                            Icon(
                              Icons.refresh_rounded,
                              size: 15,
                              color: Colors.white,
                            ),
                            SizedBox(width: 5),
                            Text(
                              'Refresh',
                              style: TextStyle(
                                fontSize: 12,
                                fontWeight: FontWeight.w800,
                                color: Colors.white,
                              ),
                            ),
                          ],
                        ),
                      ),
                    ),
                    if (isAdmin)
                      InkWell(
                        onTap: widget.onOpenAdminConsole,
                        borderRadius: BorderRadius.circular(999),
                        child: Container(
                          padding: const EdgeInsets.symmetric(
                            horizontal: 12,
                            vertical: 8,
                          ),
                          decoration: BoxDecoration(
                            color: const Color(0xFFFBBF24),
                            borderRadius: BorderRadius.circular(999),
                          ),
                          child: const Row(
                            mainAxisSize: MainAxisSize.min,
                            children: [
                              Icon(
                                Icons.admin_panel_settings_rounded,
                                size: 15,
                                color: Color(0xFF78350F),
                              ),
                              SizedBox(width: 5),
                              Text(
                                'Admin Console',
                                style: TextStyle(
                                  fontSize: 12,
                                  fontWeight: FontWeight.w900,
                                  color: Color(0xFF78350F),
                                ),
                              ),
                            ],
                          ),
                        ),
                      ),
                  ],
                ),
              ],
            ),
          ),

          const SizedBox(height: 14),
          _buildPushNotificationControlsCard(),

          if (AuthSessionManager.instance.customerSession == null) ...[
            const SizedBox(height: 14),
            Container(
              padding: const EdgeInsets.all(20),
              decoration: BoxDecoration(
                color: Colors.white,
                borderRadius: BorderRadius.circular(20),
                border: Border.all(color: KijaniColors.slate200),
              ),
              child: Column(
                children: [
                  const Icon(
                    Icons.lock_open_rounded,
                    size: 32,
                    color: KijaniColors.emerald,
                  ),
                  const SizedBox(height: 8),
                  const Text(
                    'Sign In for Personal Order & Rider Alerts',
                    textAlign: TextAlign.center,
                    style: TextStyle(
                      fontSize: 15,
                      fontWeight: FontWeight.w900,
                      color: KijaniColors.slate900,
                    ),
                  ),
                  const SizedBox(height: 5),
                  const Text(
                    'Flash deal push notifications already work as a guest. Sign in to receive live checkout confirmations, rider dispatch updates, and delivery review alerts.',
                    textAlign: TextAlign.center,
                    style: TextStyle(
                      fontSize: 12,
                      color: KijaniColors.slate500,
                      height: 1.4,
                    ),
                  ),
                  if (widget.onOpenLogin != null) ...[
                    const SizedBox(height: 12),
                    ElevatedButton.icon(
                      style: ElevatedButton.styleFrom(
                        backgroundColor: KijaniColors.emerald,
                        foregroundColor: Colors.white,
                        shape: RoundedRectangleBorder(
                          borderRadius: BorderRadius.circular(999),
                        ),
                      ),
                      onPressed: widget.onOpenLogin,
                      icon: const Icon(Icons.login_rounded, size: 16),
                      label: const Text(
                        'Sign In Now',
                        style: TextStyle(fontWeight: FontWeight.w800),
                      ),
                    ),
                  ],
                ],
              ),
            ),
          ] else ...[
            if (isAdmin) ...[
              const SizedBox(height: 12),
              Container(
                padding: const EdgeInsets.all(4),
                decoration: BoxDecoration(
                  color: Colors.white,
                  borderRadius: BorderRadius.circular(16),
                  border: Border.all(color: KijaniColors.slate200),
                ),
                child: Row(
                  children: [
                    Expanded(
                      child: GestureDetector(
                        onTap: () => setState(() => _scope = 'all'),
                        child: Container(
                          padding: const EdgeInsets.symmetric(vertical: 10),
                          alignment: Alignment.center,
                          decoration: BoxDecoration(
                            color: _scope == 'all'
                                ? KijaniColors.emerald
                                : Colors.transparent,
                            borderRadius: BorderRadius.circular(12),
                          ),
                          child: Text(
                            'All Platform (${_allNotifications.length})',
                            style: TextStyle(
                              fontSize: 12,
                              fontWeight: FontWeight.w800,
                              color: _scope == 'all'
                                  ? Colors.white
                                  : KijaniColors.slate700,
                            ),
                          ),
                        ),
                      ),
                    ),
                    Expanded(
                      child: GestureDetector(
                        onTap: () => setState(() => _scope = 'mine'),
                        child: Container(
                          padding: const EdgeInsets.symmetric(vertical: 10),
                          alignment: Alignment.center,
                          decoration: BoxDecoration(
                            color: _scope == 'mine'
                                ? KijaniColors.emerald
                                : Colors.transparent,
                            borderRadius: BorderRadius.circular(12),
                          ),
                          child: Text(
                            'Mine Only ($mineCount)',
                            style: TextStyle(
                              fontSize: 12,
                              fontWeight: FontWeight.w800,
                              color: _scope == 'mine'
                                  ? Colors.white
                                  : KijaniColors.slate700,
                            ),
                          ),
                        ),
                      ),
                    ),
                  ],
                ),
              ),
            ],

            const SizedBox(height: 12),
            TextField(
              onChanged: (v) => setState(() => _search = v),
              decoration: InputDecoration(
                hintText: 'Search by Order ID, message, or user...',
                hintStyle: const TextStyle(
                  fontSize: 13,
                  color: KijaniColors.slate500,
                ),
                prefixIcon: const Icon(
                  Icons.search_rounded,
                  color: KijaniColors.emerald,
                ),
                filled: true,
                fillColor: Colors.white,
                contentPadding: const EdgeInsets.symmetric(vertical: 14),
                border: OutlineInputBorder(
                  borderRadius: BorderRadius.circular(16),
                  borderSide: const BorderSide(color: KijaniColors.slate200),
                ),
                enabledBorder: OutlineInputBorder(
                  borderRadius: BorderRadius.circular(16),
                  borderSide: const BorderSide(color: KijaniColors.slate200),
                ),
              ),
            ),
            const SizedBox(height: 14),

            if (_loading)
              const Padding(
                padding: EdgeInsets.all(32),
                child: Center(
                  child: CircularProgressIndicator(color: KijaniColors.emerald),
                ),
              )
            else if (filtered.isEmpty)
              Container(
                padding: const EdgeInsets.all(28),
                decoration: BoxDecoration(
                  color: Colors.white,
                  borderRadius: BorderRadius.circular(20),
                  border: Border.all(color: KijaniColors.slate200),
                ),
                child: const Center(
                  child: Text(
                    'No notifications matching your current filter.',
                    style: TextStyle(
                      color: KijaniColors.slate500,
                      fontWeight: FontWeight.w700,
                    ),
                  ),
                ),
              )
            else
              ...filtered.map((notif) {
                final isRead = notif['read'] == true;
                final orderId = notif['order_id']?.toString();
                final type = (notif['type'] ?? '').toString().toUpperCase();
                final isStock = type.contains('STOCK');
                final isShip = type.contains('SHIP') || type.contains('DELIVER');

                final iconData = isStock
                    ? Icons.inventory_2_rounded
                    : isShip
                        ? Icons.local_shipping_rounded
                        : Icons.shopping_bag_rounded;
                final iconBg = isStock
                    ? const Color(0xFFFEF3C7)
                    : isShip
                        ? const Color(0xFFDBEAFE)
                        : KijaniColors.emeraldLight;
                final iconColor = isStock
                    ? const Color(0xFFD97706)
                    : isShip
                        ? const Color(0xFF2563EB)
                        : KijaniColors.emerald;

                return Container(
                  margin: const EdgeInsets.only(bottom: 10),
                  padding: const EdgeInsets.all(14),
                  decoration: BoxDecoration(
                    color: Colors.white,
                    borderRadius: BorderRadius.circular(20),
                    border: Border.all(
                      color: isRead
                          ? KijaniColors.slate200
                          : KijaniColors.emeraldBorder,
                      width: isRead ? 1 : 1.5,
                    ),
                    boxShadow: [
                      BoxShadow(
                        color: KijaniColors.slate900.withValues(alpha: 0.04),
                        blurRadius: 12,
                        offset: const Offset(0, 4),
                      ),
                    ],
                  ),
                  child: Row(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Container(
                        width: 44,
                        height: 44,
                        decoration: BoxDecoration(
                          color: iconBg,
                          borderRadius: BorderRadius.circular(14),
                        ),
                        child: Icon(iconData, color: iconColor, size: 22),
                      ),
                      const SizedBox(width: 12),
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Row(
                              mainAxisAlignment: MainAxisAlignment.spaceBetween,
                              children: [
                                Expanded(
                                  child: Text(
                                    (notif['title'] ?? 'Notification').toString(),
                                    style: const TextStyle(
                                      fontSize: 13.5,
                                      fontWeight: FontWeight.w900,
                                      color: KijaniColors.slate900,
                                    ),
                                  ),
                                ),
                                if (!isRead)
                                  Container(
                                    width: 9,
                                    height: 9,
                                    decoration: const BoxDecoration(
                                      color: KijaniColors.emerald,
                                      shape: BoxShape.circle,
                                    ),
                                  ),
                              ],
                            ),
                            const SizedBox(height: 4),
                            Text(
                              (notif['message'] ?? '').toString(),
                              style: const TextStyle(
                                fontSize: 12.5,
                                color: KijaniColors.slate700,
                                height: 1.38,
                              ),
                            ),
                            const SizedBox(height: 10),
                            Wrap(
                              spacing: 8,
                              runSpacing: 6,
                              children: [
                                if (orderId != null && orderId.isNotEmpty)
                                  InkWell(
                                    onTap: () => widget.onOpenOrder(orderId),
                                    borderRadius: BorderRadius.circular(999),
                                    child: Container(
                                      padding: const EdgeInsets.symmetric(
                                        horizontal: 12,
                                        vertical: 6,
                                      ),
                                      decoration: BoxDecoration(
                                        color: KijaniColors.emeraldLight,
                                        borderRadius: BorderRadius.circular(999),
                                        border: Border.all(
                                          color: KijaniColors.emeraldBorder,
                                        ),
                                      ),
                                      child: Text(
                                        'Open Order #$orderId →',
                                        style: const TextStyle(
                                          fontSize: 11.5,
                                          fontWeight: FontWeight.w900,
                                          color: KijaniColors.emeraldDark,
                                        ),
                                      ),
                                    ),
                                  ),
                                if (!isRead && notif['_id'] != null)
                                  InkWell(
                                    onTap: () async {
                                      await ApiClient.instance.dio.patch(
                                        ApiEndpoints.markNotificationRead(
                                          notif['_id'].toString(),
                                        ),
                                      );
                                      await PushNotificationService.instance
                                          .syncNow(showLocalForNew: false);
                                      _fetchNotifications();
                                    },
                                    borderRadius: BorderRadius.circular(999),
                                    child: Container(
                                      padding: const EdgeInsets.symmetric(
                                        horizontal: 11,
                                        vertical: 6,
                                      ),
                                      decoration: BoxDecoration(
                                        color: KijaniColors.slate50,
                                        borderRadius: BorderRadius.circular(999),
                                        border: Border.all(
                                          color: KijaniColors.slate200,
                                        ),
                                      ),
                                      child: const Text(
                                        '✓ Mark read',
                                        style: TextStyle(
                                          fontSize: 11.5,
                                          fontWeight: FontWeight.w800,
                                          color: KijaniColors.slate700,
                                        ),
                                      ),
                                    ),
                                  ),
                              ],
                            ),
                          ],
                        ),
                      ),
                    ],
                  ),
                );
              }),
          ],
        ],
      ),
    );
  }
}
