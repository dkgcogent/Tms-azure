# Finance module (frontend)

- **Source:** `D:\Cogent\Finance-azure\finance_frontend\src`, moved in **phase 3**
- **UI library:** Tailwind + shadcn, scoped under `.mod-finance`
- **API:** `services/financeApi.ts` → `/api/finance/*` only
- **Backend:** `apps/api/src/modules/finance`

```
modules/finance/
├─ index.tsx        lazy entry (wraps everything in .mod-finance)
├─ routes.tsx       routes relative to /finance
├─ paths.ts         route constants
├─ pages/           one file per screen (budget, actuals, invoicing, payables, reporting, …)
├─ components/      Finance-only components (incl. its shadcn ui/ copies)
├─ services/        financeApi + one service file per resource
├─ hooks/           Finance-only hooks
├─ types/           Finance response types (as the API returns them today)
└─ styles/          module.css (scoped)
```

Rules:
- Never import from `modules/tms` or `modules/hrms`.
- Behaviour, calculations and API response shapes stay identical to the old app.
