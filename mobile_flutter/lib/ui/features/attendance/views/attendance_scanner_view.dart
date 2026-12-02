import 'package:flutter/material.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:mobile_scanner/mobile_scanner.dart';
import 'package:shadcn_ui/shadcn_ui.dart';

import '../../../../core/theme/hiet_theme.dart';
import '../../../../domain/models/user_profile.dart';
import '../../auth/view_models/login_view_model.dart';
import '../../dashboard/view_models/campus_dashboard_view_model.dart';

/// Camera-based QR scanner view for classroom TOTP attendance and security gate verification.
class AttendanceScannerView extends StatefulWidget {
  /// Creates an [AttendanceScannerView].
  const AttendanceScannerView({
    required this.authViewModel,
    required this.dashboardViewModel,
    super.key,
  });

  /// Authentication ViewModel providing active [UserProfile] role context.
  final LoginViewModel authViewModel;

  /// Dashboard ViewModel executing Supabase RPC verification.
  final CampusDashboardViewModel dashboardViewModel;

  @override
  State<AttendanceScannerView> createState() => _AttendanceScannerViewState();
}

class _AttendanceScannerViewState extends State<AttendanceScannerView> {
  final TextEditingController _manualTokenController = TextEditingController();
  bool _hasScanned = false;

  @override
  void dispose() {
    _manualTokenController.dispose();
    super.dispose();
  }

  Future<void> _handlePayload(String payload) async {
    if (_hasScanned || payload.trim().isEmpty) return;
    setState(() => _hasScanned = true);

    final role = widget.authViewModel.currentUser?.role ?? UserRole.student;
    if (role == UserRole.security) {
      await widget.dashboardViewModel.verifyGatePass(payload);
    } else {
      await widget.dashboardViewModel.submitAttendanceQr(payload);
    }
  }

  @override
  Widget build(BuildContext context) {
    final role = widget.authViewModel.currentUser?.role ?? UserRole.student;
    final isSecurity = role == UserRole.security;
    final theme = ShadTheme.of(context);

    return SingleChildScrollView(
      padding: const EdgeInsets.all(16),
      child: Center(
        child: ConstrainedBox(
          constraints: const BoxConstraints(maxWidth: 640),
          child: ListenableBuilder(
            listenable: widget.dashboardViewModel,
            builder: (BuildContext context, _) {
              final state = widget.dashboardViewModel.state;

              return Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: <Widget>[
                  ShadCard(
                    padding: const EdgeInsets.all(18),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: <Widget>[
                        Row(
                          children: <Widget>[
                            const Icon(
                              LucideIcons.qrCode,
                              color: HietTheme.primaryNavy,
                            ),
                            const SizedBox(width: 10),
                            Expanded(
                              child: Text(
                                isSecurity
                                    ? 'Main Gate QR Pass Scanner'
                                    : 'Zero-Proxy TOTP Attendance Scanner',
                                style: theme.textTheme.h3,
                              ),
                            ),
                          ],
                        ),
                        const SizedBox(height: 6),
                        Text(
                          isSecurity
                              ? 'Point the camera at a student digital gate pass or hostel outpass QR code.'
                              : 'Scan your faculty member’s live rotating classroom QR code to record attendance.',
                          style: theme.textTheme.muted.copyWith(fontSize: 12),
                        ),
                        const SizedBox(height: 16),
                        ClipRRect(
                          borderRadius: BorderRadius.circular(16),
                          child: SizedBox(
                            height: 260,
                            child: MobileScanner(
                              onDetect: (BarcodeCapture capture) {
                                final code =
                                    capture.barcodes.firstOrNull?.rawValue;
                                if (code != null) {
                                  _handlePayload(code);
                                }
                              },
                            ),
                          ),
                        ),
                        const SizedBox(height: 14),
                        Row(
                          children: <Widget>[
                            Expanded(
                              child: ShadInput(
                                controller: _manualTokenController,
                                placeholder: Text(
                                  isSecurity
                                      ? 'Or enter Gate Pass Token...'
                                      : 'Or paste session:token payload...',
                                ),
                              ),
                            ),
                            const SizedBox(width: 10),
                            ShadButton(
                              onPressed: state.isLoading
                                  ? null
                                  : () async {
                                      setState(() => _hasScanned = false);
                                      await _handlePayload(
                                        _manualTokenController.text,
                                      );
                                    },
                              child: const Text('Verify'),
                            ),
                          ],
                        ),
                        if (_hasScanned) ...<Widget>[
                          const SizedBox(height: 10),
                          ShadButton.outline(
                            size: ShadButtonSize.sm,
                            onPressed: () =>
                                setState(() => _hasScanned = false),
                            child: const Text('Scan Another QR'),
                          ),
                        ],
                      ],
                    ),
                  ),
                  const SizedBox(height: 14),
                  if (state.scanResultMessage != null)
                    ShadAlert(
                      icon: const Icon(LucideIcons.circleCheck),
                      title: const Text('Verification Complete'),
                      description: Text(state.scanResultMessage!),
                    ),
                  if (state.errorMessage != null)
                    ShadAlert.destructive(
                      icon: const Icon(LucideIcons.circleAlert),
                      title: const Text('Verification Failed'),
                      description: Text(state.errorMessage!),
                    ),
                ],
              );
            },
          ),
        ),
      ),
    );
  }
}

