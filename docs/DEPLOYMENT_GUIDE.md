# HIET Digital Campus — Real-College Production Deployment Guide

This checklist prepares **HIET Digital Campus** (engineered by Orbinq) for live campus rollout across phones (Android/iOS), tablets (iPad/Android), and laptops/desktops.

---

## 1. Supabase Backend Setup (Run in Exact Order)
Open your Supabase Dashboard → **SQL Editor** and execute:
1. `supabase/schema.sql` — creates all tables, triggers (`enforce_student_hostel_integrity`, `enforce_anonymous_complaint`), anti-proxy QR RPCs (`rotate_qr_token`, `mark_qr_attendance` with cross-student device lock), scoped RLS policies, and Realtime publications.
2. `supabase/storage.sql` — creates private buckets + public gallery bucket and folder-scoped policies (`DROP POLICY IF EXISTS` safe for re-runs).
3. `supabase/seed.sql` — seeds HIET departments (`CSE`, `ECE`, `ME`, `CE`), Boys/Girls hostels, 6 geofenced campus zones, 7-day mess menu, canteen menu, library books, and interview bank.

### Create First Real Admin Account
1. In **Supabase Auth → Users**, invite/create your real Admin user (e.g. `admin@hiet.ac.in`).
2. Insert matching rows into `public.profiles` and `public.user_roles` (`role = 'admin'`).
3. Admin can then import students & faculty via the **Bulk CSV Import** and **Multi-Role Matrix** screens.

---

## 2. Environment Variables (Vercel / Netlify / Cloudflare Pages)
Configure these environment variables before deploying:

```env
VITE_SUPABASE_URL=https://<your-project>.supabase.co
VITE_SUPABASE_ANON_KEY=<your-anon-key>
# Set to false for real campus go-live so Demo Mode persona cards disappear
VITE_ENABLE_DEMO_LOGIN=false
VITE_APP_ENV=production

# Optional External Integration Adapters (auto-flip UI badges to "Configured" when set)
VITE_WHATSAPP_WEBHOOK_URL=
VITE_SMS_GATEWAY_URL=
VITE_BUS_GPS_FEED_URL=
VITE_AI_ATS_API_URL=
VITE_PAYMENT_GATEWAY_KEY=
```

---

## 3. Hosting & SPA Deep-Link Routing
- **Vercel:** `vercel.json` is pre-configured with SPA rewrites, `manifest+json` headers, and zero-cache headers for `/sw.js`.
- **Netlify / Cloudflare Pages:** `public/_redirects` (`/* /index.html 200`) is pre-configured so refreshing `/app/attendance` on mobile never 404s.
- Build command: `npm run build`
- Output directory: `dist`

---

## 4. Install as Native App (PWA) on Student & Faculty Phones
- **Android (Chrome):** Open your deployed HTTPS URL → tap **Install App** in the top bar/login screen (or Chrome menu → *Install app*).
- **iPhone / iPad (Safari):** Open your HTTPS URL → Share icon → **Add to Home Screen**.
- **HTTPS Required:** Camera QR scanning (`html5-qrcode`) and GPS classroom geofencing (`navigator.geolocation`) require HTTPS in production (`localhost` works automatically during development).

---

## 5. Pre-Launch Verification Commands
```bash
npm run typecheck
npm test -- --run
npm run build
```
