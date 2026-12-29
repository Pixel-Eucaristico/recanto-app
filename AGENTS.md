# recanto-app

Web platform for the Catholic community Recanto do Amor Misericordioso (public CMS site + authenticated member dashboard). Next.js 15 App Router, React 19, TypeScript, Tailwind CSS v4, DaisyUI v5, Jotai, SWR, React Hook Form + Zod, Firebase/Firestore.

## Policy

- Follow feature-branch PR workflow targeting `dev`: always create branches from an up-to-date `dev` (never push directly to `dev` or `main`), open pull requests targeting `dev` (only open a PR from `dev` to `main` when explicitly requested), and pull `dev` while deleting both the local and remote branches after merging.
- Write all code, identifiers, types, and comments in English; write all user-facing UI text, validation messages, and ARIA labels in Brazilian Portuguese (`pt-BR`).
- Never commit `.env*` secrets or service account credentials; update `.env.example` when adding environment variables.

## Where things are

- Contributing workflow and PR expectations: `doc/CONTRIBUTING.md`.
- Writing or updating tests: `doc/TESTING.md` and `jest.config.js`.
- Touching auth, RBAC roles (`src/features/auth/types/user.ts`), or `firestore.rules`: read `AUTHENTICATION.md`, `doc/security/SECURITY.md`, and `doc/security/SECURITY_BEST_PRACTICES.md`.
- Changing themes or DaisyUI styles: read `THEME_SYSTEM.md` and `src/styles/globals.css`.
- Local environment variables: `.env.example`.
- Public site vs dashboard routing: `src/_config/routes_main.ts`, `src/_config/routes_app.ts`, and `src/middleware.ts`.

## Running and verifying

- Use Node `22` LTS (`package.json` `engines.node` / `.nvmrc`).
- Always run `npm run lint` and `npx tsc --noEmit` locally before pushing: `next.config.ts` sets `typescript.ignoreBuildErrors`, so `npm run build` validates ESLint but still hides type errors.
- Run `npm test` (or a single file with `npx jest <path>`); `jest.config.js` maps `@/` to `src/`.
- Never use module mocks or spies in tests (`vi.mock`, `jest.mock`, `__mocks__`, etc.); prefer dependency injection, pure helpers, or in-memory implementations. Enforced by ESLint.

## Conventions

- Use `lucide-react` components for all UI icons; never use emojis or raw Unicode arrows/checkmarks in rendered UI.
- Never call `alert()`, `confirm()`, or `prompt()`; use DaisyUI modals in `src/components/ui/modals/` and toasts.
- Never interpolate dynamic Tailwind classes (such as `btn-${color}`); map keys to full static class strings so Tailwind v4 keeps them in the bundle.
- Use DaisyUI semantic theme classes (`bg-base-100`, `text-base-content`, `btn-primary`) instead of hardcoded colors (`bg-gray-*`, `bg-blue-*`, inline hex).
- Tailwind v4 and DaisyUI v5 are configured in `src/styles/globals.css` (`@plugin "daisyui"`); there is no `tailwind.config.ts`.
- Use `src/domains/auth/services/firebaseAdmin.ts` in Server Components and server services; `next.config.ts` aliases `firebase-admin` to `false` on the client.
