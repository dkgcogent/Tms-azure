// SUITE CHANGE (phase 4): TMS no longer has its own login. Same singleton and method names the TMS screens use,
// but the identity comes from the suite session (set by modules/tms/frontend/index.tsx via setSession):
//   getUser()      -> { UserID, id, username, email, role }   (UserID/id = old users.id via user_id_map)
//   getUserRole()  -> legacy TMS role computed by the server adapter: admin | vendor | customer
//   getToken()     -> the suite token
// login() / register() are gone (suite /login); logout() ends the suite session.

let session = null; // { token, user: { UserID, id, username, email, role }, logout }

/** Called by the TMS module entry on every render with the current suite session (or null). */
export function setSession(next) {
  session = next;
}

class AuthService {
  getToken() {
    return session?.token ?? null;
  }

  getUser() {
    return session?.user ?? null;
  }

  getUserRole() {
    return session?.user?.role ?? null;
  }

  isAuthenticated() {
    return !!(session?.token && session?.user);
  }

  // Kept for compatibility; the suite owns the token.
  setAuthToken() {}

  async login() {
    return { success: false, error: 'Sign in on the Cogent Suite login page.' };
  }

  async register() {
    return { success: false, error: 'Accounts are created by an administrator in Users & access.' };
  }

  logout() {
    if (session?.logout) session.logout();
    else window.location.href = '/login';
  }

  getAuthHeaders() {
    const token = this.getToken();
    return token ? { Authorization: `Bearer ${token}` } : {};
  }

  async authenticatedRequest(url, options = {}) {
    const token = this.getToken();
    if (!token) {
      throw new Error('No authentication token found');
    }
    const headers = {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
      ...options.headers,
    };
    const response = await fetch(url, { ...options, headers });
    if (response.status === 401) {
      this.logout();
      throw new Error('Session expired. Please login again.');
    }
    return response;
  }

  // Unchanged role hierarchy.
  hasPermission(requiredRole) {
    const userRole = this.getUserRole();
    if (!userRole) return false;
    const roleHierarchy = { admin: 3, vendor: 2, customer: 1 };
    const userLevel = roleHierarchy[userRole.toLowerCase()] || 0;
    const requiredLevel = roleHierarchy[requiredRole.toLowerCase()] || 0;
    return userLevel >= requiredLevel;
  }

  // Unchanged targets, inside the suite (/tms/...). vendor/customer dashboards never existed as routes.
  redirectByRole() {
    const role = this.getUserRole();
    if (!role) {
      window.location.href = '/login';
      return;
    }
    switch (role.toLowerCase()) {
      case 'vendor':
        window.location.href = '/tms/vendor-dashboard';
        break;
      case 'customer':
        window.location.href = '/tms/customer-dashboard';
        break;
      default:
        window.location.href = '/tms/dashboard';
    }
  }
}

const authService = new AuthService();
export default authService;
