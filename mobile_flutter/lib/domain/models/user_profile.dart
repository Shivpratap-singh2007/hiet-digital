/// Supported institutional user roles matching the web ERP and Supabase schema.
enum UserRole {
  student,
  faculty,
  hod,
  warden,
  principal,
  managingDirector,
  security,
  staff;

  /// Parses a role string from Supabase `profiles.role` into a [UserRole].
  static UserRole fromRaw(String? rawRole) {
    switch ((rawRole ?? '').trim().toLowerCase()) {
      case 'teacher':
      case 'faculty':
        return UserRole.faculty;
      case 'hod':
        return UserRole.hod;
      case 'warden':
        return UserRole.warden;
      case 'admin':
      case 'principal':
        return UserRole.principal;
      case 'md':
      case 'managing_director':
        return UserRole.managingDirector;
      case 'security':
      case 'security_guard':
        return UserRole.security;
      case 'library_staff':
      case 'lab_staff':
      case 'it_staff':
      case 'technical_staff':
        return UserRole.staff;
      case 'student':
      default:
        return UserRole.student;
    }
  }

  /// Human-readable institutional label for display in navigation and badges.
  String get displayLabel {
    switch (this) {
      case UserRole.student:
        return 'Student';
      case UserRole.faculty:
        return 'Faculty Member';
      case UserRole.hod:
        return 'Head of Department';
      case UserRole.warden:
        return 'Hostel Warden';
      case UserRole.principal:
        return 'Principal / Admin';
      case UserRole.managingDirector:
        return 'Managing Director';
      case UserRole.security:
        return 'Campus Security';
      case UserRole.staff:
        return 'Operational Staff';
    }
  }
}

/// Authenticated member profile synced from Supabase `profiles`.
class UserProfile {
  /// Creates an immutable [UserProfile].
  const UserProfile({
    required this.id,
    required this.name,
    required this.email,
    required this.identifier,
    required this.role,
    this.department = 'CSE',
    this.semester,
    this.section,
    this.hostelBlock,
    this.studentId,
    this.teacherId,
  });

  /// Unique profile identifier.
  final String id;

  /// Full display name of the institutional member.
  final String name;

  /// Registered institutional or login email address.
  final String email;

  /// University roll number or faculty employee code.
  final String identifier;

  /// Primary operational [UserRole].
  final UserRole role;

  /// Academic department or branch code (e.g., `CSE`, `ECE`).
  final String department;

  /// Current semester number for students, or `null` for staff.
  final int? semester;

  /// Class section code for students, or `null` for staff.
  final String? section;

  /// Assigned hostel block if residential, or `null` for day scholars.
  final String? hostelBlock;

  /// Linked `students_master.id` UUID if the member is a student.
  final String? studentId;

  /// Linked `teachers_master.id` UUID if the member is faculty.
  final String? teacherId;

  /// Whether the student resides in a campus hostel.
  bool get isHosteler => hostelBlock != null && hostelBlock!.isNotEmpty;

  /// Constructs a [UserProfile] from a Supabase `profiles` JSON row.
  factory UserProfile.fromMap(Map<String, dynamic> map) {
    final student = map['students_master'] as Map<String, dynamic>?;
    return UserProfile(
      id: (map['id'] ?? '').toString(),
      name: (map['name'] ?? student?['name'] ?? 'HIET Member').toString(),
      email: (map['email'] ?? '').toString(),
      identifier:
          (student?['roll_no'] ?? map['faculty_id'] ?? map['email'] ?? '')
              .toString(),
      role: UserRole.fromRaw(map['role']?.toString()),
      department:
          (student?['branch'] ?? map['department'] ?? 'CSE').toString(),
      semester: student?['semester'] is int
          ? student!['semester'] as int
          : int.tryParse('${student?['semester'] ?? ''}'),
      section: student?['section']?.toString(),
      hostelBlock: student?['hostel_name']?.toString(),
      studentId: map['student_id']?.toString(),
      teacherId: map['teacher_id']?.toString(),
    );
  }
}

