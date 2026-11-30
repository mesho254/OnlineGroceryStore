import 'dart:convert';
import 'package:dio/dio.dart';
import 'package:flutter/material.dart';
import 'package:image_picker/image_picker.dart';
import '../../core/config/api_endpoints.dart';
import '../../core/network/api_client.dart';
import '../../core/network/auth_session_manager.dart';
import '../../core/utils/app_utils.dart';
import '../../shared/widgets/shared_widgets.dart';

/// Standalone KijaniMart Seller Center (Matches client/src/pages/seller/SellerPortal.js & Screenshot 25)
/// Uses the isolated `seller_profile` session (`Options(extra: {'useSellerSession': true})`)
/// so signing in or switching accounts in Seller Center NEVER overwrites the Customer/Admin session.
class SellerPortalScreen extends StatefulWidget {
  final VoidCallback onReturnToStorefront;
  final ValueChanged<bool Function()?>? onRegisterBackHandler;

  const SellerPortalScreen({
    super.key,
    required this.onReturnToStorefront,
    this.onRegisterBackHandler,
  });

  @override
  State<SellerPortalScreen> createState() => _SellerPortalScreenState();
}

class _SellerPortalScreenState extends State<SellerPortalScreen> {
  String _authMode = 'LOGIN'; // 'LOGIN' | 'REGISTER'
  String _tab =
      'overview'; // 'overview' | 'products' | 'orders' | 'ratings' | 'notifications'

  final _loginEmailCtrl = TextEditingController();
  final _loginPwCtrl = TextEditingController();
  bool _obscureLoginPw = true;

  final _regFirstCtrl = TextEditingController();
  final _regLastCtrl = TextEditingController();
  final _regEmailCtrl = TextEditingController();
  final _regPwCtrl = TextEditingController();
  bool _obscureRegPw = true;
  final _regPhoneCtrl = TextEditingController();
  final _regStoreNameCtrl = TextEditingController();
  final _regLocationCtrl = TextEditingController(text: 'Nairobi, Kenya');
  String _regCategoryFocus = 'Fruits and Vegetables';
  final _regDescCtrl = TextEditingController();

  Map<String, dynamic> _statusData = {};
  Map<String, dynamic> _overview = {};
  List<Map<String, dynamic>> _myProducts = [];
  List<Map<String, dynamic>> _orders = [];
  Map<String, dynamic> _reviews = {};
  List<Map<String, dynamic>> _notifications = [];

  // Seller Product Wizard State
  bool _showProductWizard = false;
  String? _editingProductId;
  final _pNameCtrl = TextEditingController();
  String _pCategory = 'Fruits and Vegetables';
  final _pPriceCtrl = TextEditingController();
  final _pDiscountCtrl = TextEditingController(text: '0');
  final _pStockCtrl = TextEditingController(text: '25');
  final _pWeightCtrl = TextEditingController(text: '500');
  final _pImageCtrl = TextEditingController();
  final _pDescCtrl = TextEditingController();

  bool _busy = false;
  String _toast = '';
  String _error = '';

  Options get _sellerOpts => Options(extra: {'useSellerSession': true});

  @override
  void initState() {
    super.initState();
    widget.onRegisterBackHandler?.call(_handleSubViewBack);
    if (AuthSessionManager.instance.sellerSession != null) {
      _fetchSellerPortalData();
    }
  }

  @override
  void dispose() {
    widget.onRegisterBackHandler?.call(null);
    super.dispose();
  }

  bool _handleSubViewBack() {
    if (_showProductWizard) {
      setState(() => _showProductWizard = false);
      return true;
    }
    if (AuthSessionManager.instance.sellerSession != null &&
        _tab != 'overview') {
      setState(() => _tab = 'overview');
      return true;
    }
    return false;
  }

  void _showToast(String msg) {
    setState(() {
      _toast = msg;
      _error = '';
    });
    Future.delayed(const Duration(seconds: 4), () {
      if (mounted) setState(() => _toast = '');
    });
  }

  Future<void> _handleSellerLogin() async {
    setState(() {
      _busy = true;
      _error = '';
    });
    try {
      final res = await ApiClient.instance.dio.post(
        ApiEndpoints.login,
        data: {
          'email': _loginEmailCtrl.text.trim(),
          'password': _loginPwCtrl.text,
        },
        options: _sellerOpts,
      );
      await AuthSessionManager.instance.saveSession(
        Map<String, dynamic>.from(res.data as Map),
        useSeller: true,
      );
      await _fetchSellerPortalData();
    } on DioException catch (e) {
      setState(() {
        _error = (e.response?.data is Map
                ? e.response?.data['message']?.toString()
                : e.message) ??
            'Invalid email or password.';
      });
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  Future<void> _handleSellerRegister() async {
    setState(() {
      _busy = true;
      _error = '';
    });
    try {
      final res = await ApiClient.instance.dio.post(
        ApiEndpoints.sellerRegister,
        data: {
          'first_name': _regFirstCtrl.text.trim(),
          'last_name': _regLastCtrl.text.trim(),
          'email': _regEmailCtrl.text.trim(),
          'password': _regPwCtrl.text,
          'phone': _regPhoneCtrl.text.trim(),
          'store_name': _regStoreNameCtrl.text.trim(),
          'business_location': _regLocationCtrl.text.trim(),
          'category_focus': _regCategoryFocus,
          'business_description': _regDescCtrl.text.trim(),
        },
        options: _sellerOpts,
      );
      await AuthSessionManager.instance.saveSession(
        Map<String, dynamic>.from(res.data as Map),
        useSeller: true,
      );
      await _fetchSellerPortalData();
    } on DioException catch (e) {
      setState(() {
        _error = (e.response?.data is Map
                ? e.response?.data['message']?.toString()
                : e.message) ??
            'Seller registration failed.';
      });
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  Future<void> _fetchSellerPortalData() async {
    if (AuthSessionManager.instance.sellerSession == null) return;
    setState(() => _busy = true);
    try {
      final stRes = await ApiClient.instance.dio.get(
        ApiEndpoints.sellerStatus,
        options: _sellerOpts,
      );
      if (stRes.data is Map) {
        _statusData = Map<String, dynamic>.from(stRes.data as Map);
        if (_statusData['user'] is Map) {
          await AuthSessionManager.instance.updateUserFields(
            Map<String, dynamic>.from(_statusData['user'] as Map),
            useSeller: true,
          );
        }
      }

      final sp = _statusData['seller_profile'] is Map
          ? _statusData['seller_profile'] as Map
          : {};
      if (sp['status'] == 'APPROVED') {
        final results = await Future.wait([
          ApiClient.instance.dio.get(
            ApiEndpoints.sellerOverview,
            options: _sellerOpts,
          ),
          ApiClient.instance.dio.get(
            ApiEndpoints.sellerProducts,
            options: _sellerOpts,
          ),
          ApiClient.instance.dio.get(
            ApiEndpoints.sellerOrders,
            options: _sellerOpts,
          ),
          ApiClient.instance.dio.get(
            ApiEndpoints.sellerReviews,
            options: _sellerOpts,
          ),
          ApiClient.instance.dio.get(
            ApiEndpoints.sellerNotifications,
            options: _sellerOpts,
          ),
        ]);

        if (results[0].data is Map) {
          _overview = Map<String, dynamic>.from(results[0].data as Map);
        }
        if (results[1].data is List) {
          _myProducts = (results[1].data as List)
              .map((e) => Map<String, dynamic>.from(e as Map))
              .toList();
        }
        if (results[2].data is Map && results[2].data['orders'] is List) {
          _orders = (results[2].data['orders'] as List)
              .map((e) => Map<String, dynamic>.from(e as Map))
              .toList();
        }
        if (results[3].data is Map) {
          _reviews = Map<String, dynamic>.from(results[3].data as Map);
        }
        if (results[4].data is Map &&
            results[4].data['notifications'] is List) {
          _notifications = (results[4].data['notifications'] as List)
              .map((e) => Map<String, dynamic>.from(e as Map))
              .toList();
        }
      }
    } catch (_) {
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  Future<void> _pickSellerProductImage() async {
    try {
      final picked = await ImagePicker().pickImage(
        source: ImageSource.gallery,
        maxWidth: 900,
        maxHeight: 900,
        imageQuality: 82,
      );
      if (picked != null) {
        final bytes = await picked.readAsBytes();
        setState(() {
          _pImageCtrl.text = 'data:image/jpeg;base64,${base64Encode(bytes)}';
        });
        _showToast('✓ Product photo loaded from device gallery!');
      }
    } catch (_) {
      setState(() => _error = 'Could not open device photo gallery.');
    }
  }

  void _openEditSellerProduct(Map<String, dynamic>? p) {
    setState(() {
      if (p == null) {
        _editingProductId = null;
        _pNameCtrl.clear();
        _pCategory = 'Fruits and Vegetables';
        _pPriceCtrl.clear();
        _pDiscountCtrl.text = '0';
        _pStockCtrl.text = '25';
        _pWeightCtrl.text = '500';
        _pImageCtrl.clear();
        _pDescCtrl.clear();
      } else {
        _editingProductId = (p['product_id'] ?? '').toString();
        _pNameCtrl.text = (p['name'] ?? '').toString();
        final cat = (p['category'] ?? 'Fruits and Vegetables').toString();
        final validCats = CategoryAisleStrip.categories
            .where((c) => c['name'] != 'All')
            .map((c) => c['name'] as String)
            .toList();
        _pCategory = validCats.contains(cat) ? cat : 'Fruits and Vegetables';
        _pPriceCtrl.text = (p['price'] ?? '').toString();
        _pDiscountCtrl.text = (p['discount'] ?? '0').toString();
        _pStockCtrl.text = (p['stock'] ?? '0').toString();
        _pWeightCtrl.text = (p['weight'] ?? '500').toString();
        _pImageCtrl.text = (p['image'] ?? '').toString();
        _pDescCtrl.text = (p['description'] ?? '').toString();
      }
      _showProductWizard = true;
    });
  }

  Future<void> _saveSellerProduct() async {
    final payload = {
      'name': _pNameCtrl.text.trim(),
      'category': _pCategory,
      'price': double.tryParse(_pPriceCtrl.text.trim()) ?? 100,
      'discount': int.tryParse(_pDiscountCtrl.text.trim()) ?? 0,
      'stock': int.tryParse(_pStockCtrl.text.trim()) ?? 10,
      'weight': _pWeightCtrl.text.trim(),
      'measurement': 'g',
      'image': _pImageCtrl.text.trim(),
      'description': _pDescCtrl.text.trim(),
    };

    try {
      if (_editingProductId != null) {
        final res = await ApiClient.instance.dio.patch(
          ApiEndpoints.sellerProductById(_editingProductId!),
          data: payload,
          options: _sellerOpts,
        );
        _showToast(
          (res.data is Map && res.data['message'] != null)
              ? res.data['message'].toString()
              : '✓ Product changes submitted for Admin approval!',
        );
      } else {
        await ApiClient.instance.dio.post(
          ApiEndpoints.sellerProducts,
          data: payload,
          options: _sellerOpts,
        );
        _showToast('✓ Product submitted for Admin review!');
      }
      setState(() => _showProductWizard = false);
      _fetchSellerPortalData();
    } on DioException catch (e) {
      setState(() {
        _error = (e.response?.data is Map
                ? e.response?.data['message']?.toString()
                : e.message) ??
            'Could not save product.';
      });
    }
  }

  InputDecoration _modernFieldDecoration({
    required String label,
    String? hint,
    required IconData icon,
    Widget? suffixIcon,
  }) {
    return InputDecoration(
      labelText: label,
      hintText: hint,
      prefixIcon: Icon(icon, size: 19, color: KijaniColors.emerald),
      suffixIcon: suffixIcon,
      filled: true,
      fillColor: KijaniColors.slate50,
      contentPadding: const EdgeInsets.symmetric(horizontal: 16, vertical: 14),
      border: OutlineInputBorder(
        borderRadius: BorderRadius.circular(16),
        borderSide: const BorderSide(color: KijaniColors.slate200),
      ),
      enabledBorder: OutlineInputBorder(
        borderRadius: BorderRadius.circular(16),
        borderSide: const BorderSide(color: KijaniColors.slate200),
      ),
      focusedBorder: OutlineInputBorder(
        borderRadius: BorderRadius.circular(16),
        borderSide: const BorderSide(color: KijaniColors.emerald, width: 1.6),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    return ListenableBuilder(
      listenable: AuthSessionManager.instance,
      builder: (context, _) {
        final sellerSession = AuthSessionManager.instance.sellerSession;

        return Column(
          children: [
            // Dark Slate Seller Center Header Bar
            Container(
              decoration: const BoxDecoration(
                gradient: LinearGradient(
                  colors: [Color(0xFF0F172A), Color(0xFF064E3B)],
                  begin: Alignment.centerLeft,
                  end: Alignment.centerRight,
                ),
              ),
              padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
              child: Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  Expanded(
                    child: Row(
                      children: [
                        Container(
                          padding: const EdgeInsets.all(7),
                          decoration: BoxDecoration(
                            color: Colors.white.withValues(alpha: 0.12),
                            borderRadius: BorderRadius.circular(10),
                          ),
                          child: const Icon(
                            Icons.storefront_rounded,
                            color: Color(0xFF34D399),
                            size: 19,
                          ),
                        ),
                        const SizedBox(width: 10),
                        const Flexible(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(
                                'KijaniMart Seller Center',
                                maxLines: 1,
                                overflow: TextOverflow.ellipsis,
                                style: TextStyle(
                                  color: Colors.white,
                                  fontSize: 14,
                                  fontWeight: FontWeight.w900,
                                ),
                              ),
                              Text(
                                'Isolated Partner Session',
                                maxLines: 1,
                                overflow: TextOverflow.ellipsis,
                                style: TextStyle(
                                  color: Color(0xFF6EE7B7),
                                  fontSize: 10.5,
                                  fontWeight: FontWeight.w700,
                                ),
                              ),
                            ],
                          ),
                        ),
                      ],
                    ),
                  ),
                  Row(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      OutlinedButton.icon(
                        style: OutlinedButton.styleFrom(
                          foregroundColor: Colors.white,
                          side: const BorderSide(color: Colors.white24),
                          padding: const EdgeInsets.symmetric(
                            horizontal: 12,
                            vertical: 6,
                          ),
                          shape: RoundedRectangleBorder(
                            borderRadius: BorderRadius.circular(999),
                          ),
                        ),
                        onPressed: widget.onReturnToStorefront,
                        icon: const Icon(Icons.open_in_new_rounded, size: 13),
                        label: const Text(
                          'Storefront',
                          style: TextStyle(
                            fontSize: 11.5,
                            fontWeight: FontWeight.w800,
                          ),
                        ),
                      ),
                      if (sellerSession != null) ...[
                        const SizedBox(width: 6),
                        IconButton(
                          tooltip: 'Sign Out of Seller Center',
                          onPressed: () async {
                            final rt = sellerSession.refreshToken;
                            await AuthSessionManager.instance.clearSession(
                              useSeller: true,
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
                          },
                          icon: const Icon(
                            Icons.logout_rounded,
                            color: Color(0xFFF87171),
                            size: 18,
                          ),
                        ),
                      ],
                    ],
                  ),
                ],
              ),
            ),

            if (_toast.isNotEmpty)
              Container(
                width: double.infinity,
                color: KijaniColors.emeraldLight,
                padding:
                    const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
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
                width: double.infinity,
                color: const Color(0xFFFEE2E2),
                padding:
                    const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
                child: Text(
                  _error,
                  style: const TextStyle(
                    color: KijaniColors.danger,
                    fontWeight: FontWeight.w800,
                    fontSize: 12.5,
                  ),
                ),
              ),

            Expanded(
              child: sellerSession == null
                  ? _buildSellerAuthGateway()
                  : _buildAuthenticatedSellerBody(sellerSession),
            ),
          ],
        );
      },
    );
  }

  // ==================== STATE 1: EDITORIAL SELLER LOGIN / REGISTER GATEWAY ====================
  Widget _buildSellerAuthGateway() {
    final validCategories = CategoryAisleStrip.categories
        .where((c) => c['name'] != 'All')
        .map((c) => c['name'] as String)
        .toList();

    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 16, 16, 110),
      children: [
        // Deep Obsidian-Emerald Editorial Hero Banner
        Container(
          padding: const EdgeInsets.all(22),
          decoration: BoxDecoration(
            gradient: const LinearGradient(
              colors: [Color(0xFF0F172A), Color(0xFF064E3B), Color(0xFF059669)],
              begin: Alignment.topLeft,
              end: Alignment.bottomRight,
            ),
            borderRadius: BorderRadius.circular(24),
            boxShadow: [
              BoxShadow(
                color: const Color(0xFF064E3B).withValues(alpha: 0.25),
                blurRadius: 20,
                offset: const Offset(0, 10),
              ),
            ],
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Container(
                padding:
                    const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
                decoration: BoxDecoration(
                  color: Colors.white.withValues(alpha: 0.14),
                  borderRadius: BorderRadius.circular(999),
                  border: Border.all(
                    color: Colors.white.withValues(alpha: 0.2),
                  ),
                ),
                child: const Row(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    Icon(
                      Icons.eco_rounded,
                      size: 13,
                      color: Color(0xFF6EE7B7),
                    ),
                    SizedBox(width: 6),
                    Text(
                      'KENYAN FARM & GROCERY PARTNER PORTAL',
                      style: TextStyle(
                        color: Color(0xFF6EE7B7),
                        fontSize: 10,
                        fontWeight: FontWeight.w900,
                        letterSpacing: 0.5,
                      ),
                    ),
                  ],
                ),
              ),
              const SizedBox(height: 12),
              const Text(
                'Grow Your Farm & Grocery Business on KijaniMart',
                style: TextStyle(
                  color: Colors.white,
                  fontSize: 22,
                  fontWeight: FontWeight.w900,
                  height: 1.2,
                ),
              ),
              const SizedBox(height: 8),
              Text(
                'List farm-fresh produce, dairy, bakery, and pantry essentials with 20-minute express dispatch across Nairobi.',
                style: TextStyle(
                  color: Colors.white.withValues(alpha: 0.84),
                  fontSize: 12.5,
                  height: 1.4,
                  fontWeight: FontWeight.w500,
                ),
              ),
              const SizedBox(height: 14),
              Wrap(
                spacing: 8,
                runSpacing: 8,
                children: [
                  _buildHeroFeaturePill(
                    Icons.bolt_rounded,
                    '20-Min Dispatch',
                  ),
                  _buildHeroFeaturePill(
                    Icons.inventory_2_outlined,
                    'Live Catalog Sync',
                  ),
                  _buildHeroFeaturePill(
                    Icons.payments_outlined,
                    'Instant Earnings',
                  ),
                ],
              ),
            ],
          ),
        ),
        const SizedBox(height: 16),

        // White Form Card with Segmented Toggle & Icon-Prefixed Inputs
        Container(
          padding: const EdgeInsets.all(20),
          decoration: BoxDecoration(
            color: Colors.white,
            borderRadius: BorderRadius.circular(24),
            border: Border.all(color: KijaniColors.slate200),
            boxShadow: [
              BoxShadow(
                color: KijaniColors.slate900.withValues(alpha: 0.04),
                blurRadius: 16,
                offset: const Offset(0, 6),
              ),
            ],
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              // Smooth Segmented Toggle Pill (Seller Sign In | Register Store)
              Container(
                padding: const EdgeInsets.all(4),
                decoration: BoxDecoration(
                  color: const Color(0xFFF1F5F9),
                  borderRadius: BorderRadius.circular(16),
                ),
                child: Row(
                  children: [
                    Expanded(
                      child: GestureDetector(
                        onTap: () => setState(() {
                          _authMode = 'LOGIN';
                          _error = '';
                        }),
                        child: AnimatedContainer(
                          duration: const Duration(milliseconds: 180),
                          padding: const EdgeInsets.symmetric(vertical: 11),
                          decoration: BoxDecoration(
                            color: _authMode == 'LOGIN'
                                ? Colors.white
                                : Colors.transparent,
                            borderRadius: BorderRadius.circular(12),
                            boxShadow: _authMode == 'LOGIN'
                                ? [
                                    BoxShadow(
                                      color: KijaniColors.slate900
                                          .withValues(alpha: 0.07),
                                      blurRadius: 8,
                                      offset: const Offset(0, 2),
                                    ),
                                  ]
                                : null,
                          ),
                          child: Row(
                            mainAxisAlignment: MainAxisAlignment.center,
                            children: [
                              Icon(
                                Icons.login_rounded,
                                size: 15,
                                color: _authMode == 'LOGIN'
                                    ? KijaniColors.emeraldDark
                                    : KijaniColors.slate500,
                              ),
                              const SizedBox(width: 6),
                              Text(
                                'Seller Sign In',
                                style: TextStyle(
                                  fontSize: 13,
                                  fontWeight: FontWeight.w900,
                                  color: _authMode == 'LOGIN'
                                      ? KijaniColors.emeraldDark
                                      : KijaniColors.slate500,
                                ),
                              ),
                            ],
                          ),
                        ),
                      ),
                    ),
                    Expanded(
                      child: GestureDetector(
                        onTap: () => setState(() {
                          _authMode = 'REGISTER';
                          _error = '';
                        }),
                        child: AnimatedContainer(
                          duration: const Duration(milliseconds: 180),
                          padding: const EdgeInsets.symmetric(vertical: 11),
                          decoration: BoxDecoration(
                            color: _authMode == 'REGISTER'
                                ? Colors.white
                                : Colors.transparent,
                            borderRadius: BorderRadius.circular(12),
                            boxShadow: _authMode == 'REGISTER'
                                ? [
                                    BoxShadow(
                                      color: KijaniColors.slate900
                                          .withValues(alpha: 0.07),
                                      blurRadius: 8,
                                      offset: const Offset(0, 2),
                                    ),
                                  ]
                                : null,
                          ),
                          child: Row(
                            mainAxisAlignment: MainAxisAlignment.center,
                            children: [
                              Icon(
                                Icons.add_business_rounded,
                                size: 15,
                                color: _authMode == 'REGISTER'
                                    ? KijaniColors.emeraldDark
                                    : KijaniColors.slate500,
                              ),
                              const SizedBox(width: 6),
                              Text(
                                'Register Store',
                                style: TextStyle(
                                  fontSize: 13,
                                  fontWeight: FontWeight.w900,
                                  color: _authMode == 'REGISTER'
                                      ? KijaniColors.emeraldDark
                                      : KijaniColors.slate500,
                                ),
                              ),
                            ],
                          ),
                        ),
                      ),
                    ),
                  ],
                ),
              ),
              const SizedBox(height: 18),

              if (_authMode == 'LOGIN') ...[
                TextField(
                  controller: _loginEmailCtrl,
                  keyboardType: TextInputType.emailAddress,
                  decoration: _modernFieldDecoration(
                    label: 'Seller Email Address',
                    hint: 'seller@farmfresh.co.ke',
                    icon: Icons.mail_outline_rounded,
                  ),
                ),
                const SizedBox(height: 12),
                TextField(
                  controller: _loginPwCtrl,
                  obscureText: _obscureLoginPw,
                  decoration: _modernFieldDecoration(
                    label: 'Password',
                    icon: Icons.lock_outline_rounded,
                    suffixIcon: IconButton(
                      onPressed: () =>
                          setState(() => _obscureLoginPw = !_obscureLoginPw),
                      icon: Icon(
                        _obscureLoginPw
                            ? Icons.visibility_outlined
                            : Icons.visibility_off_outlined,
                        size: 19,
                        color: KijaniColors.slate500,
                      ),
                    ),
                  ),
                ),
                const SizedBox(height: 18),
                ElevatedButton(
                  style: ElevatedButton.styleFrom(
                    backgroundColor: KijaniColors.emerald,
                    foregroundColor: Colors.white,
                    elevation: 0,
                    padding: const EdgeInsets.symmetric(vertical: 15),
                    shape: RoundedRectangleBorder(
                      borderRadius: BorderRadius.circular(16),
                    ),
                  ),
                  onPressed: _busy ? null : _handleSellerLogin,
                  child: Row(
                    mainAxisAlignment: MainAxisAlignment.center,
                    children: [
                      Text(
                        _busy ? 'Signing in...' : 'Sign In to Seller Center',
                        style: const TextStyle(
                          fontSize: 14.5,
                          fontWeight: FontWeight.w900,
                        ),
                      ),
                      const SizedBox(width: 8),
                      const Icon(Icons.arrow_forward_rounded, size: 18),
                    ],
                  ),
                ),
              ] else ...[
                Row(
                  children: [
                    Expanded(
                      child: TextField(
                        controller: _regFirstCtrl,
                        decoration: _modernFieldDecoration(
                          label: 'First Name *',
                          icon: Icons.person_outline_rounded,
                        ),
                      ),
                    ),
                    const SizedBox(width: 10),
                    Expanded(
                      child: TextField(
                        controller: _regLastCtrl,
                        decoration: _modernFieldDecoration(
                          label: 'Last Name',
                          icon: Icons.badge_outlined,
                        ),
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 12),
                TextField(
                  controller: _regStoreNameCtrl,
                  decoration: _modernFieldDecoration(
                    label: 'Farm / Store Name *',
                    hint: 'e.g. Limuru Highland Organics',
                    icon: Icons.storefront_outlined,
                  ),
                ),
                const SizedBox(height: 12),
                TextField(
                  controller: _regEmailCtrl,
                  keyboardType: TextInputType.emailAddress,
                  decoration: _modernFieldDecoration(
                    label: 'Business Email *',
                    icon: Icons.mail_outline_rounded,
                  ),
                ),
                const SizedBox(height: 12),
                TextField(
                  controller: _regPwCtrl,
                  obscureText: _obscureRegPw,
                  decoration: _modernFieldDecoration(
                    label: 'Password (min 6 chars) *',
                    icon: Icons.lock_outline_rounded,
                    suffixIcon: IconButton(
                      onPressed: () =>
                          setState(() => _obscureRegPw = !_obscureRegPw),
                      icon: Icon(
                        _obscureRegPw
                            ? Icons.visibility_outlined
                            : Icons.visibility_off_outlined,
                        size: 19,
                        color: KijaniColors.slate500,
                      ),
                    ),
                  ),
                ),
                const SizedBox(height: 12),
                Row(
                  children: [
                    Expanded(
                      child: TextField(
                        controller: _regPhoneCtrl,
                        keyboardType: TextInputType.phone,
                        decoration: _modernFieldDecoration(
                          label: 'Business Phone',
                          icon: Icons.phone_outlined,
                        ),
                      ),
                    ),
                    const SizedBox(width: 10),
                    Expanded(
                      child: TextField(
                        controller: _regLocationCtrl,
                        decoration: _modernFieldDecoration(
                          label: 'Location / County',
                          icon: Icons.location_on_outlined,
                        ),
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 12),
                DropdownButtonFormField<String>(
                  value: validCategories.contains(_regCategoryFocus)
                      ? _regCategoryFocus
                      : validCategories.first,
                  isExpanded: true,
                  decoration: _modernFieldDecoration(
                    label: 'Primary Category Focus',
                    icon: Icons.category_outlined,
                  ),
                  items: validCategories
                      .map((c) => DropdownMenuItem(
                            value: c,
                            child: Text(
                              c,
                              maxLines: 1,
                              overflow: TextOverflow.ellipsis,
                              style: const TextStyle(fontSize: 13.5),
                            ),
                          ))
                      .toList(),
                  onChanged: (v) {
                    if (v != null) setState(() => _regCategoryFocus = v);
                  },
                ),
                const SizedBox(height: 12),
                TextField(
                  controller: _regDescCtrl,
                  maxLines: 2,
                  decoration: _modernFieldDecoration(
                    label: 'Farm / Store Description',
                    icon: Icons.description_outlined,
                  ),
                ),
                const SizedBox(height: 18),
                ElevatedButton(
                  style: ElevatedButton.styleFrom(
                    backgroundColor: KijaniColors.emerald,
                    foregroundColor: Colors.white,
                    elevation: 0,
                    padding: const EdgeInsets.symmetric(vertical: 15),
                    shape: RoundedRectangleBorder(
                      borderRadius: BorderRadius.circular(16),
                    ),
                  ),
                  onPressed: _busy ? null : _handleSellerRegister,
                  child: Row(
                    mainAxisAlignment: MainAxisAlignment.center,
                    children: [
                      Text(
                        _busy
                            ? 'Submitting Store...'
                            : 'Submit Store for Admin Approval',
                        style: const TextStyle(
                          fontSize: 14.5,
                          fontWeight: FontWeight.w900,
                        ),
                      ),
                      const SizedBox(width: 8),
                      const Icon(Icons.arrow_forward_rounded, size: 18),
                    ],
                  ),
                ),
              ],
            ],
          ),
        ),
      ],
    );
  }

  Widget _buildHeroFeaturePill(IconData icon, String label) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
      decoration: BoxDecoration(
        color: Colors.white.withValues(alpha: 0.12),
        borderRadius: BorderRadius.circular(999),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          Icon(icon, size: 13, color: const Color(0xFFFDE68A)),
          const SizedBox(width: 5),
          Text(
            label,
            style: const TextStyle(
              color: Colors.white,
              fontSize: 11,
              fontWeight: FontWeight.w800,
            ),
          ),
        ],
      ),
    );
  }

  // ==================== STATE 2 & 3: APPROVAL GATE OR FULL 5-TAB SELLER DASHBOARD ====================
  Widget _buildAuthenticatedSellerBody(AuthSessionData sellerSession) {
    final sp = _statusData['seller_profile'] is Map
        ? _statusData['seller_profile'] as Map
        : (sellerSession.user['seller_profile'] is Map
            ? sellerSession.user['seller_profile'] as Map
            : {});
    final status = (sp['status'] ?? 'NONE').toString();

    if (status != 'APPROVED') {
      return Center(
        child: Padding(
          padding: const EdgeInsets.all(24),
          child: Container(
            padding: const EdgeInsets.all(24),
            decoration: BoxDecoration(
              color: Colors.white,
              borderRadius: BorderRadius.circular(24),
              border: Border.all(color: KijaniColors.slate200),
              boxShadow: [
                BoxShadow(
                  color: KijaniColors.slate900.withValues(alpha: 0.05),
                  blurRadius: 16,
                  offset: const Offset(0, 6),
                ),
              ],
            ),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                KijaniAvatar(
                  avatarUrl: sellerSession.user['avatar']?.toString(),
                  fallbackName:
                      (sp['store_name'] ?? sellerSession.fullName).toString(),
                  radius: 34,
                ),
                const SizedBox(height: 14),
                Container(
                  padding:
                      const EdgeInsets.symmetric(horizontal: 12, vertical: 5),
                  decoration: BoxDecoration(
                    color: const Color(0xFFFEF3C7),
                    borderRadius: BorderRadius.circular(999),
                  ),
                  child: Text(
                    status == 'PENDING'
                        ? '⏳ APPLICATION UNDER ADMIN REVIEW'
                        : 'STORE STATUS: $status',
                    style: const TextStyle(
                      fontSize: 10.5,
                      fontWeight: FontWeight.w900,
                      color: Color(0xFFB45309),
                    ),
                  ),
                ),
                const SizedBox(height: 10),
                Text(
                  (sp['store_name'] ?? 'Your Seller Store').toString(),
                  textAlign: TextAlign.center,
                  style: const TextStyle(
                    fontSize: 20,
                    fontWeight: FontWeight.w900,
                    color: KijaniColors.slate900,
                  ),
                ),
                const SizedBox(height: 8),
                Text(
                  'Signed in as ${sellerSession.fullName} (${sellerSession.email}). Once an administrator approves your store in Admin → Sellers, your Seller Dashboard and Product Catalog will unlock immediately.',
                  textAlign: TextAlign.center,
                  style: const TextStyle(
                    fontSize: 13,
                    color: KijaniColors.slate700,
                    height: 1.4,
                  ),
                ),
                const SizedBox(height: 16),
                ElevatedButton.icon(
                  style: ElevatedButton.styleFrom(
                    backgroundColor: KijaniColors.emerald,
                    foregroundColor: Colors.white,
                    padding: const EdgeInsets.symmetric(
                      horizontal: 18,
                      vertical: 12,
                    ),
                    shape: RoundedRectangleBorder(
                      borderRadius: BorderRadius.circular(999),
                    ),
                  ),
                  onPressed: _fetchSellerPortalData,
                  icon: const Icon(Icons.refresh_rounded, size: 16),
                  label: const Text(
                    'Check Approval Status Now',
                    style: TextStyle(fontWeight: FontWeight.w800),
                  ),
                ),
              ],
            ),
          ),
        ),
      );
    }

    final tabs = [
      {
        'id': 'overview',
        'label': 'Overview',
        'icon': Icons.insights_rounded,
        'count': 0,
      },
      {
        'id': 'products',
        'label': 'My Products',
        'icon': Icons.inventory_2_outlined,
        'count': _myProducts.length,
      },
      {
        'id': 'orders',
        'label': 'Orders',
        'icon': Icons.local_shipping_outlined,
        'count': _orders.length,
      },
      {
        'id': 'ratings',
        'label': 'Reviews',
        'icon': Icons.star_outline_rounded,
        'count': 0,
      },
      {
        'id': 'notifications',
        'label': 'Alerts',
        'icon': Icons.notifications_none_rounded,
        'count': _notifications.where((n) => n['read'] != true).length,
      },
    ];

    return Column(
      children: [
        Container(
          color: Colors.white,
          padding: const EdgeInsets.symmetric(vertical: 10),
          child: SizedBox(
            height: 38,
            child: ListView.separated(
              scrollDirection: Axis.horizontal,
              padding: const EdgeInsets.symmetric(horizontal: 14),
              itemCount: tabs.length,
              separatorBuilder: (_, __) => const SizedBox(width: 8),
              itemBuilder: (context, idx) {
                final t = tabs[idx];
                final id = t['id'] as String;
                final count = t['count'] as int;
                final active = _tab == id;
                return InkWell(
                  onTap: () => setState(() {
                    _tab = id;
                    _showProductWizard = false;
                  }),
                  borderRadius: BorderRadius.circular(999),
                  child: Container(
                    padding:
                        const EdgeInsets.symmetric(horizontal: 13, vertical: 6),
                    decoration: BoxDecoration(
                      color:
                          active ? KijaniColors.emerald : KijaniColors.slate50,
                      borderRadius: BorderRadius.circular(999),
                      border: Border.all(
                        color: active
                            ? KijaniColors.emerald
                            : KijaniColors.slate200,
                      ),
                    ),
                    child: Row(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        Icon(
                          t['icon'] as IconData,
                          size: 15,
                          color: active ? Colors.white : KijaniColors.slate700,
                        ),
                        const SizedBox(width: 6),
                        Text(
                          '${t['label']}${count > 0 ? ' ($count)' : ''}',
                          style: TextStyle(
                            color:
                                active ? Colors.white : KijaniColors.slate700,
                            fontWeight: FontWeight.w800,
                            fontSize: 12,
                          ),
                        ),
                      ],
                    ),
                  ),
                );
              },
            ),
          ),
        ),
        Expanded(
          child: RefreshIndicator(
            color: KijaniColors.emerald,
            onRefresh: _fetchSellerPortalData,
            child: _buildSellerTabBody(sellerSession, sp),
          ),
        ),
      ],
    );
  }

  Widget _buildSellerTabBody(
    AuthSessionData sellerSession,
    Map<dynamic, dynamic> sp,
  ) {
    final validCategories = CategoryAisleStrip.categories
        .where((c) => c['name'] != 'All')
        .map((c) => c['name'] as String)
        .toList();

    // ==================== ADD / EDIT SELLER PRODUCT WIZARD (WITH IMAGE PREVIEW & GALLERY PICKER) ====================
    if (_showProductWizard) {
      return ListView(
        padding: const EdgeInsets.fromLTRB(16, 16, 16, 110),
        children: [
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Expanded(
                child: Text(
                  _editingProductId != null
                      ? 'Edit Seller Product'
                      : 'Add New Seller Product',
                  style: const TextStyle(
                    fontSize: 19,
                    fontWeight: FontWeight.w900,
                    color: KijaniColors.slate900,
                  ),
                ),
              ),
              TextButton.icon(
                onPressed: () => setState(() => _showProductWizard = false),
                icon: const Icon(Icons.arrow_back_rounded, size: 16),
                label: const Text('Back to Catalog'),
              ),
            ],
          ),
          const SizedBox(height: 10),
          Container(
            padding: const EdgeInsets.all(18),
            decoration: BoxDecoration(
              color: Colors.white,
              borderRadius: BorderRadius.circular(20),
              border: Border.all(color: KijaniColors.slate200),
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                // Live Product Cover Image Preview + Device Photo Picker
                Container(
                  padding: const EdgeInsets.all(12),
                  decoration: BoxDecoration(
                    color: KijaniColors.slate50,
                    borderRadius: BorderRadius.circular(16),
                    border: Border.all(color: KijaniColors.slate200),
                  ),
                  child: Column(
                    children: [
                      KijaniSmartImage(
                        imageUrl: _pImageCtrl.text.trim(),
                        width: double.infinity,
                        height: 145,
                        fit: BoxFit.contain,
                        borderRadius: BorderRadius.circular(12),
                      ),
                      const SizedBox(height: 10),
                      OutlinedButton.icon(
                        onPressed: _pickSellerProductImage,
                        icon: const Icon(
                          Icons.photo_library_outlined,
                          size: 16,
                        ),
                        label: const Text('Pick Product Photo from Gallery'),
                      ),
                    ],
                  ),
                ),
                const SizedBox(height: 14),
                TextField(
                  controller: _pNameCtrl,
                  decoration: _modernFieldDecoration(
                    label: 'Product Name *',
                    icon: Icons.shopping_bag_outlined,
                  ),
                ),
                const SizedBox(height: 12),
                DropdownButtonFormField<String>(
                  value: validCategories.contains(_pCategory)
                      ? _pCategory
                      : validCategories.first,
                  isExpanded: true,
                  decoration: _modernFieldDecoration(
                    label: 'Aisle Category *',
                    icon: Icons.category_outlined,
                  ),
                  items: validCategories
                      .map((c) => DropdownMenuItem(
                            value: c,
                            child: Text(
                              c,
                              maxLines: 1,
                              overflow: TextOverflow.ellipsis,
                              style: const TextStyle(fontSize: 13.5),
                            ),
                          ))
                      .toList(),
                  onChanged: (v) {
                    if (v != null) setState(() => _pCategory = v);
                  },
                ),
                const SizedBox(height: 12),
                Row(
                  children: [
                    Expanded(
                      child: TextField(
                        controller: _pPriceCtrl,
                        keyboardType: TextInputType.number,
                        decoration: _modernFieldDecoration(
                          label: 'Price (KES) *',
                          icon: Icons.payments_outlined,
                        ),
                      ),
                    ),
                    const SizedBox(width: 10),
                    Expanded(
                      child: TextField(
                        controller: _pDiscountCtrl,
                        keyboardType: TextInputType.number,
                        decoration: _modernFieldDecoration(
                          label: 'Discount %',
                          icon: Icons.local_offer_outlined,
                        ),
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 12),
                Row(
                  children: [
                    Expanded(
                      child: TextField(
                        controller: _pStockCtrl,
                        keyboardType: TextInputType.number,
                        decoration: _modernFieldDecoration(
                          label: 'Stock Units *',
                          icon: Icons.inventory_2_outlined,
                        ),
                      ),
                    ),
                    const SizedBox(width: 10),
                    Expanded(
                      child: TextField(
                        controller: _pWeightCtrl,
                        decoration: _modernFieldDecoration(
                          label: 'Weight (g)',
                          icon: Icons.scale_outlined,
                        ),
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 12),
                TextField(
                  controller: _pImageCtrl,
                  onChanged: (_) => setState(() {}),
                  decoration: _modernFieldDecoration(
                    label: 'Image URL or Data URI *',
                    icon: Icons.image_outlined,
                  ),
                ),
                const SizedBox(height: 12),
                TextField(
                  controller: _pDescCtrl,
                  maxLines: 3,
                  decoration: _modernFieldDecoration(
                    label: 'Product Description',
                    icon: Icons.description_outlined,
                  ),
                ),
                const SizedBox(height: 16),
                ElevatedButton.icon(
                  style: ElevatedButton.styleFrom(
                    backgroundColor: KijaniColors.emerald,
                    foregroundColor: Colors.white,
                    padding: const EdgeInsets.symmetric(vertical: 15),
                    shape: RoundedRectangleBorder(
                      borderRadius: BorderRadius.circular(16),
                    ),
                  ),
                  onPressed: _saveSellerProduct,
                  icon: const Icon(Icons.check_circle_outline_rounded, size: 18),
                  label: Text(
                    _editingProductId != null
                        ? 'Submit Edits for Admin Approval'
                        : 'Submit New Product for Admin Approval',
                    style: const TextStyle(
                      fontSize: 14,
                      fontWeight: FontWeight.w900,
                    ),
                  ),
                ),
              ],
            ),
          ),
        ],
      );
    }

    // ==================== TAB 2: SELLER PRODUCTS CATALOG (WITH PRODUCT IMAGES) ====================
    if (_tab == 'products') {
      final pendingEditsCount =
          _myProducts.where((p) => p['has_pending_changes'] == true).length;
      return ListView(
        padding: const EdgeInsets.fromLTRB(16, 16, 16, 110),
        children: [
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Expanded(
                child: Text(
                  'My Products (${_myProducts.length})',
                  style: const TextStyle(
                    fontSize: 20,
                    fontWeight: FontWeight.w900,
                    color: KijaniColors.slate900,
                  ),
                ),
              ),
              ElevatedButton.icon(
                style: ElevatedButton.styleFrom(
                  backgroundColor: KijaniColors.emerald,
                  foregroundColor: Colors.white,
                  shape: RoundedRectangleBorder(
                    borderRadius: BorderRadius.circular(999),
                  ),
                ),
                onPressed: () => _openEditSellerProduct(null),
                icon: const Icon(Icons.add, size: 16),
                label: const Text(
                  'Add New Product',
                  style: TextStyle(fontWeight: FontWeight.w800),
                ),
              ),
            ],
          ),
          if (pendingEditsCount > 0) ...[
            const SizedBox(height: 10),
            Container(
              padding: const EdgeInsets.all(12),
              decoration: BoxDecoration(
                color: const Color(0xFFEFF6FF),
                borderRadius: BorderRadius.circular(14),
                border: Border.all(color: const Color(0xFFBFDBFE)),
              ),
              child: Text(
                '✏️ Published Product Edits Awaiting Admin Approval: $pendingEditsCount published product(s) have edited details under Admin review.',
                style: const TextStyle(
                  fontSize: 12,
                  color: Color(0xFF1E40AF),
                  fontWeight: FontWeight.w700,
                ),
              ),
            ),
          ],
          const SizedBox(height: 12),
          if (_myProducts.isEmpty)
            Container(
              padding: const EdgeInsets.all(28),
              decoration: BoxDecoration(
                color: Colors.white,
                borderRadius: BorderRadius.circular(18),
                border: Border.all(color: KijaniColors.slate200),
              ),
              child: Column(
                children: [
                  const Icon(
                    Icons.inventory_2_outlined,
                    size: 42,
                    color: KijaniColors.emerald,
                  ),
                  const SizedBox(height: 10),
                  const Text(
                    'No Products in Your Store Yet',
                    style: TextStyle(
                      fontSize: 16,
                      fontWeight: FontWeight.w900,
                      color: KijaniColors.slate900,
                    ),
                  ),
                  const SizedBox(height: 6),
                  const Text(
                    'Tap "Add New Product" to upload your first farm or grocery item with photos and pricing.',
                    textAlign: TextAlign.center,
                    style: TextStyle(
                      fontSize: 12.5,
                      color: KijaniColors.slate500,
                    ),
                  ),
                ],
              ),
            )
          else
            ..._myProducts.map((p) {
              final pid = (p['product_id'] ?? '').toString();
              final stock = (p['stock'] as num?)?.toInt() ?? 0;
              final discount = (p['discount'] as num?)?.toInt() ?? 0;
              final hasPending = p['has_pending_changes'] == true;
              final approvalStatus =
                  (p['approval_status'] ?? 'APPROVED').toString();

              return Container(
                margin: const EdgeInsets.only(bottom: 12),
                padding: const EdgeInsets.all(14),
                decoration: BoxDecoration(
                  color: Colors.white,
                  borderRadius: BorderRadius.circular(18),
                  border: Border.all(
                    color: hasPending || approvalStatus == 'PENDING_APPROVAL'
                        ? KijaniColors.amber
                        : KijaniColors.slate200,
                  ),
                  boxShadow: [
                    BoxShadow(
                      color: KijaniColors.slate900.withValues(alpha: 0.03),
                      blurRadius: 10,
                      offset: const Offset(0, 4),
                    ),
                  ],
                ),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Container(
                          decoration: BoxDecoration(
                            borderRadius: BorderRadius.circular(14),
                            border: Border.all(color: KijaniColors.slate200),
                          ),
                          child: KijaniSmartImage(
                            imageUrl: (p['image'] ?? '').toString(),
                            width: 66,
                            height: 66,
                            borderRadius: BorderRadius.circular(13),
                          ),
                        ),
                        const SizedBox(width: 12),
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(
                                (p['name'] ?? '').toString(),
                                maxLines: 2,
                                overflow: TextOverflow.ellipsis,
                                style: const TextStyle(
                                  fontSize: 15,
                                  fontWeight: FontWeight.w900,
                                  color: KijaniColors.slate900,
                                ),
                              ),
                              const SizedBox(height: 3),
                              Text(
                                '${p['category'] ?? 'Groceries'} • ${p['weight'] ?? '500'}${p['measurement'] ?? 'g'}',
                                style: const TextStyle(
                                  fontSize: 11.5,
                                  color: KijaniColors.slate500,
                                  fontWeight: FontWeight.w600,
                                ),
                              ),
                              const SizedBox(height: 8),
                              Wrap(
                                spacing: 8,
                                runSpacing: 6,
                                crossAxisAlignment: WrapCrossAlignment.center,
                                children: [
                                  Text(
                                    '${PricingUtils.formatKES(PricingUtils.getEffectivePrice(p))} KES',
                                    style: const TextStyle(
                                      fontSize: 13.5,
                                      fontWeight: FontWeight.w900,
                                      color: KijaniColors.emeraldDark,
                                    ),
                                  ),
                                  if (discount > 0)
                                    Container(
                                      padding: const EdgeInsets.symmetric(
                                        horizontal: 6,
                                        vertical: 2,
                                      ),
                                      decoration: BoxDecoration(
                                        color: const Color(0xFFFEE2E2),
                                        borderRadius: BorderRadius.circular(6),
                                      ),
                                      child: Text(
                                        '-$discount%',
                                        style: const TextStyle(
                                          fontSize: 10,
                                          fontWeight: FontWeight.w900,
                                          color: KijaniColors.danger,
                                        ),
                                      ),
                                    ),
                                  Container(
                                    padding: const EdgeInsets.symmetric(
                                      horizontal: 8,
                                      vertical: 2.5,
                                    ),
                                    decoration: BoxDecoration(
                                      color: stock <= 10
                                          ? const Color(0xFFFEF3C7)
                                          : KijaniColors.emeraldLight,
                                      borderRadius: BorderRadius.circular(999),
                                    ),
                                    child: Text(
                                      '$stock in stock',
                                      style: TextStyle(
                                        fontSize: 10.5,
                                        fontWeight: FontWeight.w900,
                                        color: stock <= 10
                                            ? const Color(0xFFB45309)
                                            : KijaniColors.emeraldDark,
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
                    if (hasPending || approvalStatus != 'APPROVED') ...[
                      const SizedBox(height: 10),
                      Container(
                        padding: const EdgeInsets.symmetric(
                          horizontal: 10,
                          vertical: 6,
                        ),
                        decoration: BoxDecoration(
                          color: const Color(0xFFFFFBEB),
                          borderRadius: BorderRadius.circular(8),
                          border: Border.all(color: const Color(0xFFFDE68A)),
                        ),
                        child: Text(
                          hasPending
                              ? '✏️ Edits Pending Admin Approval'
                              : '⏳ Status: $approvalStatus',
                          style: const TextStyle(
                            fontSize: 11,
                            fontWeight: FontWeight.w800,
                            color: Color(0xFF92400E),
                          ),
                        ),
                      ),
                    ],
                    const SizedBox(height: 10),
                    Wrap(
                      alignment: WrapAlignment.end,
                      spacing: 8,
                      runSpacing: 6,
                      children: [
                        OutlinedButton.icon(
                          onPressed: () => _openEditSellerProduct(p),
                          icon: const Icon(Icons.edit_outlined, size: 15),
                          label: const Text('Edit Product'),
                        ),
                        TextButton.icon(
                          style: TextButton.styleFrom(
                            foregroundColor: KijaniColors.danger,
                          ),
                          onPressed: () async {
                            await ApiClient.instance.dio.delete(
                              ApiEndpoints.sellerProductById(pid),
                              options: _sellerOpts,
                            );
                            _showToast('Removed product from seller catalog.');
                            _fetchSellerPortalData();
                          },
                          icon: const Icon(
                            Icons.delete_outline_rounded,
                            size: 16,
                          ),
                          label: const Text('Delete'),
                        ),
                      ],
                    ),
                  ],
                ),
              );
            }),
        ],
      );
    }

    // ==================== TAB 3: ORDERS RECEIVED ====================
    if (_tab == 'orders') {
      return ListView(
        padding: const EdgeInsets.fromLTRB(16, 16, 16, 110),
        children: [
          Text(
            'Orders Received (${_orders.length})',
            style: const TextStyle(
              fontSize: 20,
              fontWeight: FontWeight.w900,
              color: KijaniColors.slate900,
            ),
          ),
          const SizedBox(height: 12),
          if (_orders.isEmpty)
            Container(
              padding: const EdgeInsets.all(24),
              decoration: BoxDecoration(
                color: Colors.white,
                borderRadius: BorderRadius.circular(18),
                border: Border.all(color: KijaniColors.slate200),
              ),
              child: const Center(
                child: Text(
                  'No customer orders for your products yet.',
                  style: TextStyle(color: KijaniColors.slate500),
                ),
              ),
            )
          else
            ..._orders.map((ord) {
              final oid = (ord['order_id'] ?? '').toString();
              final currentStatus =
                  (ord['status'] ?? 'WAITING_TO_BE_SHIPPED').toString();
              final items = (ord['items'] is List)
                  ? (ord['items'] as List)
                  : (ord['products'] is List ? ord['products'] as List : []);

              return Container(
                margin: const EdgeInsets.only(bottom: 12),
                padding: const EdgeInsets.all(14),
                decoration: BoxDecoration(
                  color: Colors.white,
                  borderRadius: BorderRadius.circular(18),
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
                            'Order #$oid',
                            style: const TextStyle(
                              fontSize: 15,
                              fontWeight: FontWeight.w900,
                              color: KijaniColors.slate900,
                            ),
                          ),
                        ),
                        Container(
                          padding: const EdgeInsets.symmetric(
                            horizontal: 8,
                            vertical: 3,
                          ),
                          decoration: BoxDecoration(
                            color: KijaniColors.emeraldLight,
                            borderRadius: BorderRadius.circular(999),
                          ),
                          child: Text(
                            currentStatus,
                            style: const TextStyle(
                              fontSize: 10.5,
                              fontWeight: FontWeight.w900,
                              color: KijaniColors.emeraldDark,
                            ),
                          ),
                        ),
                      ],
                    ),
                    if (items.isNotEmpty) ...[
                      const SizedBox(height: 10),
                      ...items.take(3).whereType<Map>().map((it) {
                        return Padding(
                          padding: const EdgeInsets.only(bottom: 6),
                          child: Row(
                            children: [
                              KijaniSmartImage(
                                imageUrl: (it['image'] ?? '').toString(),
                                width: 40,
                                height: 40,
                                borderRadius: BorderRadius.circular(8),
                              ),
                              const SizedBox(width: 10),
                              Expanded(
                                child: Text(
                                  '${it['name'] ?? 'Product'} × ${it['quantity'] ?? 1}',
                                  maxLines: 1,
                                  overflow: TextOverflow.ellipsis,
                                  style: const TextStyle(
                                    fontSize: 12.5,
                                    fontWeight: FontWeight.w700,
                                    color: KijaniColors.slate700,
                                  ),
                                ),
                              ),
                            ],
                          ),
                        );
                      }),
                    ],
                    const SizedBox(height: 10),
                    DropdownButtonFormField<String>(
                      value: OrderStatusMeta.sellerProposableStatuses
                              .contains(currentStatus)
                          ? currentStatus
                          : 'WAITING_TO_BE_SHIPPED',
                      isExpanded: true,
                      decoration: _modernFieldDecoration(
                        label: 'Propose Status Update to Admin Queue',
                        icon: Icons.local_shipping_outlined,
                      ),
                      items: OrderStatusMeta.sellerProposableStatuses
                          .map((s) => DropdownMenuItem(
                                value: s,
                                child: Text(
                                  OrderStatusMeta.fromCode(s).label,
                                  maxLines: 1,
                                  overflow: TextOverflow.ellipsis,
                                  style: const TextStyle(fontSize: 13),
                                ),
                              ))
                          .toList(),
                      onChanged: (nextStatus) async {
                        if (nextStatus == null) return;
                        await ApiClient.instance.dio.patch(
                          ApiEndpoints.sellerProposeOrderStatus(oid),
                          data: {
                            'status': nextStatus,
                            'note':
                                'Updated from KijaniMart Seller Mobile App',
                          },
                          options: _sellerOpts,
                        );
                        _showToast(
                          '✓ Proposed status "$nextStatus" sent to Admin Orders queue!',
                        );
                        _fetchSellerPortalData();
                      },
                    ),
                  ],
                ),
              );
            }),
        ],
      );
    }

    // ==================== TAB 4: VERIFIED CUSTOMER RATINGS & REVIEWS ====================
    if (_tab == 'ratings') {
      final revList = (_reviews['reviews'] as List?)
              ?.map((e) => Map<String, dynamic>.from(e as Map))
              .toList() ??
          [];
      return ListView(
        padding: const EdgeInsets.fromLTRB(16, 16, 16, 110),
        children: [
          const Text(
            'Verified Customer Ratings & Reviews',
            style: TextStyle(
              fontSize: 20,
              fontWeight: FontWeight.w900,
              color: KijaniColors.slate900,
            ),
          ),
          const SizedBox(height: 12),
          if (revList.isEmpty)
            Container(
              padding: const EdgeInsets.all(24),
              decoration: BoxDecoration(
                color: Colors.white,
                borderRadius: BorderRadius.circular(18),
                border: Border.all(color: KijaniColors.slate200),
              ),
              child: const Center(
                child: Text(
                  'No verified customer reviews yet.',
                  style: TextStyle(color: KijaniColors.slate500),
                ),
              ),
            )
          else
            ...revList.map(
              (r) => Container(
                margin: const EdgeInsets.only(bottom: 10),
                padding: const EdgeInsets.all(14),
                decoration: BoxDecoration(
                  color: Colors.white,
                  borderRadius: BorderRadius.circular(16),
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
                            (r['product_name'] ?? 'Product').toString(),
                            style: const TextStyle(
                              fontSize: 14,
                              fontWeight: FontWeight.w900,
                              color: KijaniColors.slate900,
                            ),
                          ),
                        ),
                        Container(
                          padding: const EdgeInsets.symmetric(
                            horizontal: 8,
                            vertical: 2,
                          ),
                          decoration: BoxDecoration(
                            color: const Color(0xFFFEF3C7),
                            borderRadius: BorderRadius.circular(999),
                          ),
                          child: Text(
                            '★ ${r['seller_rating'] ?? 5}/5',
                            style: const TextStyle(
                              fontSize: 11.5,
                              fontWeight: FontWeight.w900,
                              color: Color(0xFFB45309),
                            ),
                          ),
                        ),
                      ],
                    ),
                    const SizedBox(height: 6),
                    Text(
                      '"${r['comment'] ?? ''}" — ${r['user_name'] ?? 'Verified Buyer'}',
                      style: const TextStyle(
                        fontSize: 12.5,
                        color: KijaniColors.slate700,
                      ),
                    ),
                  ],
                ),
              ),
            ),
        ],
      );
    }

    // ==================== TAB 5: SELLER NOTIFICATIONS ====================
    if (_tab == 'notifications') {
      return ListView(
        padding: const EdgeInsets.fromLTRB(16, 16, 16, 110),
        children: [
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Expanded(
                child: Text(
                  'Seller Notifications (${_notifications.length})',
                  style: const TextStyle(
                    fontSize: 20,
                    fontWeight: FontWeight.w900,
                    color: KijaniColors.slate900,
                  ),
                ),
              ),
              TextButton(
                onPressed: () async {
                  await ApiClient.instance.dio.patch(
                    ApiEndpoints.sellerMarkAllNotificationsRead,
                    options: _sellerOpts,
                  );
                  _fetchSellerPortalData();
                },
                child: const Text('Mark All Read'),
              ),
            ],
          ),
          const SizedBox(height: 8),
          ..._notifications.map(
            (n) => Container(
              margin: const EdgeInsets.only(bottom: 10),
              padding: const EdgeInsets.all(14),
              decoration: BoxDecoration(
                color: Colors.white,
                borderRadius: BorderRadius.circular(16),
                border: Border.all(color: KijaniColors.slate200),
              ),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    (n['title'] ?? '').toString(),
                    style: const TextStyle(
                      fontSize: 14,
                      fontWeight: FontWeight.w900,
                      color: KijaniColors.slate900,
                    ),
                  ),
                  const SizedBox(height: 4),
                  Text(
                    (n['message'] ?? '').toString(),
                    style: const TextStyle(
                      fontSize: 12.5,
                      color: KijaniColors.slate700,
                    ),
                  ),
                ],
              ),
            ),
          ),
        ],
      );
    }

    // ==================== DEFAULT TAB 1: EARNINGS & STORE OVERVIEW (WITH PRODUCT THUMBNAILS) ====================
    final kpis = _overview['kpis'] is Map
        ? Map<String, dynamic>.from(_overview['kpis'] as Map)
        : <String, dynamic>{};
    final storeName =
        (sp['store_name'] ?? '${sellerSession.fullName} Store').toString();

    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 16, 16, 110),
      children: [
        // Seller Store Identity Hero Card
        Container(
          padding: const EdgeInsets.all(18),
          decoration: BoxDecoration(
            gradient: const LinearGradient(
              colors: [Color(0xFF0F172A), Color(0xFF064E3B), Color(0xFF047857)],
              begin: Alignment.topLeft,
              end: Alignment.bottomRight,
            ),
            borderRadius: BorderRadius.circular(22),
          ),
          child: Row(
            children: [
              KijaniAvatar(
                avatarUrl: sellerSession.user['avatar']?.toString(),
                fallbackName: storeName,
                radius: 26,
              ),
              const SizedBox(width: 14),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      storeName,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: const TextStyle(
                        color: Colors.white,
                        fontSize: 18,
                        fontWeight: FontWeight.w900,
                      ),
                    ),
                    const SizedBox(height: 3),
                    Text(
                      '${sp['business_location'] ?? 'Nairobi, Kenya'} • ${sp['category_focus'] ?? 'Farm Fresh Groceries'}',
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: TextStyle(
                        color: Colors.white.withValues(alpha: 0.8),
                        fontSize: 12,
                        fontWeight: FontWeight.w600,
                      ),
                    ),
                  ],
                ),
              ),
              ElevatedButton.icon(
                style: ElevatedButton.styleFrom(
                  backgroundColor: Colors.white,
                  foregroundColor: KijaniColors.emeraldDark,
                  elevation: 0,
                  shape: RoundedRectangleBorder(
                    borderRadius: BorderRadius.circular(999),
                  ),
                ),
                onPressed: () {
                  setState(() => _tab = 'products');
                  _openEditSellerProduct(null);
                },
                icon: const Icon(Icons.add, size: 15),
                label: const Text(
                  'Add Item',
                  style: TextStyle(fontSize: 12, fontWeight: FontWeight.w900),
                ),
              ),
            ],
          ),
        ),
        const SizedBox(height: 14),

        GridView.count(
          crossAxisCount: 2,
          shrinkWrap: true,
          physics: const NeverScrollableScrollPhysics(),
          mainAxisSpacing: 10,
          crossAxisSpacing: 10,
          childAspectRatio: 1.5,
          children: [
            _buildSellerKpi(
              'NET EARNINGS',
              '${PricingUtils.formatKES(kpis['net_earnings'] as num?)} KES',
            ),
            _buildSellerKpi(
              'UNITS SOLD',
              '${kpis['total_units_sold'] ?? 0}',
            ),
            _buildSellerKpi(
              'ACTIVE PRODUCTS',
              '${_myProducts.length}',
            ),
            _buildSellerKpi(
              'STORE RATING',
              '★ ${kpis['avg_seller_rating'] ?? '4.9'}',
            ),
          ],
        ),

        // Seller Catalog Preview with Product Images
        if (_myProducts.isNotEmpty) ...[
          const SizedBox(height: 18),
          Container(
            padding: const EdgeInsets.all(16),
            decoration: BoxDecoration(
              color: Colors.white,
              borderRadius: BorderRadius.circular(18),
              border: Border.all(color: KijaniColors.slate200),
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    const Expanded(
                      child: Text(
                        'Your Store Catalog',
                        style: TextStyle(
                          fontSize: 16,
                          fontWeight: FontWeight.w900,
                          color: KijaniColors.slate900,
                        ),
                      ),
                    ),
                    TextButton(
                      onPressed: () => setState(() => _tab = 'products'),
                      child: const Text('Manage All →'),
                    ),
                  ],
                ),
                const SizedBox(height: 6),
                ..._myProducts.take(4).map((p) {
                  final stock = (p['stock'] as num?)?.toInt() ?? 0;
                  return Container(
                    margin: const EdgeInsets.only(bottom: 8),
                    padding: const EdgeInsets.all(10),
                    decoration: BoxDecoration(
                      color: KijaniColors.slate50,
                      borderRadius: BorderRadius.circular(14),
                      border: Border.all(color: KijaniColors.slate200),
                    ),
                    child: Row(
                      children: [
                        KijaniSmartImage(
                          imageUrl: (p['image'] ?? '').toString(),
                          width: 48,
                          height: 48,
                          borderRadius: BorderRadius.circular(10),
                        ),
                        const SizedBox(width: 10),
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(
                                (p['name'] ?? '').toString(),
                                maxLines: 1,
                                overflow: TextOverflow.ellipsis,
                                style: const TextStyle(
                                  fontSize: 13.5,
                                  fontWeight: FontWeight.w800,
                                  color: KijaniColors.slate900,
                                ),
                              ),
                              Text(
                                '${PricingUtils.formatKES(PricingUtils.getEffectivePrice(p))} KES • $stock in stock',
                                style: const TextStyle(
                                  fontSize: 11.5,
                                  color: KijaniColors.emeraldDark,
                                  fontWeight: FontWeight.w700,
                                ),
                              ),
                            ],
                          ),
                        ),
                        IconActionButton(
                          icon: Icons.edit_outlined,
                          tooltip: 'Edit Product',
                          color: KijaniColors.emerald,
                          bgColor: KijaniColors.emeraldLight,
                          onPressed: () => _openEditSellerProduct(p),
                        ),
                      ],
                    ),
                  );
                }),
              ],
            ),
          ),
        ],
      ],
    );
  }

  Widget _buildSellerKpi(String label, String val) {
    return Container(
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: KijaniColors.slate200),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        mainAxisAlignment: MainAxisAlignment.center,
        children: [
          Text(
            label,
            style: const TextStyle(
              fontSize: 10,
              fontWeight: FontWeight.w800,
              color: KijaniColors.emerald,
            ),
          ),
          const SizedBox(height: 4),
          Text(
            val,
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
            style: const TextStyle(
              fontSize: 18,
              fontWeight: FontWeight.w900,
              color: KijaniColors.slate900,
            ),
          ),
        ],
      ),
    );
  }
}
