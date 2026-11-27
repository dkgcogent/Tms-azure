/* eslint-disable @typescript-eslint/no-var-requires */
// Boundary between strict suite code and the moved TMS code (plain JavaScript, unchanged).
// Each TMS route file exports a factory `(pool) => router` (notifications: `(pool, notificationService)`,
// sasUpload: `()`), exactly as server.js used them.
import type { Router } from 'express';
import type { Pool } from 'mysql2/promise';

type Factory = (...args: unknown[]) => Router;
const f = (p: string): Factory => require(p) as Factory;

export const factories = {
  customers: f('./legacy/routes/customer'),
  vendors: f('./legacy/routes/vendor'),
  vehicles: f('./legacy/routes/vehicle'),
  drivers: f('./legacy/routes/driver'),
  projects: f('./legacy/routes/project'),
  dashboard: f('./legacy/routes/dashboard'),
  transactions: f('./legacy/routes/transaction'),
  fixedTransactions: f('./legacy/routes/fixedTransactions'),
  adhocTransactions: f('./legacy/routes/adhocTransactions'),
  dailyVehicleTransactions: f('./legacy/routes/dailyVehicleTransactions'),
  billing: f('./legacy/routes/billing'),
  reports: f('./legacy/routes/reports'),
  locations: f('./legacy/routes/location'),
  pincode: f('./legacy/routes/pincode'),
  ifsc: f('./legacy/routes/ifsc'),
  payments: f('./legacy/routes/payment'),
  notifications: f('./legacy/routes/notifications'),
  export: f('./legacy/routes/export'),
  import: f('./legacy/routes/import'),
  rates: f('./legacy/routes/rates'),
  vehicleProjectLinking: f('./legacy/routes/vehicleProjectLinking'),
  vehicleRelationships: f('./legacy/routes/vehicleRelationships'),
  sasUpload: f('./legacy/routes/sasUpload'),
  customerCommercials: f('./legacy/routes/customerCommercials'),
  vendorCommercials: f('./legacy/routes/vendorCommercials'),
  employees: f('./legacy/routes/employee'),
};

export interface NotificationServiceLike {
  checkExpiries(): Promise<unknown[]>;
}
export const NotificationService = require('./legacy/services/notificationService') as new (pool: Pool) => NotificationServiceLike;

export const uploadsManager = require('./legacy/utils/uploadsManager') as { getBaseUploadPath(): string };
