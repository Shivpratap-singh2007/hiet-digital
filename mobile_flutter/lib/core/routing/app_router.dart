import 'package:flutter/widgets.dart';
import 'package:go_router/go_router.dart';

import '../../ui/core/widgets/adaptive_campus_shell.dart';
import '../../ui/features/attendance/views/attendance_scanner_view.dart';
import '../../ui/features/auth/view_models/login_view_model.dart';
import '../../ui/features/auth/views/login_view.dart';
import '../../ui/features/dashboard/view_models/campus_dashboard_view_model.dart';
import '../../ui/features/dashboard/views/campus_home_view.dart';
import '../../ui/features/passes/views/gate_pass_and_id_view.dart';

/// Builds the declarative [GoRouter] configuration for HIET Digital Campus.
GoRouter createAppRouter({
  required LoginViewModel authViewModel,
  required CampusDashboardViewModel dashboardViewModel,
}) {
  return GoRouter(
    initialLocation: '/home',
    refreshListenable: authViewModel,
    redirect: (BuildContext context, GoRouterState state) {
      final isLoggedIn = authViewModel.isAuthenticated;
      final isLoggingIn = state.matchedLocation == '/login';

      if (!isLoggedIn && !isLoggingIn) {
        return '/login';
      }
      if (isLoggedIn && isLoggingIn) {
        return '/home';
      }
      return null;
    },
    routes: <RouteBase>[
      GoRoute(
        path: '/login',
        builder: (BuildContext context, GoRouterState state) =>
            LoginView(viewModel: authViewModel),
      ),
      StatefulShellRoute.indexedStack(
        builder: (
          BuildContext context,
          GoRouterState state,
          StatefulNavigationShell navigationShell,
        ) {
          return AdaptiveCampusShell(
            navigationShell: navigationShell,
            authViewModel: authViewModel,
          );
        },
        branches: <StatefulShellBranch>[
          StatefulShellBranch(
            routes: <RouteBase>[
              GoRoute(
                path: '/home',
                builder: (BuildContext context, GoRouterState state) =>
                    CampusHomeView(
                  authViewModel: authViewModel,
                  dashboardViewModel: dashboardViewModel,
                ),
              ),
            ],
          ),
          StatefulShellBranch(
            routes: <RouteBase>[
              GoRoute(
                path: '/scan',
                builder: (BuildContext context, GoRouterState state) =>
                    AttendanceScannerView(
                  authViewModel: authViewModel,
                  dashboardViewModel: dashboardViewModel,
                ),
              ),
            ],
          ),
          StatefulShellBranch(
            routes: <RouteBase>[
              GoRoute(
                path: '/passes',
                builder: (BuildContext context, GoRouterState state) =>
                    GatePassAndIdView(
                  authViewModel: authViewModel,
                  dashboardViewModel: dashboardViewModel,
                ),
              ),
            ],
          ),
        ],
      ),
    ],
  );
}

