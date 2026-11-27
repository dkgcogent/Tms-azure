/* eslint-disable @typescript-eslint/no-var-requires */
// Boundary between strict suite code and the moved Finance code (same idea as modules/hrms/legacyLoader.ts).
// Finance is type-checked on its own by tsconfig.finance.json (its original compiler settings).
import type { Router } from 'express';

const r = (p: string, name = 'default'): Router => {
  const mod = require(p);
  return (mod[name] ?? mod.default ?? mod) as Router;
};

export const routes = {
  budget: r('./legacy/features/budgeting/routes/budgetRoutes'),
  actuals: r('./legacy/features/actuals/routes/actualRoutes'),
  invoicing: r('./legacy/features/invoicing/routes/invoiceRoutes', 'invoiceRoutes'),
  vendors: r('./legacy/features/vendor-invoicing/routes/vendorRoutes'),
  imprests: r('./legacy/features/payables/routes/imprestRoutes'),
  salaries: r('./legacy/features/payables/routes/salaryRoutes'),
};
