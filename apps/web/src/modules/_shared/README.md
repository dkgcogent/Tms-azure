# modules/_shared

Small helpers that every module may use. This is the only folder a module can import from apart from `@/components/ui`, `@/lib`, `@/hooks`, `@/features/auth` (for `useAuth` / `usePermission`) and `@cogent/shared`.

- `createModuleClient(module)`: API client locked to `/api/<module>`
- `ModulePlaceholder`: the "coming in phase N" screen

Never put module business logic here. If two modules need the same business code, discuss it first, because modules stay independent.
