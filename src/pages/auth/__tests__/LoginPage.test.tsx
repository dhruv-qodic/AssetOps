import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest';
import { render, screen, waitFor, act } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import LoginPage from '@/pages/auth/LoginPage';
import { useAuthStore } from '@/store/useAuthStore';

describe('LoginPage Component', () => {
  beforeEach(() => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    useAuthStore.setState({
      user: null,
      isAuthenticated: false,
      isLoading: false,
      error: null,
      registeredUsers: [],
    });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('should render form controls, registration/employee links, and no demo accounts section', () => {
    render(
      <MemoryRouter initialEntries={['/login']}>
        <LoginPage />
      </MemoryRouter>,
    );

    expect(screen.getByRole('heading', { name: /welcome back/i })).toBeInTheDocument();
    expect(screen.getByPlaceholderText(/enter your email address/i)).toBeInTheDocument();
    expect(screen.getByPlaceholderText(/enter your password/i)).toBeInTheDocument();
    expect(screen.getByRole('checkbox', { name: /remember me/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /sign in/i })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /create one/i })).toHaveAttribute('href', '/register');
    expect(screen.getByRole('link', { name: /employee login/i })).toHaveAttribute(
      'href',
      '/employee/login',
    );
    expect(screen.queryByText(/demo accounts/i)).not.toBeInTheDocument();
  });

  it('should toggle password visibility when eye button is clicked', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    render(
      <MemoryRouter initialEntries={['/login']}>
        <LoginPage />
      </MemoryRouter>,
    );

    const passwordInput = screen.getByPlaceholderText(/enter your password/i);
    expect(passwordInput).toHaveAttribute('type', 'password');

    const toggleButton = screen.getByRole('button', { name: /show password/i });
    await user.click(toggleButton);

    expect(passwordInput).toHaveAttribute('type', 'text');
    expect(screen.getByRole('button', { name: /hide password/i })).toBeInTheDocument();
  });

  it('should display validation error messages when submitting empty form', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    render(
      <MemoryRouter initialEntries={['/login']}>
        <LoginPage />
      </MemoryRouter>,
    );

    const submitButton = screen.getByRole('button', { name: /sign in/i });
    await user.click(submitButton);

    await waitFor(() => {
      expect(screen.getByText(/email address is required/i)).toBeInTheDocument();
      expect(screen.getByText(/password is required/i)).toBeInTheDocument();
    });
  });

  it('should display auth error banner when store contains error message', () => {
    useAuthStore.setState({
      error: 'Invalid email address or password. Please try again.',
    });

    render(
      <MemoryRouter initialEntries={['/login']}>
        <LoginPage />
      </MemoryRouter>,
    );

    expect(
      screen.getByText('Invalid email address or password. Please try again.'),
    ).toBeInTheDocument();
  });

  it('should authenticate a registered user and navigate to dashboard', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });

    await act(async () => {
      const regPromise = useAuthStore.getState().register({
        name: 'Jane Manager',
        email: 'jane@assetops.com',
        password: 'Password1!',
        confirmPassword: 'Password1!',
        role: 'MANAGER',
      });
      await vi.advanceTimersByTimeAsync(400);
      await regPromise;
    });

    render(
      <MemoryRouter
        initialEntries={[{ pathname: '/login', state: { registeredEmail: 'jane@assetops.com' } }]}
      >
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/" element={<div>Dashboard Home</div>} />
        </Routes>
      </MemoryRouter>,
    );

    const emailInput = screen.getByPlaceholderText(/enter your email address/i);
    expect(emailInput).toHaveValue('jane@assetops.com');

    const passwordInput = screen.getByPlaceholderText(/enter your password/i);
    await user.type(passwordInput, 'Password1!');

    await act(async () => {
      await user.click(screen.getByRole('button', { name: /sign in/i }));
      await vi.advanceTimersByTimeAsync(500);
    });

    await waitFor(() => {
      expect(screen.getByText('Dashboard Home')).toBeInTheDocument();
    });
  });

  it('should redirect Admin to / when logging in even if previous session state was an employee path', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });

    render(
      <MemoryRouter
        initialEntries={[
          {
            pathname: '/login',
            state: { from: { pathname: '/employee/dashboard' } },
          },
        ]}
      >
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/" element={<div>Admin Dashboard Home</div>} />
          <Route path="/employee/dashboard" element={<div>Employee Dashboard Home</div>} />
        </Routes>
      </MemoryRouter>,
    );

    await user.type(screen.getByPlaceholderText(/enter your email address/i), 'admin@assetops.com');
    await user.type(screen.getByPlaceholderText(/enter your password/i), 'password123');

    await act(async () => {
      await user.click(screen.getByRole('button', { name: /sign in/i }));
      await vi.advanceTimersByTimeAsync(500);
    });

    // Admin should immediately be redirected to '/' without showing Employee view
    await waitFor(() => {
      expect(screen.getByText('Admin Dashboard Home')).toBeInTheDocument();
      expect(screen.queryByText('Employee Dashboard Home')).not.toBeInTheDocument();
    });
  });
});
