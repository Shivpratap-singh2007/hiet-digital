import 'package:flutter/material.dart';
import 'package:shadcn_ui/shadcn_ui.dart';

import '../../../core/theme/hiet_theme.dart';

/// Compact institutional metric card built on `ShadCard` with optional badge.
class StatSummaryCard extends StatelessWidget {
  /// Creates a [StatSummaryCard].
  const StatSummaryCard({
    required this.label,
    required this.value,
    required this.icon,
    this.subtext,
    this.badgeText,
    this.isWarning = false,
    this.onTap,
    super.key,
  });

  /// Uppercase metric label displayed at the top of the card.
  final String label;

  /// Primary bold metric value.
  final String value;

  /// Leading icon displayed in a soft institutional container.
  final IconData icon;

  /// Optional secondary caption displayed below the divider.
  final String? subtext;

  /// Optional status pill label aligned next to [value].
  final String? badgeText;

  /// Whether to highlight the metric with warning styling.
  final bool isWarning;

  /// Optional tap callback when the card is interactive.
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) {
    final theme = ShadTheme.of(context);
    final accentColor =
        isWarning ? HietTheme.dangerRose : HietTheme.primaryNavy;

    final card = ShadCard(
      padding: const EdgeInsets.all(14),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        mainAxisSize: MainAxisSize.min,
        children: <Widget>[
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: <Widget>[
              Expanded(
                child: Text(
                  label.toUpperCase(),
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: theme.textTheme.muted.copyWith(
                    fontSize: 10,
                    fontWeight: FontWeight.w700,
                    letterSpacing: 0.6,
                  ),
                ),
              ),
              Container(
                width: 32,
                height: 32,
                decoration: BoxDecoration(
                  color: isWarning
                      ? HietTheme.dangerRose.withValues(alpha: 0.08)
                      : HietTheme.workspaceSurface,
                  borderRadius: BorderRadius.circular(10),
                  border: Border.all(color: HietTheme.borderGrey),
                ),
                child: Icon(icon, size: 16, color: accentColor),
              ),
            ],
          ),
          const SizedBox(height: 10),
          Row(
            crossAxisAlignment: CrossAxisAlignment.baseline,
            textBaseline: TextBaseline.alphabetic,
            children: <Widget>[
              Expanded(
                child: Text(
                  value,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: theme.textTheme.h3.copyWith(
                    color: accentColor,
                    fontWeight: FontWeight.w800,
                  ),
                ),
              ),
              if (badgeText != null) ...<Widget>[
                const SizedBox(width: 6),
                ShadBadge(
                  backgroundColor: isWarning
                      ? HietTheme.dangerRose.withValues(alpha: 0.12)
                      : const Color(0xFFEFF6FF),
                  foregroundColor: accentColor,
                  child: Text(badgeText!),
                ),
              ],
            ],
          ),
          if (subtext != null) ...<Widget>[
            const SizedBox(height: 10),
            const Divider(height: 1, color: Color(0xFFF1F5F9)),
            const SizedBox(height: 8),
            Text(
              subtext!,
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
              style: theme.textTheme.muted.copyWith(fontSize: 11),
            ),
          ],
        ],
      ),
    );

    if (onTap == null) return card;

    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(14),
      child: card,
    );
  }
}

