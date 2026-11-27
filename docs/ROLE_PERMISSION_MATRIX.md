# Role → Permission Matrix (DRAFT — needs your approval)

## 1. Conventions

- **Permission code format:** `<module>.<resource>.<action>`
- **Actions:** `view`, `create`, `edit`, `delete`, `approve`, `export`, `import`, `run`
- **Module codes:** `SUITE`, `TMS`, `HRMS`, `FINANCE`
- **Role assignment:** a row in `user_roles(user_id → central_users.id, role_id, module_code)`
- **`SUPER_ADMIN`:** `module_code = 'SUITE'` and grants every permission

## 2. Suite roles (new, module-scoped)

| Role code | Module | Meaning |
|---|---|---|
| SUPER_ADMIN | SUITE | Everything in every module, plus user and role admin |
| SUITE_USER_ADMIN | SUITE | Manages users and role assignments only |
| TMS_ADMIN | TMS | All tms.* permissions |
| TMS_OPERATOR | TMS | Day-to-day transactions, masters: view/create/edit |
| TMS_VIEWER | TMS | All tms.*.view and export |
| HRMS_ADMIN | HRMS | All hrms.*. Maps to the legacy HRMS role `admin`. |
| HRMS_HR | HRMS | HR operations, including payroll run. Maps to the legacy HRMS role `hr`. |
| HRMS_EMPLOYEE | HRMS | Self-service. Maps to the legacy HRMS role `employee`. |
| FINANCE_ADMIN | FINANCE | All finance.*. Maps to the legacy Finance `admin` (and the empty/default role). |
| FINANCE_ACCOUNTANT | FINANCE | Create/edit invoices, budgets, actuals; no approve |
| FINANCE_APPROVER | FINANCE | View plus `approve` on imprests, salary sheets, invoices |
| FINANCE_VIEWER | FINANCE | All finance.*.view and export |
| FINANCE_EMPLOYEE | FINANCE | Own imprests only. Maps to the legacy Finance `employee`. |

**Adapter role values:** each module's `req.user.role` value is derived from the user's role in that module:
- **HRMS:** ADMIN → `admin`, HR → `hr`, EMPLOYEE → `employee`
- **Finance:** EMPLOYEE → `employee`, anything else → `admin`. This keeps the imprest controller's checks the same.
- **TMS:** the old `users.role` text is passed through.

## 2b. How suite roles are stored (from the real schema)

`user_roles(user_id → central_users, role_id → roles, module)` already exists, so a suite role is the pair **(roles.name, module)**. The codes in §2 are display names for those pairs:

| Suite role code | = (role, module) |
|---|---|
| SUPER_ADMIN | (Super Admin, suite) |
| SUITE_USER_ADMIN | (Admin, suite) |
| TMS_ADMIN / TMS_OPERATOR / TMS_VIEWER | (Admin / Supervisor / Viewer, tms) |
| HRMS_ADMIN / HRMS_HR / HRMS_EMPLOYEE | (Admin / HR / Employee, hrms) |
| FINANCE_ADMIN / FINANCE_ACCOUNTANT / FINANCE_APPROVER / FINANCE_VIEWER / FINANCE_EMPLOYEE | (Admin / Accounts / Approver / Viewer / Employee, finance) |

**New `roles` rows:** Super Admin, Viewer, Approver, Vendor, Customer, Manager. The existing 10 stay.

**Permissions** come from `role_permissions(role_id, module, permission_id)`.

## 3. Legacy role mapping — FOR APPROVAL (from the real data)

### 3.1 Existing `roles` rows (10) → meaning per module

| roles.name | tms | hrms | finance |
|---|---|---|---|
| Admin | TMS_ADMIN | HRMS_ADMIN | FINANCE_ADMIN |
| CEO | all view + export | all view | all view + imprest/salary approve |
| GM Ops | TMS_ADMIN without data.import | — | — |
| Ops Head | TMS_ADMIN without delete | — | — |
| Supervisor | TMS_OPERATOR | — | — |
| Driver | tms.trip.view (own), tms.vehicle.view. ⚠ No driver screens exist yet. | — | — |
| Billing | tms.billing.*, tms.trip.view, tms.payment.view | — | finance.invoice.view/create, finance.vendor_invoice.view/create |
| Accounts | tms.payment.*, tms.billing.view | — | FINANCE_ACCOUNTANT |
| HR | — | HRMS_HR | — |
| Employee | — | HRMS_EMPLOYEE | FINANCE_EMPLOYEE |
| *new* Manager | — | HRMS_EMPLOYEE + leave/attendance/expense approve for own team | — |
| *new* Vendor | vendor portal (`/vendor-dashboard`): tms.trip.view own, tms.billing.view own | — | — |
| *new* Customer | customer portal (`/customer-dashboard`): tms.trip.view own, tms.billing.view own | — | — |

TMS only checks Vendor and Customer in the UI today, through `redirectByRole`. "Own" filters don't exist on the server. The suite keeps the same routes and behaviour, and the permission codes limit which screens they can open.

### 3.2 Legacy user rows → (role, module) assignments

| Source | Legacy value | Rows | → user_roles | Status |
|---|---|---|---|---|
| `users.role` | admin | 13 | (Admin, tms) **and** (Admin, finance) | ⚠ **Decision:** this keeps today's behaviour, where every TMS admin is a Finance admin. The alternative is (Admin, tms) only. |
| `users.role` | vendor | 3 | (Vendor, tms) | proposed |
| `users.role` | customer | 5 | (Customer, tms) | proposed |
| `users.role` | employee | 1 (`employee@finance.com`) | (Employee, finance) | proposed |
| `hrms_users.role` | admin | 1 | (Admin, hrms) | proposed |
| `hrms_users.role` | employee | 11 | (Employee, hrms) | proposed |
| `hrms_users.role` | hr / manager | 0 | (HR, hrms) / (Manager, hrms) | mapping ready, no rows |
| `central_users` id 1 | Admin in finance, hrms, tms (existing `user_roles`) | 1 | + (Super Admin, suite) | proposed |
| `central_users` id 2 | Employee in hrms (existing) | 1 | kept as-is | — |
| `central_users.hrms_role` / `finance_role` / `tms_role` columns | HR_ADMIN, FINANCE_ADMIN, TMS_ADMIN, employee | 2 | ignored (deprecated), and they match the existing `user_roles` rows anyway | — |

**Adapter role values (what the old code sees):**
- **HRMS** `req.user.role`: Admin → `admin`, HR → `hr`, Manager → `manager`, else `employee`
- **Finance:** Employee → `employee`, else `admin`
- **TMS:** Vendor → `vendor`, Customer → `customer`, else `admin`

That reproduces every role value the old code checks today.

## 4. Permission catalogue (generated from existing routes and menus)

### 4.1 SUITE

`suite.user.view|create|edit|delete`, `suite.role.view|edit`, `suite.audit.view`

### 4.2 TMS (from the `server.js` mounts)

| Resource (route) | Permissions |
|---|---|
| customer (`/customers`, `/customer-commercials`) | tms.customer.view/create/edit/delete |
| vendor (`/vendors`, `/vendor-commercials`) | tms.vendor.view/create/edit/delete |
| vehicle (`/vehicles`, `/vehicle-project-linking`, `/vehicle-relationships`) | tms.vehicle.view/create/edit/delete |
| driver (`/drivers`) | tms.driver.view/create/edit/delete |
| project (`/projects`) | tms.project.view/create/edit/delete |
| location (`/locations`, `/pincode`, `/ifsc`) | tms.location.view/edit |
| trip (`/transactions`, `/fixed-transactions`, `/adhoc-transactions`, `/daily-vehicle-transactions`) | tms.trip.view/create/edit/delete |
| rate (`/rates`) | tms.rate.view/edit |
| billing (`/billing`) | tms.billing.view/create/edit |
| payment (`/payments`) | tms.payment.view/create/edit |
| report (`/reports`, `/dashboard`) | tms.report.view |
| data (`/export`, `/import`) | tms.data.export, tms.data.import |
| notification (`/notifications`) | tms.notification.view |
| file (`/sas-upload`) | tms.file.upload |
| employee (`/employees`, reads hrms_employees) | tms.employee.view |

### 4.3 HRMS (from the `backend-hrms/src/index.ts` mounts)

| Resource (route) | Permissions |
|---|---|
| dashboard | hrms.dashboard.view |
| masterdata (`/master-data`: departments, designations, shifts, banks…) | hrms.masterdata.view/edit |
| employee (`/employees`) | hrms.employee.view/create/edit/delete |
| asset (`/assets`) | hrms.asset.view/create/edit/delete |
| attendance (`/attendance`, `/admin/attendance`) | hrms.attendance.view/edit/approve |
| leave (`/leave`) | hrms.leave.view/create/approve |
| payroll (`/payroll`) | hrms.payroll.view/run/approve/export |
| benefits (`/benefits`, `/policies`) | hrms.benefit.view/edit |
| expense (`/expenses`) | hrms.expense.view/create/approve |
| recruitment (`/recruitment`, `/offer-letters`, `/appointment-letters`) | hrms.recruitment.view/create/edit |
| performance (`/performance`, `/kra`) | hrms.performance.view/edit/approve |
| training (`/training`) | hrms.training.view/edit |
| promotion (`/promotions`, `/awards`) | hrms.promotion.view/edit |
| document (`/documents`, `/pdf`, `/cards`) | hrms.document.view/create |
| communication (`/communication`) | hrms.communication.view/edit |
| compliance (`/compliance`) | hrms.compliance.view/edit |
| task (`/tasks`) | hrms.task.view/create/edit |
| data (`/csv-export`) | hrms.data.export |
| self (my attendance, my KRA, my payslips, my profile, bell notifications) — added in phase 2 | hrms.self.view/edit (Employee, Manager, HR, Admin) |

**Self-service:** HRMS_EMPLOYEE gets `view`/`create` on attendance, leave, expense, task and document. The HRMS controllers already filter by `req.user.employeeId`, so those filters stay as they are.

### 4.4 FINANCE (from `finance_backend/src/features/*/routes`)

| Resource (route) | Permissions |
|---|---|
| budget (`/budget/*`: revenue-direct-expense, corporate-expenses, salaries, bank-charges, depreciation, summary) | finance.budget.view/edit |
| actual (`/actuals/*`, the same sub-routes) | finance.actual.view/edit |
| invoice (`/invoicing` GET/POST, `/invoicing/cndn/*`, `/invoicing/global-master*`) | finance.invoice.view/create/edit |
| report (`/invoicing/generate-reports`) | finance.report.run |
| vendor-invoice (`/vendors/*` save, invoices, cndn) | finance.vendor_invoice.view/create |
| imprest (`/imprests` POST/GET, `PUT /:id/status`) | finance.imprest.view/create, finance.imprest.approve |
| salary (`/salaries/sheet`, `/pending-approvals`, `PUT /sheets/:id/status`) | finance.salary.view, finance.salary.approve |
| bank-sheet (the `bank-payment-sheets` route under imprests, salaries and vendors) | finance.bank_sheet.view/create |

## 5. Role → permission grid

| Role | SUITE | TMS | HRMS | FINANCE |
|---|---|---|---|---|
| SUPER_ADMIN | all | all | all | all |
| SUITE_USER_ADMIN | user.*, role.*, audit.view | — | — | — |
| TMS_ADMIN | — | all | — | — |
| TMS_OPERATOR | — | *.view/create/edit, data.export, file.upload (no delete, no import) | — | — |
| TMS_VIEWER | — | *.view, data.export | — | — |
| HRMS_ADMIN | — | — | all | — |
| HRMS_HR | — | — | all except masterdata.edit | — |
| HRMS_EMPLOYEE | — | — | self-service set (§4.3) | — |
| FINANCE_ADMIN | — | — | — | all |
| FINANCE_ACCOUNTANT | — | — | — | *.view/create/edit, report.run (no approve) |
| FINANCE_APPROVER | — | — | — | *.view, imprest.approve, salary.approve |
| FINANCE_VIEWER | — | — | — | *.view |
| FINANCE_EMPLOYEE | — | — | — | imprest.view/create (own) |

**HRMS `authorizeRoles`:** it stays in place, so HRMS has two checks: the route-level permission check, then the controller's role check. I'll only list conflicts between the two; I won't change the controller checks.
