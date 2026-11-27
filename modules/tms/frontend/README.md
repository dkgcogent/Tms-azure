# TMS module (frontend)

- **Source:** `D:\Cogent\Tms-azure\src`, moved in **phase 4**
- **UI library:** antd + react-bootstrap, scoped under `.mod-tms`
- **API:** `services/tmsApi.ts` → `/api/tms/*` only
- **Backend:** `apps/api/src/modules/tms`

```
modules/tms/
├─ index.tsx        lazy entry (wraps everything in .mod-tms)
├─ routes.tsx       routes relative to /tms
├─ paths.ts         route constants
├─ pages/           one file per screen
├─ components/      TMS-only components
├─ services/        tmsApi + one service file per resource (vehiclesService.ts, …)
├─ hooks/           TMS-only hooks (React Query wrappers)
├─ types/           TMS response types (as the API returns them today)
└─ styles/          module.css (scoped)
```

Rules:
- Never import from `modules/hrms` or `modules/finance`.
- Pages call services; pages never call `fetch` or `axios` directly.
- Behaviour and API response shapes stay identical to the old app.
