import 'package:supabase_flutter/supabase_flutter.dart';

import '../../core/config/supabase_config.dart';

/// Stateless Supabase API client wrapper for authentication, attendance, and gate security.
class SupabaseCampusService {
  /// Creates a [SupabaseCampusService].
  SupabaseCampusService({SupabaseClient? client}) : _overrideClient = client;

  final SupabaseClient? _overrideClient;

  SupabaseClient? get _client {
    if (_overrideClient != null) return _overrideClient;
    if (!SupabaseConfig.isConfigured) return null;
    return Supabase.instance.client;
  }

  /// Resolves an identifier (roll number, employee code, or email) to a login email and authenticates.
  Future<Map<String, dynamic>> signInWithIdentifier({
    required String identifier,
    required String password,
  }) async {
    final client = _client;
    if (client == null) {
      throw StateError('Supabase client is not configured.');
    }

    var loginEmail = identifier.trim();
    if (!loginEmail.contains('@')) {
      final resolved = await client.rpc<dynamic>(
        'resolve_login_identifier',
        params: <String, dynamic>{'p_identifier': loginEmail},
      );
      if (resolved is String && resolved.contains('@')) {
        loginEmail = resolved;
      } else if (resolved is Map<String, dynamic> &&
          resolved['email'] != null) {
        loginEmail = resolved['email'].toString();
      }
    }

    final authResponse = await client.auth.signInWithPassword(
      email: loginEmail,
      password: password,
    );

    final user = authResponse.user;
    if (user == null) {
      throw const AuthException('Authentication failed. No active session.');
    }

    final profileRow = await client
        .from('profiles')
        .select('*, students_master(*)')
        .eq('auth_user_id', user.id)
        .maybeSingle();

    if (profileRow != null) {
      return profileRow;
    }

    return <String, dynamic>{
      'id': user.id,
      'email': user.email ?? loginEmail,
      'name': user.userMetadata?['name'] ?? 'HIET Member',
      'role': user.userMetadata?['role'] ?? 'student',
    };
  }

  /// Signs out the current Supabase session.
  Future<void> signOut() async {
    final client = _client;
    if (client != null) {
      await client.auth.signOut();
    }
  }

  /// Fetches recent attendance records for [studentId].
  Future<List<Map<String, dynamic>>> fetchAttendanceRecords(
    String studentId,
  ) async {
    final client = _client;
    if (client == null) return <Map<String, dynamic>>[];

    final rows = await client
        .from('attendance_logs')
        .select('id, verification_status, scanned_at')
        .eq('student_id', studentId)
        .order('scanned_at', ascending: false);
    return List<Map<String, dynamic>>.from(rows);
  }

  /// Submits a dynamic QR attendance scan via `rpc_verify_attendance_scan`.
  Future<Map<String, dynamic>> submitAttendanceScan({
    required String sessionId,
    required String token,
    double? latitude,
    double? longitude,
    String? deviceHash,
  }) async {
    final client = _client;
    if (client == null) {
      return <String, dynamic>{
        'success': true,
        'status': 'verified',
        'message': 'Demo mode: Lecture QR scan verified locally.',
      };
    }

    final result = await client.rpc<dynamic>(
      'rpc_verify_attendance_scan',
      params: <String, dynamic>{
        'p_session_id': sessionId,
        'p_token': token,
        if (latitude != null) 'p_latitude': latitude,
        if (longitude != null) 'p_longitude': longitude,
        if (deviceHash != null) 'p_device_hash': deviceHash,
      },
    );
    return Map<String, dynamic>.from(result as Map);
  }

  /// Verifies and logs a gate pass scan via `rpc_verify_gate_pass`.
  Future<Map<String, dynamic>> verifyGatePassScan({
    required String token,
    String gateName = 'Main Gate',
    String action = 'exit',
  }) async {
    final client = _client;
    if (client == null) {
      return <String, dynamic>{
        'is_valid': token.trim().length >= 6,
        'student_name': 'Aditya Nanda',
        'roll_number': 'HIET-CSE-2026-001',
        'department': 'CSE',
        'action': action,
        'gate_name': gateName,
      };
    }

    final result = await client.rpc<dynamic>(
      'rpc_verify_gate_pass',
      params: <String, dynamic>{
        'p_token': token,
        'p_gate_name': gateName,
        'p_action': action,
      },
    );
    return Map<String, dynamic>.from(result as Map);
  }

  /// Fetches active gate passes for [studentId].
  Future<List<Map<String, dynamic>>> fetchGatePasses(String studentId) async {
    final client = _client;
    if (client == null) return <Map<String, dynamic>>[];

    final rows = await client
        .from('gate_passes')
        .select()
        .eq('student_id', studentId)
        .order('created_at', ascending: false);
    return List<Map<String, dynamic>>.from(rows);
  }

  /// Fetches recent official campus notices.
  Future<List<Map<String, dynamic>>> fetchNotices() async {
    final client = _client;
    if (client == null) return <Map<String, dynamic>>[];

    final rows = await client
        .from('notices')
        .select()
        .order('created_at', ascending: false)
        .limit(15);
    return List<Map<String, dynamic>>.from(rows);
  }
}

