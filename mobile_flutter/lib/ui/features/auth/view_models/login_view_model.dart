import 'package:flutter/foundation.dart';

import '../../../../data/repositories/auth_repository.dart';
import '../../../../domain/models/user_profile.dart';

/// Immutable UI state snapshot for [LoginViewModel].
class LoginUiState {
  /// Creates a [LoginUiState].
  const LoginUiState({
    this.isLoading = false,
    this.errorMessage,
    this.user,
  });

  /// Whether an authentication request is currently in progress.
  final bool isLoading;

  /// Latest authentication error message, or `null` if none.
  final String? errorMessage;

  /// Currently signed-in [UserProfile], or `null` when signed out.
  final UserProfile? user;

  /// Returns a copy of this state with selectively overridden fields.
  LoginUiState copyWith({
    bool? isLoading,
    String? errorMessage,
    bool clearError = false,
    UserProfile? user,
    bool clearUser = false,
  }) {
    return LoginUiState(
      isLoading: isLoading ?? this.isLoading,
      errorMessage: clearError ? null : (errorMessage ?? this.errorMessage),
      user: clearUser ? null : (user ?? this.user),
    );
  }
}

/// ViewModel managing authentication commands and session state.
class LoginViewModel extends ChangeNotifier {
  /// Creates a [LoginViewModel] backed by [AuthRepository].
  LoginViewModel({required AuthRepository repository})
      : _repository = repository,
        _state = LoginUiState(user: repository.currentUser);

  final AuthRepository _repository;
  LoginUiState _state;

  /// Current immutable UI state snapshot.
  LoginUiState get state => _state;

  /// Convenience getter for the active [UserProfile].
  UserProfile? get currentUser => _state.user;

  /// Whether a verified user session is active.
  bool get isAuthenticated => _state.user != null;

  /// Authenticates with [identifier] and [password].
  Future<bool> signIn({
    required String identifier,
    required String password,
  }) async {
    _state = _state.copyWith(isLoading: true, clearError: true);
    notifyListeners();

    try {
      final profile = await _repository.signIn(
        identifier: identifier,
        password: password,
      );
      _state = _state.copyWith(isLoading: false, user: profile);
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

  /// Signs in immediately using one of the predefined demo [UserProfile] accounts.
  void signInWithDemoPersona(UserProfile persona) {
    try {
      final profile = _repository.signInAsDemoPersona(persona);
      _state = _state.copyWith(user: profile, clearError: true);
      notifyListeners();
    } catch (error) {
      _state = _state.copyWith(errorMessage: error.toString());
      notifyListeners();
    }
  }

  /// Signs out the current session and resets authenticated state.
  Future<void> signOut() async {
    await _repository.signOut();
    _state = _state.copyWith(clearUser: true, clearError: true);
    notifyListeners();
  }
}

