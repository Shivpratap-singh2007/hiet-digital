import 'package:flutter/foundation.dart';

import '../../../../data/repositories/campus_repository.dart';
import '../../../../domain/models/campus_models.dart';
import '../../../../domain/models/user_profile.dart';

/// Immutable UI state snapshot for [CampusDashboardViewModel].
class CampusDashboardState {
  /// Creates a [CampusDashboardState].
  const CampusDashboardState({
    this.isLoading = false,
    this.snapshot,
    this.errorMessage,
    this.scanResultMessage,
  });

  /// Whether campus dashboard metrics are currently loading.
  final bool isLoading;

  /// Loaded [CampusDashboardSnapshot], or `null` before the first load.
  final CampusDashboardSnapshot? snapshot;

  /// Error message if loading or QR verification failed.
  final String? errorMessage;

  /// Confirmation message returned after a QR scan.
  final String? scanResultMessage;

  /// Returns an updated copy of this state.
  CampusDashboardState copyWith({
    bool? isLoading,
    CampusDashboardSnapshot? snapshot,
    String? errorMessage,
    bool clearError = false,
    String? scanResultMessage,
    bool clearScanResult = false,
  }) {
    return CampusDashboardState(
      isLoading: isLoading ?? this.isLoading,
      snapshot: snapshot ?? this.snapshot,
      errorMessage: clearError ? null : (errorMessage ?? this.errorMessage),
      scanResultMessage: clearScanResult
          ? null
          : (scanResultMessage ?? this.scanResultMessage),
    );
  }
}

/// ViewModel powering home metrics, notices, gate passes, and QR verification.
class CampusDashboardViewModel extends ChangeNotifier {
  /// Creates a [CampusDashboardViewModel] backed by [CampusRepository].
  CampusDashboardViewModel({required CampusRepository repository})
      : _repository = repository;

  final CampusRepository _repository;
  CampusDashboardState _state = const CampusDashboardState();

  /// Current immutable UI state snapshot.
  CampusDashboardState get state => _state;

  /// Loads campus metrics, gate passes, and notices for [user].
  Future<void> loadForUser(UserProfile user) async {
    _state = _state.copyWith(isLoading: true, clearError: true);
    notifyListeners();

    try {
      final snapshot = await _repository.loadDashboard(user);
      _state = _state.copyWith(isLoading: false, snapshot: snapshot);
    } catch (error) {
      _state = _state.copyWith(
        isLoading: false,
        errorMessage: error.toString(),
      );
    }
    notifyListeners();
  }

  /// Submits a scanned attendance QR payload for verification.
  Future<bool> submitAttendanceQr(String rawPayload) async {
    _state = _state.copyWith(
      isLoading: true,
      clearError: true,
      clearScanResult: true,
    );
    notifyListeners();

    try {
      final msg =
          await _repository.verifyAttendanceQr(rawQrPayload: rawPayload);
      _state = _state.copyWith(isLoading: false, scanResultMessage: msg);
      notifyListeners();
      return true;
    } catch (error) {
      _state = _state.copyWith(
        isLoading: false,
        errorMessage: error.toString().replaceFirst('Bad state: ', ''),
      );
      notifyListeners();
      return false;
    }
  }

  /// Verifies a gate pass QR token for campus security personnel.
  Future<Map<String, dynamic>?> verifyGatePass(String token) async {
    _state = _state.copyWith(isLoading: true, clearError: true);
    notifyListeners();

    try {
      final result = await _repository.verifyGatePassQr(token: token);
      _state = _state.copyWith(
        isLoading: false,
        scanResultMessage: result['is_valid'] == true
            ? 'Verified: ${result['student_name']} (${result['roll_number']})'
            : 'Invalid or expired gate pass token.',
      );
      notifyListeners();
      return result;
    } catch (error) {
      _state = _state.copyWith(
        isLoading: false,
        errorMessage: error.toString(),
      );
      notifyListeners();
      return null;
    }
  }
}

