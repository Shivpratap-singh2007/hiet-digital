import '../../core/config/supabase_config.dart';
import '../../domain/models/user_profile.dart';
import '../services/supabase_campus_service.dart';

/// Repository managing authenticated [UserProfile] state and demo persona fallback.
class AuthRepository {
  /// Creates an [AuthRepository] backed by [SupabaseCampusService].
  AuthRepository({required SupabaseCampusService service}) : _service = service;

  final SupabaseCampusService _service;
  UserProfile? _currentUser;

  /// Currently authenticated user profile, or `null` if signed out.
  UserProfile? get currentUser => _currentUser;

  /// Built-in demo personas aligned with `docs/demo-accounts.md` for local preview.
  static const List<UserProfile> demoPersonas = <UserProfile>[
    UserProfile(
      id: 'demo-std-cse-01',
      name: 'Aditya Nanda',
      email: 'student.cse01@hiet.demo',
      identifier: 'HIET-CSE-2026-001',
      role: UserRole.student,
      department: 'CSE',
      semester: 1,
      section: 'A',
      hostelBlock: 'Boys Hostel Block B',
      studentId: 'std-cse-001',
    ),
    UserProfile(
      id: 'demo-fac-cse-01',
      name: 'Dr. Anuj Sharma',
      email: 'anuj.sharma@hiet.demo',
      identifier: 'HIET-FAC-CSE-001',
      role: UserRole.hod,
      department: 'CSE',
      teacherId: 'tch-cse-001',
    ),
    UserProfile(
      id: 'demo-sec-01',
      name: 'Ramesh Thakur',
      email: 'security@hiet.demo',
      identifier: 'HIET-SEC-001',
      role: UserRole.security,
      department: 'Campus Security & Gate',
    ),
  ];

  /// Authenticates using [identifier] and [password] against Supabase or demo personas.
  Future<UserProfile> signIn({
    required String identifier,
    required String password,
  }) async {
    final cleanId = identifier.trim();
    if (cleanId.isEmpty || password.isEmpty) {
      throw ArgumentError('Identifier and password must not be empty.');
    }

    if (SupabaseConfig.isConfigured) {
      final profileRow = await _service.signInWithIdentifier(
        identifier: cleanId,
        password: password,
      );
      _currentUser = UserProfile.fromMap(profileRow);
      return _currentUser!;
    }

    if (!SupabaseConfig.enableDemoMode) {
      throw StateError(
        'Supabase is not configured and demo mode is disabled.',
      );
    }

    final normalized = cleanId.toLowerCase();
    final matched = demoPersonas.where(
      (p) =>
          p.email.toLowerCase() == normalized ||
          p.identifier.toLowerCase() == normalized,
    );

    if (matched.isEmpty || password != 'Hiet@12345') {
      throw StateError(
        'Invalid demo credentials. Use e.g. student.cse01@hiet.demo / Hiet@12345.',
      );
    }

    _currentUser = matched.first;
    return _currentUser!;
  }

  /// Signs in directly as one of the [demoPersonas] when demo mode is enabled.
  UserProfile signInAsDemoPersona(UserProfile persona) {
    if (!SupabaseConfig.enableDemoMode) {
      throw StateError('Demo login is disabled in this build.');
    }
    _currentUser = persona;
    return persona;
  }

  /// Clears the active session and signs out of Supabase.
  Future<void> signOut() async {
    await _service.signOut();
    _currentUser = null;
  }
}

