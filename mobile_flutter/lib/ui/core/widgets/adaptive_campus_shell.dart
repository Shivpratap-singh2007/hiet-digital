import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:shadcn_ui/shadcn_ui.dart';

import '../../../core/theme/hiet_theme.dart';
import '../../features/auth/view_models/login_view_model.dart';

/// Minimum width threshold for switching from mobile bottom navigation to a navigation rail.
const double largeScreenMinWidth = 600.0;

/// Adaptive navigation shell hosting nested `StatefulNavigationShell` branches.
class AdaptiveCampusShell extends StatelessWidget {
  /// Creates an [AdaptiveCampusShell].
  const AdaptiveCampusShell({
    required this.navigationShell,
    required this.authViewModel,
    super.key,
  });

  /// Active GoRouter nested shell controlling tab state.
  final StatefulNavigationShell navigationShell;

  /// Authentication ViewModel providing current user identity and sign-out action.
  final LoginViewModel authViewModel;

  static const List<({String label, IconData icon})> _destinations =
      <({String label, IconData icon})>[
    (label: 'Home', icon: LucideIcons.layoutDashboard),
    (label: 'QR Scan', icon: LucideIcons.qrCode),
    (label: 'ID & Pass', icon: LucideIcons.shieldCheck),
  ];

  @override
  Widget build(BuildContext context) {
    final user = authViewModel.currentUser;

    return LayoutBuilder(
      builder: (BuildContext context, BoxConstraints constraints) {
        final isWide = constraints.maxWidth > largeScreenMinWidth;

        return Scaffold(
          backgroundColor: HietTheme.workspaceSurface,
          appBar: AppBar(
            backgroundColor: Colors.white,
            surfaceTintColor: Colors.transparent,
            elevation: 0,
            bottom: PreferredSize(
              preferredSize: const Size.fromHeight(1),
              child: Container(height: 1, color: HietTheme.borderGrey),
            ),
            title: Row(
              children: <Widget>[
                Container(
                  width: 34,
                  height: 34,
                  decoration: BoxDecoration(
                    color: HietTheme.primaryNavy,
                    borderRadius: BorderRadius.circular(10),
                  ),
                  alignment: Alignment.center,
                  child: const Text(
                    'H',
                    style: TextStyle(
                      color: Colors.white,
                      fontWeight: FontWeight.w800,
                      fontSize: 15,
                    ),
                  ),
                ),
                const SizedBox(width: 10),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    mainAxisSize: MainAxisSize.min,
                    children: <Widget>[
                      const Text(
                        'HIET DIGITAL CAMPUS',
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: TextStyle(
                          fontSize: 13,
                          fontWeight: FontWeight.w800,
                          color: HietTheme.primaryNavy,
                          letterSpacing: -0.2,
                        ),
                      ),
                      Text(
                        user == null
                            ? 'Shahpur (H.P.)'
                            : '${user.role.displayLabel} • ${user.department}',
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: const TextStyle(
                          fontSize: 11,
                          fontWeight: FontWeight.w600,
                          color: HietTheme.mutedInk,
                        ),
                      ),
                    ],
                  ),
                ),
              ],
            ),
            actions: <Widget>[
              if (user != null)
                Padding(
                  padding: const EdgeInsets.only(right: 12),
                  child: ShadButton.ghost(
                    size: ShadButtonSize.sm,
                    onPressed: () async {
                      await authViewModel.signOut();
                    },
                    child: const Row(
                      mainAxisSize: MainAxisSize.min,
                      children: <Widget>[
                        Icon(LucideIcons.logOut, size: 15),
                        SizedBox(width: 6),
                        Text('Sign Out'),
                      ],
                    ),
                  ),
                ),
            ],
          ),
          body: isWide
              ? Row(
                  children: <Widget>[
                    NavigationRail(
                      backgroundColor: HietTheme.primaryNavy,
                      selectedIndex: navigationShell.currentIndex,
                      onDestinationSelected: (int index) =>
                          navigationShell.goBranch(
                        index,
                        initialLocation: index == navigationShell.currentIndex,
                      ),
                      labelType: NavigationRailLabelType.all,
                      selectedIconTheme:
                          const IconThemeData(color: HietTheme.primaryNavy),
                      unselectedIconTheme:
                          const IconThemeData(color: Colors.white70),
                      selectedLabelTextStyle: const TextStyle(
                        color: Colors.white,
                        fontWeight: FontWeight.w700,
                        fontSize: 11,
                      ),
                      unselectedLabelTextStyle: const TextStyle(
                        color: Colors.white70,
                        fontSize: 11,
                      ),
                      indicatorColor: Colors.white,
                      destinations: _destinations
                          .map(
                            (d) => NavigationRailDestination(
                              icon: Icon(d.icon),
                              label: Text(d.label),
                            ),
                          )
                          .toList(growable: false),
                    ),
                    const VerticalDivider(width: 1),
                    Expanded(child: navigationShell),
                  ],
                )
              : navigationShell,
          bottomNavigationBar: isWide
              ? null
              : NavigationBar(
                  backgroundColor: Colors.white,
                  indicatorColor: HietTheme.primaryNavy.withValues(alpha: 0.1),
                  selectedIndex: navigationShell.currentIndex,
                  onDestinationSelected: (int index) =>
                      navigationShell.goBranch(
                    index,
                    initialLocation: index == navigationShell.currentIndex,
                  ),
                  destinations: _destinations
                      .map(
                        (d) => NavigationDestination(
                          icon: Icon(d.icon, color: HietTheme.mutedInk),
                          selectedIcon:
                              Icon(d.icon, color: HietTheme.primaryNavy),
                          label: d.label,
                        ),
                      )
                      .toList(growable: false),
                ),
        );
      },
    );
  }
}

