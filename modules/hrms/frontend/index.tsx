// HRMS module entry — loaded lazily by app/router.tsx at /hrms/*.
// Everything HRMS lives under src/modules/hrms. It must not import from modules/tms or modules/finance.
//
// Same providers as the old HRMS App.tsx, with two scoping changes:
//   CssBaseline -> ScopedCssBaseline (MUI's reset applies inside .mod-hrms only, not to the suite shell)
//   StyledEngineProvider injectFirst (MUI styles load first, so module.css overrides still win)
import { StyledEngineProvider, ThemeProvider } from '@mui/material/styles';
import ScopedCssBaseline from '@mui/material/ScopedCssBaseline';
import { AuthProvider } from './legacy/contexts/AuthContext';
import { theme } from './legacy/theme/theme';
import { HrmsRoutes } from './routes';
import './styles/module.css';

export default function HrmsModule() {
  return (
    <StyledEngineProvider injectFirst>
      <ThemeProvider theme={theme}>
        <ScopedCssBaseline className="mod-hrms">
          <AuthProvider>
            <HrmsRoutes />
          </AuthProvider>
        </ScopedCssBaseline>
      </ThemeProvider>
    </StyledEngineProvider>
  );
}
