// Boundary between the strict suite type-check and the moved Finance frontend (same idea as the API's legacyLoader).
// The suite tsconfig sees Finance's legacy code as untyped; tsconfig.finance.json type-checks it for real with
// Finance's ORIGINAL compiler settings (finance_frontend/tsconfig.app.json).
declare module '@finance/legacy/*' {
  const value: any; // eslint-disable-line @typescript-eslint/no-explicit-any
  export default value;
  export const AuthProvider: any; // eslint-disable-line @typescript-eslint/no-explicit-any
  export const useAuth: any; // eslint-disable-line @typescript-eslint/no-explicit-any
}
