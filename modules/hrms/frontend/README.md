# HRMS module (frontend)

- **Source:** `D:\Cogent\HRMS-azure\hrms-main\hrms-main\frontend-hrms\src`, moved in **phase 2** (CRA → Vite)
- **UI library:** MUI 7, scoped under `.mod-hrms`
- **API:** `services/hrmsApi.ts` → `/api/hrms/*` only
- **Backend:** `apps/api/src/modules/hrms`

```
modules/hrms/
├─ index.tsx        lazy entry (wraps everything in .mod-hrms)
├─ routes.tsx       routes relative to /hrms
├─ paths.ts         route constants
├─ pages/           one file per screen
├─ components/      HRMS-only components
├─ services/        hrmsApi + one service file per resource (employeesService.ts, payrollService.ts, …)
├─ hooks/           HRMS-only hooks
├─ types/           HRMS response types (as the API returns them today)
└─ styles/          module.css (scoped)
```

Rules:
- Never import from `modules/tms` or `modules/finance`.
- CRA's `process.env.REACT_APP_*` becomes `import.meta.env.VITE_*` through one `env.ts` shim in this folder.
- Behaviour and API response shapes stay identical to the old app.
