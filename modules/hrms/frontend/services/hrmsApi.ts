import { createModuleClient } from '@/modules/_shared/createModuleClient';

/** The only way HRMS screens talk to the API: every call goes to /api/hrms/... */
export const hrmsApi = createModuleClient('hrms');
