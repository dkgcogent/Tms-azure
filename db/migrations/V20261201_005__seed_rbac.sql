-- V20261201_005__seed_rbac.sql
-- Seeds modules, the 6 new roles, the permission catalogue and role grants.
-- Mirrors packages/shared/src/permissions.ts (PERMISSIONS + ROLE_GRANTS); apps/api/test/seedConsistency.test.ts checks the codes.
-- Idempotent (INSERT IGNORE / ON DUPLICATE KEY). Additive: never removes existing roles or grants.

START TRANSACTION;

INSERT INTO modules (code, name, sort_order) VALUES
  ('suite',   'Suite Admin',     0),
  ('tms',     'Transport (TMS)', 1),
  ('hrms',    'People (HRMS)',   2),
  ('finance', 'Finance',         3)
AS n ON DUPLICATE KEY UPDATE name = n.name, sort_order = n.sort_order;

-- Existing 10 roles stay: Accounts, Admin, Billing, CEO, Driver, Employee, GM Ops, HR, Ops Head, Supervisor.
INSERT IGNORE INTO roles (name) VALUES
  ('Super Admin'), ('Viewer'), ('Approver'), ('Vendor'), ('Customer'), ('Manager');

-- ---------- Permission catalogue ----------
INSERT INTO permissions (code, module_code) VALUES
  -- suite
  ('suite.user.view','suite'),('suite.user.create','suite'),('suite.user.edit','suite'),('suite.user.delete','suite'),
  ('suite.role.view','suite'),('suite.role.edit','suite'),
  ('suite.audit.view','suite'),
  -- tms
  ('tms.customer.view','tms'),('tms.customer.create','tms'),('tms.customer.edit','tms'),('tms.customer.delete','tms'),
  ('tms.vendor.view','tms'),('tms.vendor.create','tms'),('tms.vendor.edit','tms'),('tms.vendor.delete','tms'),
  ('tms.vehicle.view','tms'),('tms.vehicle.create','tms'),('tms.vehicle.edit','tms'),('tms.vehicle.delete','tms'),
  ('tms.driver.view','tms'),('tms.driver.create','tms'),('tms.driver.edit','tms'),('tms.driver.delete','tms'),
  ('tms.project.view','tms'),('tms.project.create','tms'),('tms.project.edit','tms'),('tms.project.delete','tms'),
  ('tms.location.view','tms'),('tms.location.edit','tms'),
  ('tms.trip.view','tms'),('tms.trip.create','tms'),('tms.trip.edit','tms'),('tms.trip.delete','tms'),
  ('tms.rate.view','tms'),('tms.rate.edit','tms'),
  ('tms.billing.view','tms'),('tms.billing.create','tms'),('tms.billing.edit','tms'),
  ('tms.payment.view','tms'),('tms.payment.create','tms'),('tms.payment.edit','tms'),
  ('tms.report.view','tms'),
  ('tms.data.export','tms'),('tms.data.import','tms'),
  ('tms.notification.view','tms'),
  ('tms.file.upload','tms'),
  ('tms.employee.view','tms'),
  -- hrms
  ('hrms.dashboard.view','hrms'),
  ('hrms.masterdata.view','hrms'),('hrms.masterdata.edit','hrms'),
  ('hrms.employee.view','hrms'),('hrms.employee.create','hrms'),('hrms.employee.edit','hrms'),('hrms.employee.delete','hrms'),
  ('hrms.asset.view','hrms'),('hrms.asset.create','hrms'),('hrms.asset.edit','hrms'),('hrms.asset.delete','hrms'),
  ('hrms.attendance.view','hrms'),('hrms.attendance.edit','hrms'),('hrms.attendance.approve','hrms'),
  ('hrms.leave.view','hrms'),('hrms.leave.create','hrms'),('hrms.leave.approve','hrms'),
  ('hrms.payroll.view','hrms'),('hrms.payroll.run','hrms'),('hrms.payroll.approve','hrms'),('hrms.payroll.export','hrms'),
  ('hrms.benefit.view','hrms'),('hrms.benefit.edit','hrms'),
  ('hrms.expense.view','hrms'),('hrms.expense.create','hrms'),('hrms.expense.approve','hrms'),
  ('hrms.recruitment.view','hrms'),('hrms.recruitment.create','hrms'),('hrms.recruitment.edit','hrms'),
  ('hrms.performance.view','hrms'),('hrms.performance.edit','hrms'),('hrms.performance.approve','hrms'),
  ('hrms.training.view','hrms'),('hrms.training.edit','hrms'),
  ('hrms.promotion.view','hrms'),('hrms.promotion.edit','hrms'),
  ('hrms.document.view','hrms'),('hrms.document.create','hrms'),
  ('hrms.communication.view','hrms'),('hrms.communication.edit','hrms'),
  ('hrms.compliance.view','hrms'),('hrms.compliance.edit','hrms'),
  ('hrms.task.view','hrms'),('hrms.task.create','hrms'),('hrms.task.edit','hrms'),
  ('hrms.data.export','hrms'),
  ('hrms.self.view','hrms'),('hrms.self.edit','hrms'),
  -- finance
  ('finance.budget.view','finance'),('finance.budget.edit','finance'),
  ('finance.actual.view','finance'),('finance.actual.edit','finance'),
  ('finance.invoice.view','finance'),('finance.invoice.create','finance'),('finance.invoice.edit','finance'),
  ('finance.report.run','finance'),
  ('finance.vendor_invoice.view','finance'),('finance.vendor_invoice.create','finance'),
  ('finance.imprest.view','finance'),('finance.imprest.create','finance'),('finance.imprest.approve','finance'),
  ('finance.salary.view','finance'),('finance.salary.approve','finance'),
  ('finance.bank_sheet.view','finance'),('finance.bank_sheet.create','finance')
AS n ON DUPLICATE KEY UPDATE module_code = n.module_code;

-- ---------- Role grants (role, module) -> permissions ----------
-- Helper view of each permission split into resource/action (derived inline).
-- r = role row, p = permission row, act = action, res = resource.

-- Admin: everything in each module (Admin@suite = SUITE_USER_ADMIN scope: suite.*)
INSERT IGNORE INTO role_permissions (role_id, module, permission_id)
SELECT r.id, p.module_code, p.id FROM roles r JOIN permissions p
WHERE r.name = 'Admin' AND p.module_code IN ('suite','tms','hrms','finance');

-- CEO
INSERT IGNORE INTO role_permissions (role_id, module, permission_id)
SELECT r.id, p.module_code, p.id FROM roles r JOIN permissions p
WHERE r.name = 'CEO' AND (
     (p.module_code = 'tms'     AND (SUBSTRING_INDEX(p.code,'.',-1) = 'view' OR p.code = 'tms.data.export'))
  OR (p.module_code = 'hrms'    AND  SUBSTRING_INDEX(p.code,'.',-1) = 'view')
  OR (p.module_code = 'finance' AND (SUBSTRING_INDEX(p.code,'.',-1) = 'view' OR p.code IN ('finance.imprest.approve','finance.salary.approve'))));

-- GM Ops: all TMS except import
INSERT IGNORE INTO role_permissions (role_id, module, permission_id)
SELECT r.id, 'tms', p.id FROM roles r JOIN permissions p
WHERE r.name = 'GM Ops' AND p.module_code = 'tms' AND p.code <> 'tms.data.import';

-- Ops Head: all TMS except delete
INSERT IGNORE INTO role_permissions (role_id, module, permission_id)
SELECT r.id, 'tms', p.id FROM roles r JOIN permissions p
WHERE r.name = 'Ops Head' AND p.module_code = 'tms' AND SUBSTRING_INDEX(p.code,'.',-1) <> 'delete';

-- Supervisor (TMS_OPERATOR)
INSERT IGNORE INTO role_permissions (role_id, module, permission_id)
SELECT r.id, 'tms', p.id FROM roles r JOIN permissions p
WHERE r.name = 'Supervisor' AND p.module_code = 'tms'
  AND (SUBSTRING_INDEX(p.code,'.',-1) IN ('view','create','edit') OR p.code IN ('tms.data.export','tms.file.upload'));

-- Viewer
INSERT IGNORE INTO role_permissions (role_id, module, permission_id)
SELECT r.id, p.module_code, p.id FROM roles r JOIN permissions p
WHERE r.name = 'Viewer' AND p.module_code IN ('tms','hrms','finance')
  AND (SUBSTRING_INDEX(p.code,'.',-1) = 'view' OR p.code = 'tms.data.export');

-- Driver
INSERT IGNORE INTO role_permissions (role_id, module, permission_id)
SELECT r.id, 'tms', p.id FROM roles r JOIN permissions p
WHERE r.name = 'Driver' AND p.code IN ('tms.trip.view','tms.vehicle.view');

-- Billing
INSERT IGNORE INTO role_permissions (role_id, module, permission_id)
SELECT r.id, p.module_code, p.id FROM roles r JOIN permissions p
WHERE r.name = 'Billing' AND (
     (p.module_code = 'tms' AND (p.code LIKE 'tms.billing.%' OR p.code IN ('tms.trip.view','tms.payment.view')))
  OR p.code IN ('finance.invoice.view','finance.invoice.create','finance.vendor_invoice.view','finance.vendor_invoice.create'));

-- Accounts
INSERT IGNORE INTO role_permissions (role_id, module, permission_id)
SELECT r.id, p.module_code, p.id FROM roles r JOIN permissions p
WHERE r.name = 'Accounts' AND (
     (p.module_code = 'tms' AND (p.code LIKE 'tms.payment.%' OR p.code = 'tms.billing.view'))
  OR (p.module_code = 'finance' AND SUBSTRING_INDEX(p.code,'.',-1) <> 'approve'));

-- Approver
INSERT IGNORE INTO role_permissions (role_id, module, permission_id)
SELECT r.id, 'finance', p.id FROM roles r JOIN permissions p
WHERE r.name = 'Approver' AND p.module_code = 'finance'
  AND (SUBSTRING_INDEX(p.code,'.',-1) = 'view' OR p.code IN ('finance.imprest.approve','finance.salary.approve'));

-- HR: all HRMS except master data edit
INSERT IGNORE INTO role_permissions (role_id, module, permission_id)
SELECT r.id, 'hrms', p.id FROM roles r JOIN permissions p
WHERE r.name = 'HR' AND p.module_code = 'hrms' AND p.code <> 'hrms.masterdata.edit';

-- Employee (HRMS self-service + Finance own imprests)
INSERT IGNORE INTO role_permissions (role_id, module, permission_id)
SELECT r.id, p.module_code, p.id FROM roles r JOIN permissions p
WHERE r.name = 'Employee' AND p.code IN (
  'hrms.dashboard.view','hrms.attendance.view','hrms.leave.view','hrms.leave.create',
  'hrms.expense.view','hrms.expense.create','hrms.task.view','hrms.task.create','hrms.document.view',
  'hrms.self.view','hrms.self.edit',
  'finance.imprest.view','finance.imprest.create');

-- Manager (HRMS)
INSERT IGNORE INTO role_permissions (role_id, module, permission_id)
SELECT r.id, 'hrms', p.id FROM roles r JOIN permissions p
WHERE r.name = 'Manager' AND p.code IN (
  'hrms.dashboard.view','hrms.attendance.view','hrms.leave.view','hrms.leave.create',
  'hrms.expense.view','hrms.expense.create','hrms.task.view','hrms.task.create','hrms.document.view',
  'hrms.leave.approve','hrms.attendance.approve','hrms.expense.approve','hrms.employee.view',
  'hrms.self.view','hrms.self.edit');

-- Vendor / Customer portals (TMS)
INSERT IGNORE INTO role_permissions (role_id, module, permission_id)
SELECT r.id, 'tms', p.id FROM roles r JOIN permissions p
WHERE r.name IN ('Vendor','Customer') AND p.code IN ('tms.trip.view','tms.billing.view');

-- Super Admin: no rows needed (bypass in requirePermission).

COMMIT;
