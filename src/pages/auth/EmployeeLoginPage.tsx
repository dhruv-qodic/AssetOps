import React, { useState, useEffect } from 'react';
import {
  Mail,
  Lock,
  UserCheck,
  Building,
  Loader2,
  KeyRound,
  ArrowRight,
  ShieldAlert,
} from 'lucide-react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useTranslation } from 'react-i18next';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { toast } from 'sonner';

import { Button } from '@/components/ui/button';
import { FormField } from '@/components/common/FormField';
import { AuthLayout } from '@/components/auth/AuthLayout';
import { PasswordInput } from '@/components/auth/PasswordInput';
import { useAuthStore } from '@/store/useAuthStore';
import { employeeLoginSchema, type EmployeeLoginFormData } from '@/schemas/auth.schema';
import { EMPLOYEE_LOGIN_PAGE_CONSTANTS } from '@/pages/constants/EmployeeLoginPage.constants';
import { getStoredEmployees, DEFAULT_EMPLOYEE_PASSWORD } from '@/utils/employeeStorage';
import type { Employee } from '@/types/employee';

/**
 * @description: Dedicated Employee Portal Login page enabling employees created by Admin/Manager
 *               and stored in localStorage to authenticate with the default password "Password".
 *               Upon successful authentication, redirects the employee straight to the Dashboard.
 * @returns {JSX.Element} The rendered employee login page
 */
export const EmployeeLoginPage: React.FC = () => {
  const { t: translateAuth } = useTranslation('auth');
  const {
    loginAsEmployee,
    isLoading,
    error: authError,
    clearError,
    isSessionExpired,
  } = useAuthStore();
  const navigate = useNavigate();
  const location = useLocation();

  const [storedEmployees, setStoredEmployees] = useState<Employee[]>([]);
  const [selectedDemoEmail, setSelectedDemoEmail] = useState<string | null>(null);

  const locationState = location.state as {
    from?: { pathname?: string };
    sessionExpired?: boolean;
  } | null;
  const wasSessionExpired = Boolean(isSessionExpired || locationState?.sessionExpired);

  // React Hook Form
  const {
    register,
    handleSubmit,
    setValue,
    control,
    formState: { errors },
  } = useForm<EmployeeLoginFormData>({
    resolver: zodResolver(employeeLoginSchema),
    defaultValues: {
      email: '',
      password: '',
      rememberMe: false,
    },
  });

  // Load available employees from localStorage
  useEffect(() => {
    const list = getStoredEmployees();
    setStoredEmployees(list);
  }, []);

  /**
   * @description: Submit employee login credentials and redirect on success
   * @param {EmployeeLoginFormData} data - Form data with email and password
   * @returns {Promise<void>}
   */
  const onSubmit = async (data: EmployeeLoginFormData) => {
    clearError();
    const result = await loginAsEmployee({
      email: data.email,
      password: data.password,
      rememberMe: data.rememberMe,
    });

    if (!result.success) {
      toast.error(result.error || EMPLOYEE_LOGIN_PAGE_CONSTANTS.TOAST.LOGIN_FAILED);
      return;
    }

    toast.success(
      translateAuth(EMPLOYEE_LOGIN_PAGE_CONSTANTS.I18N_KEYS.TOAST_LOGIN_SUCCESS, {
        defaultValue: EMPLOYEE_LOGIN_PAGE_CONSTANTS.TOAST.LOGIN_SUCCESS,
      }),
    );
    // Only preserve from destination if it is a valid employee path; otherwise default to employee dashboard
    const requestedPath = locationState?.from?.pathname;
    const targetPath =
      requestedPath &&
      requestedPath.startsWith(EMPLOYEE_LOGIN_PAGE_CONSTANTS.NAVIGATION.EMPLOYEE_ROUTE_PREFIX)
        ? requestedPath
        : EMPLOYEE_LOGIN_PAGE_CONSTANTS.NAVIGATION.DEFAULT_REDIRECT_PATH;

    void navigate(targetPath, { replace: true });
  };

  /**
   * @description: Pre-populate employee login fields for quick testing
   * @param {Employee} employee - Stored employee account to fill
   * @param {boolean} [autoSubmit=false] - Whether to automatically trigger form submit
   * @returns {void}
   */
  const handleQuickFill = (employee: Employee, autoSubmit = false) => {
    clearError();
    setSelectedDemoEmail(employee.email);
    setValue(EMPLOYEE_LOGIN_PAGE_CONSTANTS.FORM_FIELDS.EMAIL, employee.email, {
      shouldValidate: true,
    });
    setValue(EMPLOYEE_LOGIN_PAGE_CONSTANTS.FORM_FIELDS.PASSWORD, DEFAULT_EMPLOYEE_PASSWORD, {
      shouldValidate: true,
    });

    if (autoSubmit) {
      void handleSubmit(onSubmit)();
    }
  };

  return (
    <AuthLayout
      title={translateAuth(EMPLOYEE_LOGIN_PAGE_CONSTANTS.I18N_KEYS.TITLE, {
        defaultValue: EMPLOYEE_LOGIN_PAGE_CONSTANTS.HEADER.TITLE,
      })}
      subtitle={translateAuth(EMPLOYEE_LOGIN_PAGE_CONSTANTS.I18N_KEYS.SUBTITLE, {
        defaultValue: EMPLOYEE_LOGIN_PAGE_CONSTANTS.HEADER.SUBTITLE,
      })}
      error={
        authError ||
        (wasSessionExpired ? EMPLOYEE_LOGIN_PAGE_CONSTANTS.ERRORS.SESSION_EXPIRED : null)
      }
    >
      {/* Portal Identification Pill */}
      <div className="flex items-center justify-center">
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-50 border border-amber-200/80 text-[11px] font-semibold text-amber-700">
          <UserCheck className="size-3.5 text-amber-600" />
          <span>
            {translateAuth(EMPLOYEE_LOGIN_PAGE_CONSTANTS.I18N_KEYS.PORTAL_BADGE, {
              defaultValue: EMPLOYEE_LOGIN_PAGE_CONSTANTS.HEADER.PORTAL_BADGE,
            })}
          </span>
        </div>
      </div>

      {/* Form */}
      <form
        className="space-y-3.5"
        onSubmit={(event) => {
          void handleSubmit(onSubmit)(event);
        }}
        noValidate
      >
        {/* Email or Employee ID */}
        <FormField
          name={EMPLOYEE_LOGIN_PAGE_CONSTANTS.FORM_FIELDS.EMAIL}
          control={control}
          type="text"
          label={translateAuth(EMPLOYEE_LOGIN_PAGE_CONSTANTS.I18N_KEYS.EMAIL_LABEL, {
            defaultValue: EMPLOYEE_LOGIN_PAGE_CONSTANTS.FORM.EMAIL_LABEL,
          })}
          labelClassName="text-gray-700 block"
          placeholder={translateAuth(EMPLOYEE_LOGIN_PAGE_CONSTANTS.I18N_KEYS.EMAIL_PLACEHOLDER, {
            defaultValue: EMPLOYEE_LOGIN_PAGE_CONSTANTS.FORM.EMAIL_PLACEHOLDER,
          })}
          startIcon={<Mail className="size-4" />}
          inputClassName="h-9.5 bg-white text-gray-900 placeholder:text-gray-400 rounded-lg focus-visible:ring-2 border-gray-200 focus-visible:ring-[#155DFC]/20 focus-visible:border-[#155DFC]"
        />

        {/* Password */}
        <div className="space-y-1">
          <PasswordInput
            label={translateAuth(EMPLOYEE_LOGIN_PAGE_CONSTANTS.I18N_KEYS.PASSWORD_LABEL, {
              defaultValue: EMPLOYEE_LOGIN_PAGE_CONSTANTS.FORM.PASSWORD_LABEL,
            })}
            placeholder={translateAuth(
              EMPLOYEE_LOGIN_PAGE_CONSTANTS.I18N_KEYS.PASSWORD_PLACEHOLDER,
              {
                defaultValue: EMPLOYEE_LOGIN_PAGE_CONSTANTS.FORM.PASSWORD_PLACEHOLDER,
              },
            )}
            registration={register(EMPLOYEE_LOGIN_PAGE_CONSTANTS.FORM_FIELDS.PASSWORD)}
            error={errors.password?.message}
            showPasswordAria={EMPLOYEE_LOGIN_PAGE_CONSTANTS.FORM.SHOW_PASSWORD_ARIA}
            hidePasswordAria={EMPLOYEE_LOGIN_PAGE_CONSTANTS.FORM.HIDE_PASSWORD_ARIA}
          />

          {/* Default Password Callout Hint */}
          <div className="flex items-center gap-1.5 text-[11px] text-amber-700 bg-amber-50/70 px-2.5 py-1 rounded-md border border-amber-200/50">
            <KeyRound className="size-3 shrink-0" />
            <span>
              {translateAuth(EMPLOYEE_LOGIN_PAGE_CONSTANTS.I18N_KEYS.PASSWORD_HINT, {
                defaultValue: EMPLOYEE_LOGIN_PAGE_CONSTANTS.FORM.PASSWORD_HINT,
              })}
            </span>
          </div>
        </div>

        {/* Remember Me */}
        <div className="flex items-center justify-between text-xs pt-0.5">
          <label className="flex items-center gap-1.5 cursor-pointer text-gray-600">
            <input
              type="checkbox"
              {...register(EMPLOYEE_LOGIN_PAGE_CONSTANTS.FORM_FIELDS.REMEMBER_ME)}
              className="size-3.5 rounded border-gray-300 text-[#155DFC] focus:ring-[#155DFC] accent-[#155DFC]"
            />
            <span className="text-gray-700 text-xs">
              {EMPLOYEE_LOGIN_PAGE_CONSTANTS.FORM.REMEMBER_ME}
            </span>
          </label>
        </div>

        {/* Submit Button */}
        <Button
          type="submit"
          disabled={isLoading}
          className="w-full h-10 bg-[#155DFC] hover:bg-[#0D4ECC] text-white font-medium text-xs sm:text-sm rounded-lg shadow-md shadow-[#155DFC]/25 transition-all active:scale-[0.99] flex items-center justify-center gap-2 cursor-pointer"
        >
          {isLoading ? (
            <>
              <Loader2 className="size-4 animate-spin" />
              <span>
                {translateAuth(EMPLOYEE_LOGIN_PAGE_CONSTANTS.I18N_KEYS.SUBMITTING_BUTTON, {
                  defaultValue: EMPLOYEE_LOGIN_PAGE_CONSTANTS.FORM.SUBMITTING_BUTTON,
                })}
              </span>
            </>
          ) : (
            <>
              <Lock className="size-3.5" />
              <span>
                {translateAuth(EMPLOYEE_LOGIN_PAGE_CONSTANTS.I18N_KEYS.SUBMIT_BUTTON, {
                  defaultValue: EMPLOYEE_LOGIN_PAGE_CONSTANTS.FORM.SUBMIT_BUTTON,
                })}
              </span>
            </>
          )}
        </Button>
      </form>

      {/* Available Employees Quick-Select from localStorage */}
      <div className="bg-[#F8FAFC] border border-slate-200/80 rounded-xl p-3 sm:p-3.5 text-xs space-y-2 text-left">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5">
            <Building className="size-3 text-[#155DFC]" />
            <span className="font-bold text-gray-800 text-[11px] uppercase tracking-wider">
              {translateAuth(EMPLOYEE_LOGIN_PAGE_CONSTANTS.I18N_KEYS.LOCAL_STORAGE_TITLE, {
                defaultValue: EMPLOYEE_LOGIN_PAGE_CONSTANTS.LOCALSTORAGE_SECTION.TITLE,
              })}
            </span>
          </div>
          <span className="text-[10px] text-gray-400 font-medium">
            {storedEmployees.length}{' '}
            {EMPLOYEE_LOGIN_PAGE_CONSTANTS.LOCALSTORAGE_SECTION.REGISTERED_COUNT_SUFFIX}
          </span>
        </div>

        {storedEmployees.length === 0 ? (
          <div className="flex items-center gap-2 p-2 rounded-lg bg-amber-50 text-amber-800 text-[11px]">
            <ShieldAlert className="size-4 shrink-0 text-amber-600" />
            <span>{EMPLOYEE_LOGIN_PAGE_CONSTANTS.LOCALSTORAGE_SECTION.EMPTY_MESSAGE}</span>
          </div>
        ) : (
          <div className="space-y-1 max-h-36 overflow-y-auto pr-0.5">
            {storedEmployees.slice(0, 5).map((emp) => {
              const isSelected = selectedDemoEmail === emp.email;
              return (
                <button
                  key={emp.id || emp.employeeId}
                  type="button"
                  onClick={() => handleQuickFill(emp, true)}
                  className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg border transition-all text-left text-[11px] group cursor-pointer ${
                    isSelected
                      ? 'bg-blue-50 border-blue-300'
                      : 'hover:bg-white border-transparent hover:border-slate-200'
                  }`}
                  title={EMPLOYEE_LOGIN_PAGE_CONSTANTS.LOCALSTORAGE_SECTION.QUICK_LOGIN_TOOLTIP(
                    `${emp.firstName} ${emp.lastName}`,
                  )}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <div className="size-5 rounded-full bg-slate-200 flex items-center justify-center text-[10px] font-semibold text-slate-700 shrink-0">
                      {emp.firstName.charAt(0)}
                    </div>
                    <div className="truncate">
                      <span className="font-medium text-gray-800 group-hover:underline">
                        {emp.firstName} {emp.lastName}
                      </span>
                      <span className="text-[10px] text-gray-400 ml-1.5">({emp.employeeId})</span>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0 ml-2">
                    <span className="text-[10px] text-gray-500 font-mono hidden sm:inline">
                      {emp.email}
                    </span>
                    <ArrowRight className="size-3 text-gray-400 group-hover:text-[#155DFC] transition-colors" />
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Switch to Admin / Manager Staff Sign In */}
      <div className="pt-1 text-center space-y-1.5">
        <p className="text-xs text-gray-500">
          {translateAuth(EMPLOYEE_LOGIN_PAGE_CONSTANTS.I18N_KEYS.STAFF_LOGIN_PROMPT, {
            defaultValue: EMPLOYEE_LOGIN_PAGE_CONSTANTS.NAVIGATION.STAFF_LOGIN_PROMPT,
          })}{' '}
          <Link
            to={EMPLOYEE_LOGIN_PAGE_CONSTANTS.NAVIGATION.STAFF_LOGIN_PATH}
            className="text-[#155DFC] hover:text-[#0D4ECC] font-semibold hover:underline transition-colors inline-flex items-center gap-1"
          >
            <span>
              {translateAuth(EMPLOYEE_LOGIN_PAGE_CONSTANTS.I18N_KEYS.STAFF_LOGIN_LINK, {
                defaultValue: EMPLOYEE_LOGIN_PAGE_CONSTANTS.NAVIGATION.STAFF_LOGIN_LINK,
              })}
            </span>
            <ArrowRight className="size-3" />
          </Link>
        </p>
      </div>
    </AuthLayout>
  );
};

export default EmployeeLoginPage;
