# Table Ownership — tmsdatabase

Source: I grepped the SQL in each app's source (`FROM` / `JOIN` / `INTO` / `UPDATE`). This is **not** an `information_schema` listing. Tables that exist in the DB but appear in no code are listed in §5 for confirmation.

Legend: **R** = reads, **W** = writes, `—` = not used.

## 1. Suite / auth (shared)

| Table | Owner | TMS | HRMS | Finance | Notes |
|---|---|---|---|---|---|
| `users` | SUITE (legacy TMS + Finance login) | R/W (login, register, verify) | — | R (login) | The same rows serve TMS and Finance. Stays in place during the transition. |
| `hrms_users` | SUITE (legacy HRMS login) | — | R/W | — | HRMS logs in by `username`. The bootstrap seeds `admin` if it's missing. |
| `central_users` | **SUITE (new master)** | — | — | — | Empty and unused by any code. ALTERs are proposed in USER_MERGE_PLAN.md. |
| `roles` | SUITE | — | — | — | Not used by any code today. |
| `user_roles` | SUITE | — | — | — | Not used by any code today. |
| `audit_logs` | SUITE | — | — | — | Not used today. It becomes the suite audit trail. |
| `hrms_audit_logs` | HRMS | — | W | — | Stays as it is. The suite also writes to `audit_logs`. |
| `modules`, `permissions`, `role_permissions`, `user_id_map` | SUITE (to be created **only if missing**) | | | | Proposed in USER_MERGE_PLAN.md. |

## 2. TMS

customer, customer_commercial, customer_vendors, customer_office_address, customer_key_contact, customer_cogent_contact, customer_site, vendor, vendor_commercial, vehicle, vehicle_freight, vehicle_project_assignments, vehicle_assignment_history, project_vehicles, driver, project, project_locations¹, location, hub, adhoc_transactions, fixed_transactions, vehicletransaction, billing, paymentcollection, pincode_lookup, ifsc_cache, active_ifsc_cache¹, fileuploads, purchaseorder.

Views: vehicle_master_view, vehicle_relationships_view, vehicle_project_relationships, customer_relationships_view, project_summary_view.

¹ These are on your list, but my grep didn't find them in the SQL. They may be used through dynamic SQL, so I'll confirm during the TMS phase.

## 3. HRMS

- **All `hrms_*` tables**, about 80 of them in code, against about 85 you listed in the DB. The ones in the DB that no code uses are covered in §5.
- **HRMS tables without the prefix:**
  - payroll and statutory: `employee_salary`, `employee_training`, `esi_records`, `pf_records`
  - other: `birthday_reminders`, `id_cards`, `visiting_cards`, `notification_recipients_history`
- **`kra_*` → HRMS (confirmed):** `kra_assignments`, `kra_audit_logs`, `kra_scores`, `kra_template_items`, `kra_templates`. They're used by `kraController.ts`, `attendanceController.ts` and `utils/bootstrap.ts`.

## 4. Finance

- **Budget:** budget_revenue_direct_expenses, budget_revenue_direct_expenses_totals, budget_corporate_expenses, budget_salaries, budget_bank_charges, budget_depreciation, budget_totals
- **Actuals:** actual_revenue_direct_expenses, actual_revenue_direct_expenses_totals, actual_corporate_expenses, actual_salaries, actual_bank_charges, actual_depreciation, actual_totals, actual_summary_inputs
- **Invoicing and payments:** summary_inputs, customer_invoices, vendor_invoices, customer_cndn_notes, vendor_cndn_notes, global_invoice_manual_data (Finance runs ALTERs on it at runtime), employee_imprests, imprestbankpaymentsheet, salarybankpaymentsheet, vendorbankpaymentsheet
- **`global_invoice_master_data`:** no code uses it in Finance src, dist or the frontend. It may be orphaned, so I'll confirm.
- **`cogent_master_data`:** used only by `finance_backend/dist/features/cogent-master` (compiled; the source is missing, and it isn't mounted in `src/app.ts`). The owner is **unresolved**. My proposal is SUITE shared master data, read-only for modules.

## 5. Tables used by more than one module

| Table | Owner | Other users | Access |
|---|---|---|---|
| `users` | SUITE | TMS, Finance | R/W login |
| `hrms_employees` | HRMS | TMS `/api/employees` (R), Finance salaries/imprests (R) | read |
| `hrms_assets`, `hrms_designations`, `hrms_work_locations`, `hrms_expense_categories` | HRMS | Finance | read |
| `hrms_expense_requests`, `hrms_payment_sheets` | HRMS | Finance (salary/imprest approval flows) | **R, plus possibly W**. I'll check the exact statements during the Finance phase. |
| `customer`, `customer_commercial`, `project`, `vehicle`, `adhoc_transactions`, `fixed_transactions`, `paymentcollection` | TMS | Finance invoicing | read |
| `vendor`, `vendor_commercial` | TMS | Finance vendor invoicing | read |

**Rule for the suite:** a module that doesn't own a table only reads it. Any cross-module write found in Phase 3 gets listed for approval. I won't change it silently.

## 6. Leftovers (report only — NEVER drop)

| Table | Evidence | Proposal |
|---|---|---|
| `geo_location_logs` | No code in any app uses it. Empty, per you. | Archive candidate |
| `manual_attendance_requests` | Unused, and duplicates `hrms_manual_attendance_requests` | Archive candidate |
| `regularization_requests` | Unused, and duplicates `hrms_regularization_requests` | Archive candidate |
| `hrms_untitled_table_62` | Unused | Archive candidate |
| `global_invoice_master_data` | Unused (§4) | Confirm with the Finance owner |
| any `hrms_*` table not listed in §3 | To be listed from `information_schema` with your "do it" | Review |

## 7. Code vs DB mismatches (read-only probe, 2026-11-27)

**Tables the code references that don't exist in the DB.** These code paths fail today, and the suite keeps that behaviour. They're reported here for a later fix.

| Module | Referenced in code | What the DB actually has |
|---|---|---|
| HRMS | `birthday_reminders`, `id_cards`, `visiting_cards`, `employee_salary`, `employee_training`, `esi_records`, `pf_records`, `hrms_attendance` | `hrms_birthday_reminders`, `hrms_id_cards`, `hrms_visiting_cards`, `hrms_employee_salary`, `hrms_employee_training`, `hrms_esi_records`, `hrms_pf_records`, `hrms_attendance_records` |
| TMS | `customer_vendors`, `customer_site`, `hub`, `vehicle_assignment_history`, `project_vehicles`, `fileuploads`, `purchaseorder`, and the views `vehicle_master_view`, `vehicle_relationships_view`, `vehicle_project_relationships`, `customer_relationships_view`, `project_summary_view` | not present. Some may be fallback queries inside try/catch; I'll check in the TMS phase. |

**Other facts from the DB:**
- `active_ifsc_cache` is a **VIEW** (TMS).
- `project_locations` exists (8 rows) → TMS.
- `global_invoice_master_data` exists (0 rows) and nothing uses it.
- `cogent_master_data` exists (0 rows).

**HRMS tables in the DB that no code uses:**
- the exit process (`hrms_exit_*`, `hrms_ff_settlement*`)
- `hrms_biometric_devices`, `hrms_certifications`, `hrms_location_settings`, `hrms_office_locations`, `hrms_notifications`, `hrms_asset_transfers`, `hrms_geo_location_logs`

They're still owned by HRMS and look like unfinished features.

**More possible duplicates (report only):**
- `hrms_notification_recipients_history` vs `hrms_notification_recipient_history`
- `geo_location_logs` vs `hrms_geo_location_logs`

**Row counts that differ from the brief:**
- `users` has 22 (not 19)
- `hrms_users` has 12 (not 13)
- `central_users` has **2** (not 0)

I'll put the cleanup proposals in a separate `docs/CLEANUP_PROPOSALS.md` later. Nothing is dropped as part of the suite work.
