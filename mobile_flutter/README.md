# HIET Digital Campus — Flutter Mobile App

Cross-platform Android / iOS / Desktop companion app for **HIET Digital Campus**, sharing the exact same Supabase PostgreSQL backend (`profiles`, `students_master`, `attendance_sessions`, `attendance_logs`, `gate_passes`, `hostel_outpasses`, `notices`, and RPCs) as the React web portal.

## Architecture
- **Pattern:** MVVM (`View` + `ChangeNotifier` `ViewModel`) + Repository (`Repository` + `Service`)
- **UI Kit:** [`shadcn_ui`](https://pub.dev/packages/shadcn_ui) customized with HIET institutional Navy (`#0F2942`) + Slate (`#F8FAFC`) design tokens and `Outfit` / `Plus Jakarta Sans` typography
- **Navigation:** `go_router` with `StatefulShellRoute.indexedStack` and adaptive `LayoutBuilder` navigation (BottomBar on narrow windows, NavigationRail on wide windows)
- **QR Hardware:** `mobile_scanner` for classroom attendance & gate pass scanning, `qr_flutter` for digital ID & pass QR rendering

## Setup & Run
1. Install the [Flutter SDK](https://docs.flutter.dev/get-started/install) (Dart `>=3.4.0`).
2. Copy `.env.example.json` to `.env.json` and fill in your `SUPABASE_URL` and `SUPABASE_ANON_KEY` (matching the root web app `.env` — never embed a `service_role` key).
3. Fetch packages and run:
   ```sh
   cd mobile_flutter
   flutter pub get
   flutter analyze
   flutter test
   flutter run --dart-define-from-file=.env.json
   ```

