import 'package:flutter/material.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:shadcn_ui/shadcn_ui.dart';

import '../../../../core/config/supabase_config.dart';
import '../../../../core/theme/hiet_theme.dart';
import '../../../../data/repositories/auth_repository.dart';
import '../view_models/login_view_model.dart';

/// Institutional sign-in screen built with `shadcn_ui` and demo persona switcher.
class LoginView extends StatefulWidget {
  /// Creates a [LoginView].
  const LoginView({required this.viewModel, super.key});

  /// ViewModel handling credential authentication and demo login.
  final LoginViewModel viewModel;

  @override
  State<LoginView> createState() => _LoginViewState();
}

class _LoginViewState extends State<LoginView> {
  final TextEditingController _identifierController = TextEditingController();
  final TextEditingController _passwordController = TextEditingController();
  bool _obscurePassword = true;

  @override
  void dispose() {
    _identifierController.dispose();
    _passwordController.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    await widget.viewModel.signIn(
      identifier: _identifierController.text,
      password: _passwordController.text,
    );
  }

  @override
  Widget build(BuildContext context) {
    final theme = ShadTheme.of(context);

    return Scaffold(
      backgroundColor: HietTheme.workspaceSurface,
      body: SafeArea(
        child: Center(
          child: SingleChildScrollView(
            padding: const EdgeInsets.all(20),
            child: ConstrainedBox(
              constraints: const BoxConstraints(maxWidth: 440),
              child: ListenableBuilder(
                listenable: widget.viewModel,
                builder: (BuildContext context, _) {
                  final state = widget.viewModel.state;

                  return Column(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: <Widget>[
                      ShadCard(
                        padding: const EdgeInsets.all(24),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.stretch,
                          children: <Widget>[
                            Center(
                              child: Container(
                                width: 64,
                                height: 64,
                                decoration: BoxDecoration(
                                  color: HietTheme.primaryNavy,
                                  borderRadius: BorderRadius.circular(18),
                                ),
                                alignment: Alignment.center,
                                child: const Icon(
                                  LucideIcons.graduationCap,
                                  color: Colors.white,
                                  size: 32,
                                ),
                              ),
                            ),
                            const SizedBox(height: 16),
                            Text(
                              'HIET GROUP OF INSTITUTIONS',
                              textAlign: TextAlign.center,
                              style: theme.textTheme.h3.copyWith(fontSize: 16),
                            ),
                            const SizedBox(height: 4),
                            Text(
                              'Vidyanagar, Shahpur • Digital Campus Mobile',
                              textAlign: TextAlign.center,
                              style: theme.textTheme.muted.copyWith(fontSize: 12),
                            ),
                            const SizedBox(height: 20),
                            const Divider(color: HietTheme.borderGrey),
                            const SizedBox(height: 16),
                            if (state.errorMessage != null) ...<Widget>[
                              ShadAlert.destructive(
                                icon: const Icon(LucideIcons.circleAlert),
                                title: const Text('Authentication Failed'),
                                description: Text(state.errorMessage!),
                              ),
                              const SizedBox(height: 14),
                            ],
                            Text(
                              'Roll No / Faculty ID / Email',
                              style: theme.textTheme.small.copyWith(
                                fontWeight: FontWeight.w700,
                              ),
                            ),
                            const SizedBox(height: 6),
                            ShadInput(
                              controller: _identifierController,
                              placeholder: const Text(
                                'e.g. HIET-CSE-2026-001 or email',
                              ),
                              leading: const Padding(
                                padding: EdgeInsets.only(right: 8),
                                child: Icon(
                                  LucideIcons.user,
                                  size: 16,
                                  color: HietTheme.mutedInk,
                                ),
                              ),
                            ),
                            const SizedBox(height: 14),
                            Text(
                              'Password',
                              style: theme.textTheme.small.copyWith(
                                fontWeight: FontWeight.w700,
                              ),
                            ),
                            const SizedBox(height: 6),
                            ShadInput(
                              controller: _passwordController,
                              obscureText: _obscurePassword,
                              placeholder: const Text('Enter account password'),
                              trailing: ShadButton.ghost(
                                width: 32,
                                height: 32,
                                padding: EdgeInsets.zero,
                                onPressed: () {
                                  setState(() {
                                    _obscurePassword = !_obscurePassword;
                                  });
                                },
                                child: Icon(
                                  _obscurePassword
                                      ? LucideIcons.eye
                                      : LucideIcons.eyeOff,
                                  size: 16,
                                  color: HietTheme.mutedInk,
                                ),
                              ),
                            ),
                            const SizedBox(height: 18),
                            ShadButton(
                              onPressed: state.isLoading ? null : _submit,
                              child: Text(
                                state.isLoading
                                    ? 'AUTHENTICATING...'
                                    : 'SIGN IN TO CAMPUS',
                              ),
                            ),
                          ],
                        ),
                      ),
                      if (SupabaseConfig.enableDemoMode) ...<Widget>[
                        const SizedBox(height: 16),
                        ShadCard(
                          padding: const EdgeInsets.all(16),
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: <Widget>[
                              Row(
                                children: <Widget>[
                                  const Icon(
                                    LucideIcons.sparkles,
                                    size: 16,
                                    color: HietTheme.primaryNavy,
                                  ),
                                  const SizedBox(width: 8),
                                  Text(
                                    '1-Tap Demo Personas',
                                    style: theme.textTheme.small.copyWith(
                                      fontWeight: FontWeight.w800,
                                      color: HietTheme.primaryNavy,
                                    ),
                                  ),
                                ],
                              ),
                              const SizedBox(height: 10),
                              Wrap(
                                spacing: 8,
                                runSpacing: 8,
                                children: AuthRepository.demoPersonas
                                    .map(
                                      (persona) => ShadButton.outline(
                                        size: ShadButtonSize.sm,
                                        onPressed: () => widget.viewModel
                                            .signInWithDemoPersona(persona),
                                        child: Text(persona.role.displayLabel),
                                      ),
                                    )
                                    .toList(growable: false),
                              ),
                            ],
                          ),
                        ),
                      ],
                    ],
                  );
                },
              ),
            ),
          ),
        ),
      ),
    );
  }
}

