import 'package:flutter_test/flutter_test.dart';
import 'package:hiet_digital_campus/data/repositories/auth_repository.dart';
import 'package:hiet_digital_campus/data/repositories/campus_repository.dart';
import 'package:hiet_digital_campus/data/services/supabase_campus_service.dart';
import 'package:hiet_digital_campus/domain/models/campus_models.dart';
import 'package:hiet_digital_campus/domain/models/user_profile.dart';
import 'package:hiet_digital_campus/ui/features/auth/view_models/login_view_model.dart';
import 'package:hiet_digital_campus/ui/features/dashboard/view_models/campus_dashboard_view_model.dart';

void main() {
  group('UserProfile & Role Mapping', () {
    test('maps teacher and security role aliases accurately', () {
      expect(UserRole.fromRaw('teacher'), UserRole.faculty);
      expect(UserRole.fromRaw('security_guard'), UserRole.security);
      expect(UserRole.fromRaw('managing_director'), UserRole.managingDirector);
      expect(UserRole.fromRaw('hod'), UserRole.hod);
    });

    test('hydrates UserProfile from Supabase profiles row', () {
      final profile = UserProfile.fromMap(<String, dynamic>{
        'id': 'u-1',
        'name': 'Aditya Nanda',
        'email': 'student.cse01@hiet.demo',
        'role': 'student',
        'student_id': 'std-cse-001',
        'students_master': <String, dynamic>{
          'roll_no': 'HIET-CSE-2026-001',
          'branch': 'CSE',
          'semester': 1,
          'section': 'A',
          'hostel_name': 'Boys Hostel Block B',
        },
      });

      expect(profile.identifier, 'HIET-CSE-2026-001');
      expect(profile.isHosteler, isTrue);
      expect(profile.semester, 1);
    });
  });

  group('LoginViewModel & CampusDashboardViewModel', () {
    late AuthRepository authRepository;
    late CampusRepository campusRepository;
    late LoginViewModel loginViewModel;
    late CampusDashboardViewModel dashboardViewModel;

    setUp(() {
      final service = SupabaseCampusService();
      authRepository = AuthRepository(service: service);
      campusRepository = CampusRepository(service: service);
      loginViewModel = LoginViewModel(repository: authRepository);
      dashboardViewModel =
          CampusDashboardViewModel(repository: campusRepository);
    });

    test('authenticates with demo persona and loads dashboard snapshot',
        () async {
      final ok = await loginViewModel.signIn(
        identifier: 'student.cse01@hiet.demo',
        password: 'Hiet@12345',
      );

      expect(ok, isTrue);
      expect(loginViewModel.isAuthenticated, isTrue);
      expect(loginViewModel.currentUser?.name, 'Aditya Nanda');

      await dashboardViewModel.loadForUser(loginViewModel.currentUser!);
      final snapshot = dashboardViewModel.state.snapshot;
      expect(snapshot, isNotNull);
      expect(snapshot!.notices, isNotEmpty);
      expect(snapshot.gatePasses, isNotEmpty);
    });

    test('rejects invalid demo password cleanly', () async {
      final ok = await loginViewModel.signIn(
        identifier: 'student.cse01@hiet.demo',
        password: 'WrongPassword',
      );

      expect(ok, isFalse);
      expect(loginViewModel.isAuthenticated, isFalse);
      expect(loginViewModel.state.errorMessage, isNotNull);
    });

    test('flags attendance below 75% threshold', () {
      const summary = AttendanceSummary(
        totalLectures: 20,
        attendedLectures: 14,
        percentage: 70.0,
      );
      expect(summary.isBelowThreshold, isTrue);
    });
  });
}

