/// Environment configuration for connecting to the shared HIET Supabase project.
class SupabaseConfig {
  const SupabaseConfig._();

  /// The Supabase project URL injected via `--dart-define=SUPABASE_URL=...`.
  static const String url = String.fromEnvironment('SUPABASE_URL');

  /// The public Supabase anonymous key injected via `--dart-define=SUPABASE_ANON_KEY=...`.
  static const String anonKey = String.fromEnvironment('SUPABASE_ANON_KEY');

  /// Whether demo quick-login fallback is permitted in local builds.
  static const bool enableDemoMode = bool.fromEnvironment(
    'ENABLE_DEMO_MODE',
    defaultValue: true,
  );

  /// Whether both [url] and [anonKey] are configured with non-placeholder values.
  static bool get isConfigured =>
      url.isNotEmpty &&
      anonKey.isNotEmpty &&
      !url.contains('your-project') &&
      !anonKey.contains('your-anon');
}

