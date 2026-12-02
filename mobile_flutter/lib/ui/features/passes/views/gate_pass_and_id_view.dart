import 'package:flutter/material.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:qr_flutter/qr_flutter.dart';
import 'package:shadcn_ui/shadcn_ui.dart';

import '../../../../core/theme/hiet_theme.dart';
import '../../auth/view_models/login_view_model.dart';
import '../../dashboard/view_models/campus_dashboard_view_model.dart';

/// Displays the member's verified institutional digital ID card and active gate passes.
class GatePassAndIdView extends StatelessWidget {
  /// Creates a [GatePassAndIdView].
  const GatePassAndIdView({
    required this.authViewModel,
    required this.dashboardViewModel,
    super.key,
  });

  /// Authentication ViewModel supplying member identity metadata.
  final LoginViewModel authViewModel;

  /// Dashboard ViewModel supplying active gate passes.
  final CampusDashboardViewModel dashboardViewModel;

  @override
  Widget build(BuildContext context) {
    final user = authViewModel.currentUser;
    if (user == null) return const SizedBox.shrink();

    final theme = ShadTheme.of(context);
    final idPayload = 'HIET-ID:${user.identifier}:${user.email}';

    return SingleChildScrollView(
      padding: const EdgeInsets.all(16),
      child: Center(
        child: ConstrainedBox(
          constraints: const BoxConstraints(maxWidth: 680),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: <Widget>[
              // Digital ID Card
              ShadCard(
                padding: const EdgeInsets.all(20),
                child: Column(
                  children: <Widget>[
                    Row(
                      mainAxisAlignment: MainAxisAlignment.spaceBetween,
                      children: <Widget>[
                        Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: <Widget>[
                            Text(
                              'VERIFIED INSTITUTIONAL ID',
                              style: theme.textTheme.muted.copyWith(
                                fontSize: 10,
                                fontWeight: FontWeight.w800,
                                letterSpacing: 1.0,
                              ),
                            ),
                            const SizedBox(height: 4),
                            Text(
                              user.name,
                              style: theme.textTheme.h3,
                            ),
                            Text(
                              '${user.role.displayLabel} • ${user.department}',
                              style: theme.textTheme.muted.copyWith(
                                fontSize: 12,
                              ),
                            ),
                          ],
                        ),
                        ShadBadge(
                          backgroundColor: HietTheme.primaryNavy,
                          foregroundColor: Colors.white,
                          child: Text(user.identifier),
                        ),
                      ],
                    ),
                    const SizedBox(height: 18),
                    Container(
                      padding: const EdgeInsets.all(14),
                      decoration: BoxDecoration(
                        color: HietTheme.workspaceSurface,
                        borderRadius: BorderRadius.circular(16),
                        border: Border.all(color: HietTheme.borderGrey),
                      ),
                      child: QrImageView(
                        data: idPayload,
                        size: 168,
                        backgroundColor: Colors.white,
                        eyeStyle: const QrEyeStyle(
                          eyeShape: QrEyeShape.square,
                          color: HietTheme.primaryNavy,
                        ),
                        dataModuleStyle: const QrDataModuleStyle(
                          dataModuleShape: QrDataModuleShape.square,
                          color: HietTheme.primaryNavy,
                        ),
                      ),
                    ),
                    const SizedBox(height: 12),
                    Text(
                      'HIET Group of Institutions • Shahpur (Kangra)',
                      style: theme.textTheme.muted.copyWith(fontSize: 11),
                    ),
                  ],
                ),
              ),
              const SizedBox(height: 18),

              // Active Gate Passes
              Text(
                'Active Gate & Hostel Outpasses',
                style: theme.textTheme.h3,
              ),
              const SizedBox(height: 10),
              ListenableBuilder(
                listenable: dashboardViewModel,
                builder: (BuildContext context, _) {
                  final passes =
                      dashboardViewModel.state.snapshot?.gatePasses ??
                          const [];
                  if (passes.isEmpty) {
                    return const ShadCard(
                      padding: EdgeInsets.all(18),
                      child: Text(
                        'No active gate passes or hostel outpasses found.',
                      ),
                    );
                  }

                  return Column(
                    children: passes
                        .map(
                          (pass) => Padding(
                            padding: const EdgeInsets.only(bottom: 12),
                            child: ShadCard(
                              padding: const EdgeInsets.all(16),
                              child: Row(
                                children: <Widget>[
                                  Container(
                                    width: 44,
                                    height: 44,
                                    decoration: BoxDecoration(
                                      color: const Color(0xFFEFF6FF),
                                      borderRadius: BorderRadius.circular(12),
                                    ),
                                    child: const Icon(
                                      LucideIcons.shieldCheck,
                                      color: HietTheme.primaryNavy,
                                    ),
                                  ),
                                  const SizedBox(width: 12),
                                  Expanded(
                                    child: Column(
                                      crossAxisAlignment:
                                          CrossAxisAlignment.start,
                                      children: <Widget>[
                                        Text(
                                          pass.destination,
                                          style:
                                              theme.textTheme.small.copyWith(
                                            fontWeight: FontWeight.w800,
                                            color: HietTheme.primaryNavy,
                                          ),
                                        ),
                                        Text(
                                          '${pass.requestedOutTime} → ${pass.expectedReturnTime}',
                                          style: theme.textTheme.muted.copyWith(
                                            fontSize: 11,
                                          ),
                                        ),
                                        const SizedBox(height: 4),
                                        Text(
                                          pass.verificationToken,
                                          style: theme.textTheme.muted.copyWith(
                                            fontSize: 10,
                                            fontFamily: 'monospace',
                                          ),
                                        ),
                                      ],
                                    ),
                                  ),
                                  ShadBadge(
                                    child: Text(pass.status.toUpperCase()),
                                  ),
                                ],
                              ),
                            ),
                          ),
                        )
                        .toList(growable: false),
                  );
                },
              ),
            ],
          ),
        ),
      ),
    );
  }
}

