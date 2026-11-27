import { createModuleClient } from '@/modules/_shared/createModuleClient';

/** The only way TMS screens talk to the API: every call goes to /api/tms/... */
export const tmsApi = createModuleClient('tms');
