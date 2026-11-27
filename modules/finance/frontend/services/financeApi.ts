import { createModuleClient } from '@/modules/_shared/createModuleClient';

/** The only way Finance screens talk to the API: every call goes to /api/finance/... */
export const financeApi = createModuleClient('finance');
