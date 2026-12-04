import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { User, Role } from '@/types/auth';
import type { LoginFormData, RegisterFormData } from '@/schemas/auth.schema';
import { MOCK_USERS } from '@/mocks/seed/users';
import { toast } from 'sonner';
import {
  DEFAULT_SESSION_TIMEOUT_MS,
  SESSION_STORAGE_KEYS,
  SESSION_MESSAGES,
} from '@/constant/session.constants';
import {
  findEmployeeInStorage,
  verifyEmployeeCredentials,
  DEFAULT_EMPLOYEE_PASSWORD,
} from '@/utils/employeeStorage';
import { STORE_CONSTANTS } from '@/store/constants/useStoreConstant';

// ─── Stored registered user shape ────────────────────────────────────────────
export interface RegisteredUser {
  id: string;
  name: string;
  email: string;
  role: Role;
  /** SHA-256 hex hash of the password (never stored in plain text) */
  passwordHash: string;
  createdAt: string;
}

// ─── Helper: SHA-256 via Web Crypto API (browser-native, no extra deps) ──────
/**
 * @description: Compute SHA-256 hex hash of a string using Web Crypto API
 * @param {string} message - Message to hash
 * @returns {Promise<string>} Hex-encoded hash string
 */
async function sha256Hex(message: string): Promise<string> {
  const encoder = new TextEncoder();
  const data = encoder.encode(message);
  const hashBuffer = await crypto.subtle.digest('SHA-256', data);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map((byte) => byte.toString(16).padStart(2, '0')).join('');
}

/**
 * @description: Retrieve persisted session timeout in milliseconds or return default
 * @returns {number} Session timeout duration in ms
 */
function getSavedSessionTimeout(): number {
  if (typeof window === 'undefined') return DEFAULT_SESSION_TIMEOUT_MS;
  try {
    const raw = localStorage.getItem(SESSION_STORAGE_KEYS.TIMEOUT_DURATION);
    if (raw) {
      const parsed = parseInt(raw, 10);
      if (!Number.isNaN(parsed) && parsed > 0) {
        return parsed;
      }
    }
  } catch {
    // Ignore storage parse error
  }
  return DEFAULT_SESSION_TIMEOUT_MS;
}

/**
 * @description: Retrieve last user activity timestamp from localStorage or return current timestamp
 * @returns {number} Timestamp in ms
 */
function getSavedLastActivity(): number {
  if (typeof window === 'undefined') return Date.now();
  try {
    const raw = localStorage.getItem(SESSION_STORAGE_KEYS.LAST_ACTIVITY);
    if (raw) {
      const parsed = parseInt(raw, 10);
      if (!Number.isNaN(parsed) && parsed > 0) {
        return parsed;
      }
    }
  } catch {
    // Ignore storage parse error
  }
  return Date.now();
}

// ─── Store shape ─────────────────────────────────────────────────────────────
export interface AuthState {
  user: User | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  error: string | null;
  /** Persisted list of users registered via the registration form */
  registeredUsers: RegisteredUser[];

  // Session Timeout State
  sessionTimeoutDuration: number;
  lastActivity: number;
  isSessionExpired: boolean;

  // Actions
  login: (credentials: LoginFormData) => Promise<boolean>;
  loginAsEmployee: (credentials: {
    email: string;
    password: string;
    rememberMe?: boolean;
  }) => Promise<{ success: boolean; error?: string }>;
  register: (data: RegisterFormData) => Promise<{ success: boolean; error?: string }>;
  logout: () => void;
  clearError: () => void;
  updateUser: (updates: Partial<User>) => void;

  // Session Actions
  setSessionTimeoutDuration: (durationMs: number) => void;
  updateActivity: () => void;
  checkSession: (options?: { showToast?: boolean; customMessage?: string }) => boolean;
  expireSession: (options?: { reason?: string; showToast?: boolean }) => void;
  resetSessionState: () => void;
}

// ─── Store ────────────────────────────────────────────────────────────────────
/**
 * @description: Zustand store managing authentication, registration, user sessions, and timeouts
 */
export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      user: null,
      isAuthenticated: false,
      isLoading: false,
      error: null,
      registeredUsers: [],

      // Session timeout initialized from storage or defaults
      sessionTimeoutDuration: getSavedSessionTimeout(),
      lastActivity: getSavedLastActivity(),
      isSessionExpired: false,

      login: async (credentials: LoginFormData) => {
        set({ isLoading: true, error: null });

        // Simulate network latency
        await new Promise((resolve) => setTimeout(resolve, STORE_CONSTANTS.AUTH.LOGIN_DELAY_MS));

        const emailLower = credentials.email.trim().toLowerCase();
        const { registeredUsers } = get();

        const now = Date.now();

        // 1. Check against seed/mock users (plain-text passwords, dev only)
        const seedMatch = MOCK_USERS.find(
          (mockUser) =>
            mockUser.email.toLowerCase() === emailLower &&
            mockUser.password === credentials.password,
        );

        if (seedMatch) {
          const { password: _, ...userWithoutPassword } = seedMatch;
          try {
            localStorage.setItem(SESSION_STORAGE_KEYS.LAST_ACTIVITY, String(now));
            localStorage.removeItem(SESSION_STORAGE_KEYS.SESSION_EXPIRED);
          } catch {
            // ignore storage error
          }

          set({
            user: userWithoutPassword,
            isAuthenticated: true,
            isLoading: false,
            error: null,
            isSessionExpired: false,
            lastActivity: now,
          });
          return true;
        }

        // 2. Check registered users (hashed passwords)
        const registeredMatch = registeredUsers.find(
          (registeredUser) => registeredUser.email.toLowerCase() === emailLower,
        );

        if (registeredMatch) {
          // Verify hashed password
          const inputHash = await sha256Hex(credentials.password);
          if (inputHash !== registeredMatch.passwordHash) {
            set({
              isLoading: false,
              error: STORE_CONSTANTS.AUTH.ERRORS.INVALID_CREDENTIALS,
            });
            return false;
          }

          const { passwordHash: _, createdAt: __, ...userFields } = registeredMatch;
          try {
            localStorage.setItem(SESSION_STORAGE_KEYS.LAST_ACTIVITY, String(now));
            localStorage.removeItem(SESSION_STORAGE_KEYS.SESSION_EXPIRED);
          } catch {
            // ignore storage error
          }

          set({
            user: userFields,
            isAuthenticated: true,
            isLoading: false,
            error: null,
            isSessionExpired: false,
            lastActivity: now,
          });
          return true;
        }

        // 3. Check employees currently stored in localStorage
        const storedEmployee = findEmployeeInStorage(emailLower);
        if (storedEmployee) {
          const customPass = (storedEmployee as unknown as { password?: string }).password;
          const isPasswordValid =
            credentials.password === DEFAULT_EMPLOYEE_PASSWORD ||
            (Boolean(customPass) && customPass === credentials.password);

          if (isPasswordValid) {
            try {
              localStorage.setItem(SESSION_STORAGE_KEYS.LAST_ACTIVITY, String(now));
              localStorage.removeItem(SESSION_STORAGE_KEYS.SESSION_EXPIRED);
            } catch {
              // ignore storage error
            }

            const employeeUser: User = {
              id:
                storedEmployee.id ||
                `${STORE_CONSTANTS.AUTH.ID_PREFIXES.EMPLOYEE_USER}${storedEmployee.employeeId}`,
              name: `${storedEmployee.firstName} ${storedEmployee.lastName}`.trim(),
              email: storedEmployee.email,
              role: STORE_CONSTANTS.AUTH.EMPLOYEE_ROLE,
              avatar: storedEmployee.avatar,
              employeeId: storedEmployee.employeeId,
              department: storedEmployee.department,
              position: storedEmployee.position,
              phone: storedEmployee.phone,
              location: storedEmployee.location,
              status: storedEmployee.status,
            };

            set({
              user: employeeUser,
              isAuthenticated: true,
              isLoading: false,
              error: null,
              isSessionExpired: false,
              lastActivity: now,
            });
            return true;
          }
        }

        set({
          isLoading: false,
          error: STORE_CONSTANTS.AUTH.ERRORS.INVALID_CREDENTIALS,
        });
        return false;
      },

      loginAsEmployee: async (credentials: {
        email: string;
        password: string;
        rememberMe?: boolean;
      }) => {
        set({ isLoading: true, error: null });

        // Simulate network latency
        await new Promise((resolve) =>
          setTimeout(resolve, STORE_CONSTANTS.AUTH.EMPLOYEE_LOGIN_DELAY_MS),
        );

        const cleanIdentifier = credentials.email.trim();
        const verification = verifyEmployeeCredentials(cleanIdentifier, credentials.password);

        if (!verification.success || !verification.employee) {
          const errorMsg = verification.error || STORE_CONSTANTS.AUTH.ERRORS.EMPLOYEE_NOT_FOUND;
          set({
            isLoading: false,
            error: errorMsg,
          });
          return { success: false, error: errorMsg };
        }

        const employee = verification.employee;
        const now = Date.now();

        try {
          localStorage.setItem(SESSION_STORAGE_KEYS.LAST_ACTIVITY, String(now));
          localStorage.removeItem(SESSION_STORAGE_KEYS.SESSION_EXPIRED);
        } catch {
          // ignore storage error
        }

        const employeeUser: User = {
          id:
            employee.id ||
            `${STORE_CONSTANTS.AUTH.ID_PREFIXES.EMPLOYEE_USER}${employee.employeeId}`,
          name: `${employee.firstName} ${employee.lastName}`.trim(),
          email: employee.email,
          role: STORE_CONSTANTS.AUTH.EMPLOYEE_ROLE,
          avatar: employee.avatar,
          employeeId: employee.employeeId,
          department: employee.department,
          position: employee.position,
          phone: employee.phone,
          location: employee.location,
          status: employee.status,
        };

        set({
          user: employeeUser,
          isAuthenticated: true,
          isLoading: false,
          error: null,
          isSessionExpired: false,
          lastActivity: now,
        });

        return { success: true };
      },

      register: async (data: RegisterFormData) => {
        set({ isLoading: true, error: null });

        await new Promise((resolve) => setTimeout(resolve, STORE_CONSTANTS.AUTH.REGISTER_DELAY_MS));

        const emailLower = data.email.trim().toLowerCase();
        const { registeredUsers } = get();

        // Prevent duplicate accounts (check both seed and registered users)
        const seedDuplicate = MOCK_USERS.find(
          (mockUser) => mockUser.email.toLowerCase() === emailLower,
        );
        const registeredDuplicate = registeredUsers.find(
          (registeredUser) => registeredUser.email.toLowerCase() === emailLower,
        );

        if (seedDuplicate || registeredDuplicate) {
          set({ isLoading: false, error: null });
          return { success: false, error: STORE_CONSTANTS.AUTH.ERRORS.EMAIL_EXISTS };
        }

        const passwordHash = await sha256Hex(data.password);

        const newUser: RegisteredUser = {
          id: `${STORE_CONSTANTS.AUTH.ID_PREFIXES.REGISTERED_USER}${data.role.toLowerCase()}_${Date.now()}`,
          name: data.name.trim(),
          email: data.email.trim().toLowerCase(),
          role: data.role,
          passwordHash,
          createdAt: new Date().toISOString(),
        };

        set({
          registeredUsers: [...registeredUsers, newUser],
          isLoading: false,
          error: null,
        });

        return { success: true };
      },

      logout: () => {
        try {
          localStorage.removeItem(SESSION_STORAGE_KEYS.LAST_ACTIVITY);
          localStorage.removeItem(SESSION_STORAGE_KEYS.SESSION_EXPIRED);
        } catch {
          // ignore storage error
        }

        set({
          user: null,
          isAuthenticated: false,
          isLoading: false,
          error: null,
          isSessionExpired: false,
        });
      },

      clearError: () => {
        set({ error: null });
      },

      updateUser: (updates: Partial<User>) => {
        set((state) => ({
          user: state.user ? { ...state.user, ...updates } : null,
        }));
      },

      setSessionTimeoutDuration: (durationMs: number) => {
        const validDuration = Math.max(durationMs, STORE_CONSTANTS.AUTH.MIN_SESSION_TIMEOUT_MS);
        try {
          localStorage.setItem(SESSION_STORAGE_KEYS.TIMEOUT_DURATION, String(validDuration));
        } catch {
          // ignore storage error
        }
        set({ sessionTimeoutDuration: validDuration });
      },

      updateActivity: () => {
        const now = Date.now();
        try {
          localStorage.setItem(SESSION_STORAGE_KEYS.LAST_ACTIVITY, String(now));
        } catch {
          // ignore storage error
        }
        set({ lastActivity: now, isSessionExpired: false });
      },

      checkSession: (options?: { showToast?: boolean; customMessage?: string }) => {
        const state = get();
        if (!state.isAuthenticated) {
          if (state.isSessionExpired && options?.showToast) {
            toast.error(options.customMessage || SESSION_MESSAGES.EXPIRED_DEFAULT);
          }
          return false;
        }

        const now = Date.now();
        const elapsed = now - (state.lastActivity || now);

        if (elapsed >= state.sessionTimeoutDuration) {
          get().expireSession({
            showToast: options?.showToast ?? true,
            reason: options?.customMessage || SESSION_MESSAGES.EXPIRED_INACTIVITY,
          });
          return false;
        }

        return true;
      },

      expireSession: (options?: { reason?: string; showToast?: boolean }) => {
        const state = get();
        const reason = options?.reason || SESSION_MESSAGES.EXPIRED_DEFAULT;

        // If already marked expired and logged out, still show toast if requested
        if (!state.isAuthenticated && state.isSessionExpired) {
          if (options?.showToast) {
            toast.error(reason);
          }
          return;
        }

        try {
          localStorage.removeItem(SESSION_STORAGE_KEYS.LAST_ACTIVITY);
          localStorage.setItem(
            SESSION_STORAGE_KEYS.SESSION_EXPIRED,
            STORE_CONSTANTS.AUTH.SESSION_EXPIRED_VALUE,
          );
        } catch {
          // ignore storage error
        }

        set({
          user: null,
          isAuthenticated: false,
          isLoading: false,
          error: null,
          isSessionExpired: true,
        });

        if (options?.showToast !== false) {
          toast.error(reason);
        }

        // Dispatch session expired custom event for app-wide reactive navigation
        if (typeof window !== 'undefined') {
          window.dispatchEvent(
            new CustomEvent(STORE_CONSTANTS.AUTH.SESSION_EXPIRED_EVENT, {
              detail: { reason },
            }),
          );
        }
      },

      resetSessionState: () => {
        set({ isSessionExpired: false, lastActivity: Date.now() });
      },
    }),
    {
      name: STORE_CONSTANTS.AUTH.STORAGE_KEY,
      partialize: (state) => ({
        user: state.user,
        isAuthenticated: state.isAuthenticated,
        registeredUsers: state.registeredUsers,
        sessionTimeoutDuration: state.sessionTimeoutDuration,
        lastActivity: state.lastActivity,
        isSessionExpired: state.isSessionExpired,
      }),
    },
  ),
);
