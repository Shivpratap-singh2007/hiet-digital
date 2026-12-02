import 'package:flutter/material.dart';
import 'package:shadcn_ui/shadcn_ui.dart';
import 'package:supabase_flutter/supabase_flutter.dart';

import 'core/config/supabase_config.dart';
import 'core/routing/app_router.dart';
import 'core/theme/hiet_theme.dart';
import 'data/repositories/auth_repository.dart';
import 'data/repositories/campus_repository.dart';
import 'data/services/supabase_campus_service.dart';
import 'ui/features/auth/view_models/login_view_model.dart';
import 'ui/features/dashboard/view_models/campus_dashboard_view_model.dart';

/// Application entrypoint initializing Supabase and `shadcn_ui` routing.
Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();

  if (SupabaseConfig.isConfigured) {
    await Supabase.initialize(
      url: SupabaseConfig.url,
      anonKey: SupabaseConfig.anonKey,
    );
  }

  final campusService = SupabaseCampusService();
  final authRepository = AuthRepository(service: campusService);
  final campusRepository = CampusRepository(service: campusService);

  final authViewModel = LoginViewModel(repository: authRepository);
  final dashboardViewModel =
      CampusDashboardViewModel(repository: campusRepository);

  runApp(
    HietDigitalCampusApp(
      authViewModel: authViewModel,
      dashboardViewModel: dashboardViewModel,
    ),
  );
}

/// Root widget configuring `ShadApp.router` with HIET institutional theming.
class HietDigitalCampusApp extends StatefulWidget {
  /// Creates a [HietDigitalCampusApp].
  const HietDigitalCampusApp({
    required this.authViewModel,
    required this.dashboardViewModel,
    super.key,
  });

  /// Shared authentication ViewModel for route protection.
  final LoginViewModel authViewModel;

  /// Shared dashboard ViewModel for campus metrics and QR verification.
  final CampusDashboardViewModel dashboardViewModel;

  @override
  State<HietDigitalCampusApp> createState() => _HietDigitalCampusAppState();
}

class _HietDigitalCampusAppState extends State<HietDigitalCampusApp> {
  late final _router = createAppRouter(
    authViewModel: widget.authViewModel,
    dashboardViewModel: widget.dashboardViewModel,
  );

  @override
  Widget build(BuildContext context) {
    return ShadApp.router(
      title: 'HIET Digital Campus',
      debugShowCheckedModeBanner: false,
      theme: HietTheme.lightTheme(),
      routerConfig: _router,
    );
  }
}
