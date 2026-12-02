/// Aggregated attendance metrics for a student across registered courses.
class AttendanceSummary {
  /// Creates an [AttendanceSummary].
  const AttendanceSummary({
    required this.totalLectures,
    required this.attendedLectures,
    required this.percentage,
  });

  /// Total recorded lecture sessions.
  final int totalLectures;

  /// Total lectures attended (`Present` or weighted `Late`).
  final int attendedLectures;

  /// Overall attendance percentage (`0`–`100`).
  final double percentage;

  /// Whether attendance is below the statutory 75% HPTU threshold.
  bool get isBelowThreshold => totalLectures > 0 && percentage < 75.0;
}

/// Digital gate pass or hostel outpass record synchronized with Supabase.
class GatePassItem {
  /// Creates a [GatePassItem].
  const GatePassItem({
    required this.id,
    required this.destination,
    required this.reason,
    required this.status,
    required this.verificationToken,
    required this.requestedOutTime,
    required this.expectedReturnTime,
    this.isHostelOutpass = false,
    this.studentName,
    this.rollNumber,
  });

  /// Unique pass UUID.
  final String id;

  /// Stated destination outside campus.
  final String destination;

  /// Purpose or reason for exit.
  final String reason;

  /// Workflow status (`requested`, `approved`, `checked_out`, `returned`, `rejected`).
  final String status;

  /// Cryptographic token encoded inside the gate QR code.
  final String verificationToken;

  /// Scheduled exit timestamp string.
  final String requestedOutTime;

  /// Expected return timestamp string.
  final String expectedReturnTime;

  /// Whether this record originates from `hostel_outpasses`.
  final bool isHostelOutpass;

  /// Optional student full name (populated for guard/warden scan lookups).
  final String? studentName;

  /// Optional student roll number (populated for guard/warden scan lookups).
  final String? rollNumber;

  /// Builds a [GatePassItem] from a Supabase `gate_passes` or `hostel_outpasses` map.
  factory GatePassItem.fromMap(
    Map<String, dynamic> map, {
    bool isHostelOutpass = false,
  }) {
    return GatePassItem(
      id: (map['id'] ?? '').toString(),
      destination: (map['destination'] ?? 'Campus Transit').toString(),
      reason: (map['reason'] ?? '').toString(),
      status: (map['status'] ?? 'pending').toString(),
      verificationToken: (map['verification_token'] ?? '').toString(),
      requestedOutTime:
          (map['requested_out_time'] ?? map['departure_date'] ?? '').toString(),
      expectedReturnTime:
          (map['expected_return_time'] ?? map['expected_return_date'] ?? '')
              .toString(),
      isHostelOutpass: isHostelOutpass,
      studentName: map['student_name']?.toString(),
      rollNumber: map['roll_number']?.toString(),
    );
  }
}

/// Institutional notice or academic circular item.
class NoticeItem {
  /// Creates a [NoticeItem].
  const NoticeItem({
    required this.id,
    required this.title,
    required this.content,
    required this.priority,
    required this.createdAt,
  });

  /// Unique notice identifier.
  final String id;

  /// Notice headline.
  final String title;

  /// Circular body text.
  final String content;

  /// Priority level (`Normal`, `Important`, `Urgent`).
  final String priority;

  /// Creation timestamp ISO string.
  final String createdAt;

  /// Builds a [NoticeItem] from a Supabase `notices` map.
  factory NoticeItem.fromMap(Map<String, dynamic> map) {
    return NoticeItem(
      id: (map['id'] ?? '').toString(),
      title: (map['title'] ?? 'Official Circular').toString(),
      content: (map['content'] ?? '').toString(),
      priority: (map['priority'] ?? 'Normal').toString(),
      createdAt: (map['created_at'] ?? '').toString(),
    );
  }
}

/// Structured campus dashboard snapshot returned by `CampusRepository`.
class CampusDashboardSnapshot {
  /// Creates a [CampusDashboardSnapshot].
  const CampusDashboardSnapshot({
    required this.attendance,
    required this.gatePasses,
    required this.notices,
    required this.cgpaDisplay,
  });

  /// Student attendance summary metrics.
  final AttendanceSummary attendance;

  /// Recent gate passes and hostel outpasses.
  final List<GatePassItem> gatePasses;

  /// Latest official campus notices.
  final List<NoticeItem> notices;

  /// Formatted CGPA or status text (`Evaluation Period` if unpublished).
  final String cgpaDisplay;
}

