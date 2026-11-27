/* eslint-disable @typescript-eslint/no-var-requires */
// Boundary between strict suite code and the moved HRMS code.
// HRMS was written with "strict": false. Loading it with require() keeps the suite's strict type-check from
// following into it; the HRMS code is type-checked on its own by tsconfig.hrms.json (its original settings).
// Runtime and Vercel bundling are unaffected (static string requires are traced normally).
import type { RequestHandler, Router } from 'express';

const r = (p: string): Router => {
  const mod = require(p);
  return (mod.default ?? mod) as Router;
};

export const routes = {
  adminAttendance: r('./legacy/routes/adminAttendanceRoutes'),
  appointmentLetter: r('./legacy/routes/appointmentLetterRoutes'),
  asset: r('./legacy/routes/assetRoutes'),
  attendance: r('./legacy/routes/attendanceRoutes'),
  auth: r('./legacy/routes/authRoutes'),
  award: r('./legacy/routes/awardRoutes'),
  benefits: r('./legacy/routes/benefitsRoutes'),
  card: r('./legacy/routes/cardRoutes'),
  communication: r('./legacy/routes/communicationRoutes'),
  compliance: r('./legacy/routes/complianceRoutes'),
  csvExport: r('./legacy/routes/csvExportRoutes'),
  dashboard: r('./legacy/routes/dashboardRoutes'),
  document: r('./legacy/routes/documentRoutes'),
  employee: r('./legacy/routes/employeeRoutes'),
  expense: r('./legacy/routes/expenseRoutes'),
  kra: r('./legacy/routes/kraRoutes'),
  leave: r('./legacy/routes/leaveRoutes'),
  masterData: r('./legacy/routes/masterData'),
  offerLetter: r('./legacy/routes/offerLetterRoutes'),
  payroll: r('./legacy/routes/payrollRoutes'),
  pdf: r('./legacy/routes/pdfRoutes'),
  performance: r('./legacy/routes/performanceRoutes'),
  policy: r('./legacy/routes/policyRoutes'),
  promotion: r('./legacy/routes/promotionRoutes'),
  recruitment: r('./legacy/routes/recruitmentRoutes'),
  task: r('./legacy/routes/taskRoutes'),
  training: r('./legacy/routes/trainingRoutes'),
};

const uploadConfig = require('./legacy/config/uploadConfig') as { UPLOAD_BASE_DIR: string; ASSETS_DIR: string };
export const UPLOAD_BASE_DIR = uploadConfig.UPLOAD_BASE_DIR;
export const ASSETS_DIR = uploadConfig.ASSETS_DIR;

export const getBlobBuffer = (require('./legacy/services/azureBlobService') as { getBlobBuffer: (name: string) => Promise<Buffer> })
  .getBlobBuffer;

export type { RequestHandler };
