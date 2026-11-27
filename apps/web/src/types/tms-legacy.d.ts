// Boundary between the strict suite type-check and the moved TMS frontend (plain JavaScript / JSX, unchanged
// language). The suite tsconfig sees it as untyped; TMS was never type-checked and stays that way.
declare module '@tms/legacy/AppRoutes' {
  const App: () => JSX.Element;
  export default App;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  export function setSession(session: any): void;
}
declare module '@tms/legacy/*';
