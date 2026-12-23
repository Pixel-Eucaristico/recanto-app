<!-- Verified 2026-12-23 against 709432a. -->

# recanto-app

Web platform for the Catholic community Recanto do Amor Misericordioso (public CMS site + authenticated member dashboard). Next.js 15 App Router, React 19, TypeScript, Tailwind CSS v4, DaisyUI v5, Jotai, SWR, React Hook Form + Zod, Firebase/Firestore (default backend) with optional Directus groundwork. Deeper planning lives in `_bmad-output/`.

## Policy

- Ship changes via feature/fix branches and pull requests targeting `dev` or `main` rather than pushing directly to `main`.
- Keep active Firebase config files (`firestore.rules`, `firestore.indexes.json`, `firebase.json`) at repo root instead of moving them to `infra/firebase/` until a dedicated migration PR updates deploy scripts (`infra/README.md`).
- Keep `DEFAULT_ROLE_PERMISSIONS` in `scripts/seed-permissions.mjs` synchronized with `src/config/permissions.ts` whenever adding or renaming permission features.
- Write all code, identifiers, types, and comments in English; write all user-facing UI text, validation messages, and ARIA labels in Brazilian Portuguese (`pt-BR`).
- Never commit `.env*` secrets or service account credentials; update `.env.example` when adding environment variables.

## Where things are

- Contributing workflow and PR expectations: follow `doc/CONTRIBUTING.md` (ignore legacy monorepo `packages/ui` references).
- Writing or updating tests: follow `doc/TESTING.md` and `jest.config.js`.
- Touching auth, RBAC roles (`src/features/auth/types/user.ts`), or `firestore.rules`: read `AUTHENTICATION.md`, `doc/security/SECURITY.md`, and `doc/security/SECURITY_BEST_PRACTICES.md`.
- Changing themes, Jotai/next-themes wiring, or DaisyUI styles: read `THEME_SYSTEM.md` and `src/styles/globals.css`.
- Working on backend provider abstraction (`firebase` vs `directus`): see `src/backend/backendFactory.ts`, `infra/README.md`, and `doc/migration/BACKEND_PROVIDER_MIGRATION_PLAN.md` (ignore legacy Supabase notes in `doc/ARCHITECTURE.md`).
- Configuring local environment variables: see `.env.example`.
- Public site vs dashboard routing: `(main)` in `src/_config/routes_main.ts`, `(app)` in `src/_config/routes_app.ts`, and `src/middleware.ts` (treats non-`/app` routes as public CMS routes).

## Running and verifying

- Use Node `v22.18.0` (`.nvmrc`).
- Always run `npm run lint` and `npx tsc --noEmit` locally before pushing: `next.config.ts` sets `eslint.ignoreDuringBuilds: true` and `typescript.ignoreBuildErrors: true` to avoid Vercel 8GB OOM errors with Lexical, so `npm run build` hides type and lint errors.
- Run `npm test` (or single test files with `npx jest <path>`); `jest.config.js` maps `@/` to `src/`.
- `npm install` runs `postinstall` (`seed-permissions.mjs`, `seed-track-types.mjs`), which silently skips when Firebase Admin credentials are absent.

## Conventions that differ from defaults

- Use `lucide-react` components for all UI icons; never use emojis or raw Unicode arrows/checkmarks (`→`, `↓`, `✓`) in rendered UI.
- Never call `alert()`, `confirm()`, or `prompt()`; use DaisyUI modals in `src/components/ui/modals/` and toasts.
- Build visual, non-technical CMS editors (buttons, `<select>` with clear labels, visual pickers/previews); never expose raw JSON `<textarea>` or unguided text inputs for fixed option sets.
- Never interpolate dynamic Tailwind classes (such as ``btn-${color}``); map stored keys to full static class strings so Tailwind v4 keeps them in the bundle.
- Use DaisyUI semantic theme classes (`bg-base-100`, `text-base-content`, `btn-primary`) and describe CMS color options as theme-dependent (`Principal (muda com o tema)`) instead of hardcoded colors (`bg-gray-*`, `bg-blue-*`, inline hex).
- Use `defaultValue` on `<select>` instead of `selected` on `<option>`, and Next.js 13+ `<Image fill className="object-cover" />` instead of legacy layout props.
- Use `src/domains/auth/services/firebaseAdmin.ts` in Server Components and server services; `next.config.ts` aliases `firebase-admin` to `false` on the client.

## Known pitfalls

- Deterministic-ID Firestore collections read before creation (`formation_progress`, `student_mind_maps`, `habit_logs`, `book_reading_progress`) must allow `resource == null` on read in `firestore.rules`, otherwise `resource.data.user_id` fails with permission denied (`94b869a`).
- Keep `getDatabase()` in `src/domains/auth/services/firebaseClient.ts` guarded on `NEXT_PUBLIC_FIREBASE_DATABASE_URL` so builds without Realtime Database URL do not crash (`ac6f067`).
- Tailwind v4 and DaisyUI v5 are configured via `@plugin "daisyui"` in `src/styles/globals.css`; there is no `tailwind.config.ts`.
- Do not block lesson completion on `requires_mind_map` in progress reconciliation; mind maps are optional in the UI (`94b869a`).
