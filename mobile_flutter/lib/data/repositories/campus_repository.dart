import '../../core/config/supabase_config.dart';
import '../../domain/models/campus_models.dart';
import '../../domain/models/user_profile.dart';
import '../services/supabase_campus_service.dart';

/// Repository transforming raw Supabase rows into clean campus domain models.
class CampusRepository {
  /// Creates a [CampusRepository] backed by [SupabaseCampusService].
  CampusRepository({required SupabaseCampusService service})
      : _service = service;

  final SupabaseCampusService _service;

  /// Loads the dashboard snapshot for [user], falling back cleanly in demo mode.
  Future<CampusDashboardSnapshot> loadDashboard(UserProfile user) async {
    if (!SupabaseConfig.isConfigured) {
      return _buildDemoSnapshot(user);
    }

    try {
      final studentId = user.studentId ?? user.id;
      final results = await Future.wait<List<Map<String, dynamic>>>(<
          Future<List<Map<String, dynamic>>>
      >[
        _service.fetchAttendanceRecords(studentId),
        _service.fetchGatePasses(studentId),
        _service.fetchNotices(),
      ]);

      final attendanceRows = results[0];
      final total = attendanceRows.length;
      final attended = attendanceRows
          .where((r) => r['verification_status'] == 'verified')
          .length;
      final pct = total > 0 ? (attended / total) * 100.0 : 100.0;

      return CampusDashboardSnapshot(
        attendance: AttendanceSummary(
          totalLectures: total,
          attendedLectures: attended,
          percentage: double.parse(pct.toStringAsFixed(1)),
        ),
        gatePasses: results[1]
            .map((row) => GatePassItem.fromMap(row))
            .toList(growable: false),
        notices: results[2]
            .map((row) => NoticeItem.fromMap(row))
            .toList(growable: false),
        cgpaDisplay: '8.24 CGPA',
      );
    } catch (_) {
      if (SupabaseConfig.enableDemoMode) {
        return _buildDemoSnapshot(user);
      }
      rethrow;
    }
  }

  /// Submits a dynamic QR attendance scan and returns the server verification message.
  Future<String> verifyAttendanceQr({required String rawQrPayload}) async {
    final parts = rawQrPayload.trim().split(':');
    final sessionId = parts.length >= 2 ? parts[0] : rawQrPayload.trim();
    final token = parts.length >= 2 ? parts[1] : rawQrPayload.trim();

    final response = await _service.submitAttendanceScan(
      sessionId: sessionId,
      token: token,
    );

    if (response['success'] == true) {
      return (response['message'] ?? 'Attendance verified successfully.')
          .toString();
    }
    throw StateError(
      (response['error'] ?? 'Unable to verify attendance QR code.').toString(),
    );
  }

  /// Verifies a student gate pass or hostel outpass QR code for campus security.
  Future<Map<String, dynamic>> verifyGatePassQr({
    required String token,
    String gateName = 'Main Gate',
    String action = 'exit',
  }) {
    return _service.verifyGatePassScan(
      token: token,
      gateName: gateName,
      action: action,
    );
  }

  CampusDashboardSnapshot _buildDemoSnapshot(UserProfile user) {
    return CampusDashboardSnapshot(
      attendance: const AttendanceSummary(
        totalLectures: 44,
        attendedLectures: 36,
        percentage: 82.0,
      ),
      gatePasses: <GatePassItem>[
        GatePassItem(
          id: 'gp-demo-01',
          destination: 'Shahpur Market',
          reason: 'Academic stationery & project printouts',
          status: 'approved',
          verificationToken: 'HIET-GP-${user.identifier}-2026',
          requestedOutTime: 'Today, 02:30 PM',
          expectedReturnTime: 'Today, 05:30 PM',
          studentName: user.name,
          rollNumber: user.identifier,
        ),
      ],
      notices: const <NoticeItem>[
        NoticeItem(
          id: 'notice-01',
          title: 'HPTU End-Semester Examination & No-Dues Schedule',
          content:
              'All B.Tech students must complete 5-department digital clearance before downloading their QR-verified Hall Ticket.',
          priority: 'Important',
          createdAt: 'Today • Academic Cell',
        ),
        NoticeItem(
          id: 'notice-02',
          title: 'Anti-Proxy TOTP QR Attendance Policy',
          content:
              'Classroom QR codes rotate every 5 seconds with geofence validation. Keep location permissions enabled during lectures.',
          priority: 'Normal',
          createdAt: 'Yesterday • Dean Academics',
        ),
      ],
      cgpaDisplay: '8.24 CGPA',
    );
  }
}

