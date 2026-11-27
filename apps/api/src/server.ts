// Local development entry (npm run dev:api). Vercel uses /api/index.ts instead.
import app from './index';
import { env } from './config/env';

app.listen(env.PORT, () => {
  console.log(JSON.stringify({ level: 'info', msg: 'api_listening', port: env.PORT }));
});
