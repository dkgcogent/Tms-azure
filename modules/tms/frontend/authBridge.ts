// SUITE CHANGE (phase 4): attach the suite token to TMS API calls without editing the TMS screens.
// The old TMS backend had no auth, so its frontend never sent a token (raw fetch(), axios.get(), two axios.create
// instances). The suite API requires one. This file is imported FIRST by modules/tms/frontend/index.tsx, before any
// TMS code is evaluated, and only touches requests whose URL is under /api/tms/ — other modules are unaffected.
import axios, { type AxiosInstance, type InternalAxiosRequestConfig } from 'axios';

const TOKEN_KEY = 'cogent.token'; // written by the suite AuthProvider
const isTmsApi = (url: string) => {
  try {
    return new URL(url, window.location.origin).pathname.startsWith('/api/tms/');
  } catch {
    return false;
  }
};

function addToken(config: InternalAxiosRequestConfig) {
  const url = `${config.baseURL ?? ''}${config.url ?? ''}`;
  const token = localStorage.getItem(TOKEN_KEY);
  if (token && isTmsApi(url) && !config.headers.has('Authorization')) config.headers.set('Authorization', `Bearer ${token}`);
  return config;
}

let installed = false;
export function installTmsAuthBridge() {
  if (installed) return;
  installed = true;

  // 1. global axios (axios.get('/api/tms/...'))
  axios.interceptors.request.use(addToken);

  // 2. every instance created later (TMS services/api.js, services/vehicleProjectLinkingService.js)
  const create = axios.create.bind(axios);
  axios.create = ((...args: Parameters<typeof axios.create>): AxiosInstance => {
    const instance = create(...args);
    instance.interceptors.request.use(addToken);
    return instance;
  }) as typeof axios.create;

  // 3. fetch('/api/tms/...')
  const originalFetch = window.fetch.bind(window);
  window.fetch = (input: RequestInfo | URL, init?: RequestInit) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
    const token = localStorage.getItem(TOKEN_KEY);
    if (token && isTmsApi(url)) {
      const headers = new Headers(init?.headers ?? (input instanceof Request ? input.headers : undefined));
      if (!headers.has('Authorization')) headers.set('Authorization', `Bearer ${token}`);
      return originalFetch(input, { ...init, headers });
    }
    return originalFetch(input, init);
  };
}

installTmsAuthBridge();
