import 'package:flutter/material.dart';
import 'package:google_fonts/google_fonts.dart';
import 'package:shadcn_ui/shadcn_ui.dart';

/// Institutional HIET Digital Campus palette and `shadcn_ui` theme definitions.
class HietTheme {
  const HietTheme._();

  /// Primary HIET Navy brand color (`#0F2942`).
  static const Color primaryNavy = Color(0xFF0F2942);

  /// Secondary deep navy color (`#183B56`).
  static const Color secondaryNavy = Color(0xFF183B56);

  /// Soft workspace canvas background (`#F8FAFC`).
  static const Color workspaceSurface = Color(0xFFF8FAFC);

  /// Neutral institutional border grey (`#E2E8F0`).
  static const Color borderGrey = Color(0xFFE2E8F0);

  /// Secondary muted text color (`#64748B`).
  static const Color mutedInk = Color(0xFF64748B);

  /// Institutional gold accent (`#F59E0B`).
  static const Color accentGold = Color(0xFFF59E0B);

  /// Emerald status tint (`#10B981`).
  static const Color successGreen = Color(0xFF10B981);

  /// Rose warning/error tint (`#E11D48`).
  static const Color dangerRose = Color(0xFFE11D48);

  /// Builds the light institutional [ShadThemeData] aligned with the web portal.
  static ShadThemeData lightTheme() {
    final baseTextTheme = GoogleFonts.plusJakartaSansTextTheme();

    return ShadThemeData(
      brightness: Brightness.light,
      colorScheme: const ShadSlateColorScheme.light(
        background: workspaceSurface,
        foreground: primaryNavy,
        card: Colors.white,
        cardForeground: primaryNavy,
        primary: primaryNavy,
        primaryForeground: Colors.white,
        secondary: Color(0xFFF3F5F8),
        secondaryForeground: primaryNavy,
        muted: Color(0xFFF1F5F9),
        mutedForeground: mutedInk,
        accent: Color(0xFFEFF6FF),
        accentForeground: primaryNavy,
        destructive: dangerRose,
        destructiveForeground: Colors.white,
        border: borderGrey,
        input: Color(0xFFCBD5E1),
        ring: primaryNavy,
      ),
      radius: BorderRadius.circular(14),
      textTheme: ShadTextTheme.fromGoogleFont(
        GoogleFonts.plusJakartaSans,
      ).copyWith(
        h1: GoogleFonts.outfit(
          fontSize: 28,
          fontWeight: FontWeight.w800,
          color: primaryNavy,
          letterSpacing: -0.5,
        ),
        h2: GoogleFonts.outfit(
          fontSize: 22,
          fontWeight: FontWeight.w800,
          color: primaryNavy,
          letterSpacing: -0.3,
        ),
        h3: GoogleFonts.outfit(
          fontSize: 18,
          fontWeight: FontWeight.w700,
          color: primaryNavy,
        ),
        p: baseTextTheme.bodyMedium?.copyWith(color: const Color(0xFF172B4D)),
      ),
    );
  }
}

