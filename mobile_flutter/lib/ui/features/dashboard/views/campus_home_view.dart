import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:shadcn_ui/shadcn_ui.dart';

import '../../../../core/theme/hiet_theme.dart';
import '../../../../domain/models/user_profile.dart';
import '../../../core/widgets/stat_summary_card.dart';
import '../view_models/campus_dashboard_view_model.dart';
import '../../auth/view_models/login_view_model.dart';

/// Main dashboard screen adapting to student, faculty, and security roles.
class CampusHomeView extends StatefulWidget {
  /// Creates a [CampusHomeView].
  const CampusHomeView({
    required this.authViewModel,
    required this.dashboardViewModel,
    super.key,
  });

  /// Authentication ViewModel supplying the signed-in [UserProfile].
  final LoginViewModel authViewModel;

  /// Dashboard ViewModel fetching attendance, gate passes, and notices.
  final CampusDashboardViewModel dashboardViewModel;

  @override
  State<CampusHomeView> createState() => _CampusHomeViewState();
}

class _CampusHomeViewState extends State<CampusHomeView> {
  @override
  void initState() {
    super.initState();
    final user = widget.authViewModel.currentUser;
    if (user != null) {
      WidgetsBinding.instance.addPostFrameCallback((_) {
        widget.dashboardViewModel.loadForUser(user);
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    final user = widget.authViewModel.currentUser;
    if (user == null) return const SizedBox.shrink();

    final theme = ShadTheme.of(context);

    return RefreshIndicator(
      color: HietTheme.primaryNavy,
      onRefresh: () => widget.dashboardViewModel.loadForUser(user),
      child: SingleChildScrollView(
        physics: const AlwaysScrollableScrollPhysics(),
        padding: const EdgeInsets.all(16),
        child: Center(
          child: ConstrainedBox(
            constraints: const BoxConstraints(maxWidth: 960),
            child: ListenableBuilder(
              listenable: widget.dashboardViewModel,
              builder: (BuildContext context, _) {
                final state = widget.dashboardViewModel.state;
                final snapshot = state.snapshot;

                return Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: <Widget>[
                    // Institutional Navy Welcome Card
                    Container(
                      padding: const EdgeInsets.all(20),
                      decoration: BoxDecoration(
                        gradient: const LinearGradient(
                          colors: <Color>[
                            HietTheme.primaryNavy,
                            HietTheme.secondaryNavy,
                          ],
                          begin: Alignment.topLeft,
                          end: Alignment.bottomRight,
                        ),
                        borderRadius: BorderRadius.circular(18),
                      ),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: <Widget>[
                          ShadBadge(
                            backgroundColor: Colors.white.withValues(alpha: 0.16),
                            foregroundColor: Colors.white,
                            child: Text(user.role.displayLabel.toUpperCase()),
                          ),
                          const SizedBox(height: 10),
                          Text(
                            'Welcome back, ${user.name}',
                            style: theme.textTheme.h2.copyWith(
                              color: Colors.white,
                            ),
                          ),
                          const SizedBox(height: 4),
                          Text(
                            '${user.identifier} • ${user.department}'
                            '${user.semester != null ? ' • Sem ${user.semester}' : ''}',
                            style: theme.textTheme.muted.copyWith(
                              color: Colors.white70,
                              fontSize: 12,
                            ),
                          ),
                        ],
                      ),
                    ),
                    const SizedBox(height: 16),

                    if (snapshot != null &&
                        user.role == UserRole.student &&
                        snapshot.attendance.isBelowThreshold) ...<Widget>[
                      ShadAlert.destructive(
                        icon: const Icon(LucideIcons.triangleAlert),
                        title: const Text('Statutory Attendance Warning'),
                        description: Text(
                          'Attendance is ${snapshot.attendance.percentage}% — below the mandatory 75% HPTU exam threshold.',
                        ),
                      ),
                      const SizedBox(height: 16),
                    ],

                    // Responsive Stat Grid
                    LayoutBuilder(
                      builder: (
                        BuildContext context,
                        BoxConstraints boxConstraints,
                      ) {
                        final crossAxisCount =
                            boxConstraints.maxWidth > 680 ? 4 : 2;
                        return GridView.count(
                          crossAxisCount: crossAxisCount,
                          shrinkWrap: true,
                          physics: const NeverScrollableScrollPhysics(),
                          mainAxisSpacing: 12,
                          crossAxisSpacing: 12,
                          childAspectRatio: 1.32,
                          children: <Widget>[
                            StatSummaryCard(
                              label: 'Attendance',
                              value: snapshot != null
                                  ? '${snapshot.attendance.percentage}%'
                                  : '--',
                              icon: LucideIcons.calendarCheck,
                              badgeText: snapshot != null &&
                                      snapshot.attendance.isBelowThreshold
                                  ? '<75%'
                                  : 'Eligible',
                              isWarning: snapshot != null &&
                                  snapshot.attendance.isBelowThreshold,
                              subtext: snapshot != null
                                  ? '${snapshot.attendance.attendedLectures}/${snapshot.attendance.totalLectures} lectures'
                                  : 'Loading records...',
                              onTap: () => context.go('/scan'),
                            ),
                            StatSummaryCard(
                              label: 'Academic Standing',
                              value: snapshot?.cgpaDisplay ?? '--',
                              icon: LucideIcons.graduationCap,
                              subtext: 'HPTU Cumulative Index',
                            ),
                            StatSummaryCard(
                              label: 'Gate & Outpass',
                              value: '${snapshot?.gatePasses.length ?? 0}',
                              icon: LucideIcons.shieldCheck,
                              subtext: 'Active QR movement passes',
                              onTap: () => context.go('/passes'),
                            ),
                            StatSummaryCard(
                              label: 'Circulars',
                              value: '${snapshot?.notices.length ?? 0}',
                              icon: LucideIcons.bell,
                              subtext: 'Official campus notices',
                            ),
                          ],
                        );
                      },
                    ),
                    const SizedBox(height: 20),

                    // Quick Actions Row
                    Row(
                      children: <Widget>[
                        Expanded(
                          child: ShadButton(
                            onPressed: () => context.go('/scan'),
                            child: Row(
                              mainAxisAlignment: MainAxisAlignment.center,
                              children: <Widget>[
                                const Icon(LucideIcons.qrCode, size: 16),
                                const SizedBox(width: 8),
                                Text(
                                  user.role == UserRole.security
                                      ? 'Scan Gate QR'
                                      : 'Scan Attendance QR',
                                ),
                              ],
                            ),
                          ),
                        ),
                        const SizedBox(width: 12),
                        Expanded(
                          child: ShadButton.outline(
                            onPressed: () => context.go('/passes'),
                            child: const Row(
                              mainAxisAlignment: MainAxisAlignment.center,
                              children: <Widget>[
                                Icon(LucideIcons.idCard, size: 16),
                                SizedBox(width: 8),
                                Text('Digital ID & Pass'),
                              ],
                            ),
                          ),
                        ),
                      ],
                    ),
                    const SizedBox(height: 20),

                    // Official Circulars List
                    Text(
                      'Official Campus Bulletins',
                      style: theme.textTheme.h3,
                    ),
                    const SizedBox(height: 10),
                    if (state.isLoading && snapshot == null)
                      const Center(
                        child: Padding(
                          padding: EdgeInsets.all(24),
                          child: CircularProgressIndicator(
                            color: HietTheme.primaryNavy,
                          ),
                        ),
                      )
                    else if (snapshot == null || snapshot.notices.isEmpty)
                      const ShadCard(
                        padding: EdgeInsets.all(20),
                        child: Text('No official circulars posted yet.'),
                      )
                    else
                      ...snapshot.notices.map(
                        (notice) => Padding(
                          padding: const EdgeInsets.only(bottom: 10),
                          child: ShadCard(
                            padding: const EdgeInsets.all(16),
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: <Widget>[
                                Row(
                                  children: <Widget>[
                                    Expanded(
                                      child: Text(
                                        notice.title,
                                        style: theme.textTheme.small.copyWith(
                                          fontWeight: FontWeight.w800,
                                          color: HietTheme.primaryNavy,
                                        ),
                                      ),
                                    ),
                                    const SizedBox(width: 8),
                                    ShadBadge.outline(
                                      child: Text(notice.priority),
                                    ),
                                  ],
                                ),
                                const SizedBox(height: 6),
                                Text(
                                  notice.content,
                                  style: theme.textTheme.muted.copyWith(
                                    fontSize: 12,
                                  ),
                                ),
                                const SizedBox(height: 8),
                                Text(
                                  notice.createdAt,
                                  style: theme.textTheme.muted.copyWith(
                                    fontSize: 10,
                                    fontWeight: FontWeight.w600,
                                  ),
                                ),
                              ],
                            ),
                          ),
                        ),
                      ),
                  ],
                );
              },
            ),
          ),
        ),
      ),
    );
  }
}

