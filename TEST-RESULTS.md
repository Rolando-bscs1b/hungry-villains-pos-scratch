# Verification results

- Expo SDK 58 TypeScript strict check: passed.
- Expo production web export: passed (all seven routes).
- Expo Android JavaScript/Hermes bundle: passed (not a signed APK).
- Currency parsing and math checks: passed.
- Offline static asset manifest: all 33 listed files exist.
- Postgres transaction test: passed (checkout, discount, tender/change, stock decrement/negative stock, review, repeat order ID); rolled back.
- Server sales report query under authenticated role: passed; rolled back.
- Database permissions inspection: anonymous role cannot read sales, authenticated role cannot insert sales directly, authenticated staff can call checkout wrapper with server-side role check.
- Supabase database advisor: no high/medium security findings. Informational private price-version table has deliberately no direct RLS policies; accessed by checked private operations only. New indexes are unused because database is fresh.
- Actual browser preview HTTP test: blocked by the execution environment's localhost socket restriction. The generated site and serving script were checked, but the live UI/login/browser offline flow still needs hands-on verification.
- ESLint: command attempted; npm registry cannot be reached from this execution environment, so Expo's lint dependencies could not install. The lockfile and package manifest were kept consistent.
- Administrator credentials: not created or shipped. Provision your own Auth account and admin profile.
- Products and actual prices: not seeded. Add your menu in Inventory.

Read README.md for installation, offline behavior and production limitations.
