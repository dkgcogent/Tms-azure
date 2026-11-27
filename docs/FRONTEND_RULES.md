# Frontend Design Rules — apps/web

These rules apply to everything inside `apps/web`. "Legacy screens" are the screens moved from TMS, HRMS and Finance. "Suite code" is the shell, the dashboard, Suite Admin and anything new.

**Phase rule:** legacy screens move **as they are**. The rules marked 🆕 apply to suite code and to new screens. The rules marked 🔒 apply to everything, from day one.

## 1. Structure

There is **one frontend app** (`apps/web`). TMS, HRMS and Finance each live in **their own folder** inside it, and never mix.

```
apps/web/src/
├─ main.tsx                 # mounts <AppProviders><AppRouter/></AppProviders>, imports styles/index.css
├─ app/                     # providers.tsx, queryClient.ts, router.tsx (top-level routes + lazy loading)
├─ shell/                   # AppShell, Header, Sidebar, ModuleSwitcher, UserMenu, menu.ts
├─ features/                # suite features (not module code)
│  ├─ auth/                 # context/AuthProvider, components/RouteGuards, pages/(Login, ChangePassword), services, schemas, index.ts
│  ├─ dashboard/            # pages/DashboardPage, components/ModuleTile
│  ├─ users/                # pages/UsersPage, components/(UserDialog, RoleEditor, …), hooks, services, schemas, types
│  ├─ audit/                # pages/AuditPage, components/(AuditTable, AuditFilters), services, types
│  └─ errors/               # pages/(ForbiddenPage, NotFoundPage)
├─ modules/                 # ONE folder per business module, same layout in each
│  ├─ _shared/              # createModuleClient, ModulePlaceholder (no business logic)
│  ├─ tms/                  # index.tsx, routes.tsx, paths.ts, pages/, components/, services/, hooks/, types/, styles/, README.md
│  ├─ hrms/                 # same layout
│  └─ finance/              # same layout
├─ components/ui/           # Dialog, ConfirmDialog, EmptyState, Pagination, Spinner, Icon, Toast, ErrorBoundary (+ index.ts)
├─ hooks/                   # useDebouncedValue, useSearchParamFilters, useOutsideClose
├─ lib/                     # http client, env, formatters
└─ styles/                  # index.css → tokens, base, layout, components, pages, utilities
packages/shared/            # module codes, roles, permission catalogue, auth types
```

- 🔒 Import with the `@/` alias (`@/components/ui`, `@/features/auth`). Inside a feature or module, relative imports are fine.
- 🔒 A feature exposes its public parts through its `index.ts`. Other code imports `@/features/<name>`, not its inner files. The router lazy-loads pages by path, which is the one exception.
- 🔒 Each module exports **one** lazy entry: `modules/<m>/index.tsx`. Only `app/router.tsx` imports it, through `React.lazy`.
- 🔒 **Modules never import from each other.** A module may import only `@/components/ui`, `@/lib`, `@/hooks`, `@/features/auth` (`useAuth`, `usePermission`), `modules/_shared` and `@cogent/shared`.
- 🔒 Each module calls the API only through its own client (`tmsApi`, `hrmsApi`, `financeApi` = `createModuleClient('<m>')`), which is locked to `/api/<m>`.
- 🔒 Each module's CSS lives in `modules/<m>/styles/module.css`, and every rule sits under `.mod-<m>`.
- 🆕 Inside a module: one page per screen in `pages/`, module-only components in `components/`, and one service file per API resource in `services/`.
- 🆕 Same split on the backend: `apps/api/src/modules/{tms,hrms,finance}` are separate, and only `apps/api/src/index.ts` mounts them.

## 2. Routing

- 🔒 Top-level routes: `/login`, `/dashboard`, `/admin/*`, `/tms/*`, `/hrms/*`, `/finance/*`, `/403`, `/404`.
- 🔒 Every module route is wrapped in `<RequireModule code="hrms">`, and every page in `<RequirePermission code="hrms.payroll.view">`. If either check fails, the user sees `/403`, not a blank page.
- 🔒 Inside a module, links are relative to the module (`navigate('payroll')`) or use the module's `paths.ts` constants. Never hardcode `/hrms/...` strings across modules.
- 🆕 The URL holds page state that's worth sharing: filters, tabs, pagination (`?status=pending&page=2`).

## 3. API calls

- 🔒 API calls live **only** in `modules/<m>/services/` (or `suite/**/services/`). Pages and components never call `fetch` or `axios` directly.
- 🔒 There's one HTTP client: `lib/http.ts`. It handles:
  - the base URL `import.meta.env.VITE_API_BASE_URL`
  - adding the token
  - a 401 response → logout and redirect to `/login`
  - a 403 response → a toast plus `/403`
  - the `X-Cogent-Module` header
- 🔒 Each module's services use the module prefix: `/api/tms/...`, `/api/hrms/...`, `/api/finance/...`.
- 🆕 Use React Query for server state. Query keys look like `[module, resource, params]`. Mutations invalidate the matching keys. No server data goes into zustand or context.
- 🆕 Response types are defined next to the service in `types.ts`. They describe what the API **actually returns today**; don't "fix" field names on the frontend.

## 4. Auth and permissions in the UI

- 🔒 Only `AuthProvider` reads or writes the token. Legacy modules keep reading their old localStorage keys, which the provider sets: TMS `jwt_token` and `user_role`, Finance and HRMS `token` and `user`. New code reads auth **only** through `useAuth()`.
- 🔒 `usePermission('finance.invoice.approve')` decides what's **visible**: hidden menu items, disabled buttons. The server is still the authority. A hidden button is not a security control.
- 🔒 Sidebar items come from a config file keyed by permission codes from `packages/shared/permissions.ts`. Don't hardcode menus inside module layouts.
- 🔒 Never decide access from a role name in the UI (`role === 'admin'`). Use a permission code. Legacy checks like that stay until the module's phase rewrites them.

## 5. Styling and UI libraries

| Area | Library | Scope |
|---|---|---|
| Shell, dashboard, admin | Suite CSS modules + `packages/shared/ui` | `.suite-shell` |
| TMS | antd + react-bootstrap (as now) | wrapper `.mod-tms`; the bootstrap CSS is prefixed by `postcss-prefix-selector` |
| HRMS | MUI 7 (as now) | wrapper `.mod-hrms`; `StyledEngineProvider injectFirst` |
| Finance | Tailwind + shadcn (as now) | wrapper `.mod-finance`; Tailwind `important: '.mod-finance'`; preflight only inside the wrapper |

- 🔒 **No global CSS** outside `shell/` and the suite reset. A module's CSS must not change the shell or another module.
- 🔒 **No new UI library.** New screens use the library their module already uses. Suite screens use `packages/shared/ui`.
- 🆕 Design tokens live in `packages/shared/ui/tokens.css`: colors, spacing (a 4-px scale), radius, font sizes and shadows. Use the tokens instead of literal hex values or pixel sizes in suite code.
- 🆕 Light theme only in this phase. Colors must pass WCAG AA contrast (4.5:1 for text).

## 6. Layout and responsiveness

- 🔒 The shell works at **375 px**: below 768 px the sidebar becomes a drawer, the header shows icons only, and nothing scrolls sideways at the page level.
- 🆕 Wide tables scroll inside their own container (`overflow-x: auto`), with the first column sticky where useful.
- 🆕 Forms: one column below 768 px, a maximum of two columns on desktop. Labels sit above inputs.
- 🆕 Touch targets are at least 40×40 px.

## 7. UX patterns (🆕 suite code and new screens)

- **Each page has a header** with a title, breadcrumb and primary action on the right.
- **Every list has** a loading skeleton, an empty state with a call to action, an error state with a retry, and pagination or virtualisation above 100 rows.
- **Destructive actions** need a confirmation dialog that names the item. Irreversible ones say so.
- **Toasts** go through the shell's `toast()` only:
  - success: 3 s
  - error: stays until closed, with the server message
- **Forms** use react-hook-form + zod:
  - validate on blur, and again on submit
  - disable the submit button while saving
  - warn before leaving with unsaved changes
- **Formatting comes from `lib/format.ts`:**
  - dates as `dd-MMM-yyyy` (IST)
  - money as `₹ 1,23,456.00` (en-IN)
  - numbers grouped en-IN
- **Downloads** (PDF, Excel) show progress and never block the whole page.

## 8. Code quality

- 🔒 TypeScript in all suite code, with `strict: true`. Legacy JS and JSX files are allowed until their module's phase, and new files are `.ts`/`.tsx`.
- 🆕 No `any` in new code. Use `unknown` and narrow it.
- 🆕 Components stay under about 250 lines. Split out hooks for data and logic.
- 🔒 **No secrets in the frontend.** `VITE_*` values are public. Never put keys, connection strings or tokens there.
- 🔒 No `dangerouslySetInnerHTML` without sanitising (DOMPurify).
- 🔒 No `console.log` in committed code. Use `lib/logger.ts`, which does nothing in production.
- 🆕 Naming:
  - components `PascalCase.tsx`
  - hooks `useThing.ts`
  - services `thingService.ts`
  - constants `UPPER_SNAKE`
- 🆕 Lint and format use the suite's oxlint and Prettier config. Legacy folders are excluded until their phase.

## 9. Performance

- 🔒 Each module is a separate lazy chunk. The shell bundle must not include antd, MUI or Tailwind module CSS.
- 🆕 Large libraries (exceljs, jspdf, html2pdf, xlsx, recharts) are loaded with dynamic `import()` at the point they're used.
- 🆕 Images go through `<img loading="lazy">`. Logos are SVG.

## 10. Accessibility

- 🆕 Every input has a label, icon-only buttons have an `aria-label`, focus is visible, dialogs trap focus and close on Esc, and the keyboard can reach everything.

## 11. Definition of done (per screen)

- [ ] It works at 375 px and at 1440 px.
- [ ] It's protected by `RequirePermission`, and its actions are hidden or disabled by permission.
- [ ] It has loading, empty and error states.
- [ ] It makes API calls only through `services/`.
- [ ] It has no console errors, no new global CSS and no secrets.
- [ ] Legacy screen: its behaviour and data are **identical** to the old app (compared side by side).
