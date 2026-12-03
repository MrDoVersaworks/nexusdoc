'use client';

import { useState, useEffect, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { toast } from 'sonner';
import { useAuth } from '@/hooks/useAuth';
import styles from '../auth.module.css';

function PasswordVisibilityIcon({ visible }: { visible: boolean }) {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.65"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M2.25 12c1.65-3.45 5.35-6.35 9.75-6.35s8.1 2.9 9.75 6.35c-1.65 3.45-5.35 6.35-9.75 6.35S3.9 15.45 2.25 12Z" />
      {visible ? (
        <>
          <circle cx="12" cy="12" r="3.05" />
          <path d="m4 4 16 16" />
        </>
      ) : (
        <>
          <circle cx="12" cy="12" r="3.05" />
          <circle cx="12" cy="12" r="1.15" fill="currentColor" stroke="none" />
        </>
      )}
    </svg>
  );
}

export default function LoginPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [hydrated, setHydrated] = useState(false);
  const { login, isAuthenticated } = useAuth();
  const router = useRouter();

  useEffect(() => {
    setHydrated(true);
    if (isAuthenticated) router.replace('/dashboard');
  }, [isAuthenticated, router]);

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError('');
    setIsSubmitting(true);
    try {
      await login(email, password);
      toast.success('Welcome back!');
      router.push('/dashboard');
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Login failed. Please check your credentials and try again.';
      setError(message);
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <main className={styles.authPage}>
      <div className={styles.authCard}>
        <div className={styles.authLogo}>
          <h1><span className="gradient-text">NexusDoc</span></h1>
          <p>Sign in to your account</p>
        </div>

        <form className={styles.authForm} onSubmit={handleSubmit} id="login-form">
          {error && <div className={styles.authError} role="alert">{error}</div>}

          <div className={styles.authFormGroup}>
            <label htmlFor="login-email">Email</label>
            <input
              id="login-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              required
              autoComplete="email"
            />
          </div>

          <div className={styles.authFormGroup}>
            <label htmlFor="login-password">Password</label>
            <div className={styles.passwordField}>
              <input
                id="login-password"
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                required
                autoComplete="current-password"
              />
              <button
                type="button"
                className={styles.passwordToggle}
                onClick={() => setShowPassword((visible) => !visible)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                aria-pressed={showPassword}
                disabled={!hydrated}
                title={showPassword ? 'Hide password' : 'Show password'}
              >
                <PasswordVisibilityIcon visible={showPassword} />
              </button>
            </div>
          </div>

          <button
            type="submit"
            className={`btn btn-primary ${styles.authSubmitBtn}`}
            disabled={isSubmitting}
            id="login-submit"
          >
            {isSubmitting ? 'Signing in...' : 'Sign In'}
          </button>
        </form>

        <div className={styles.authFooter}>
          Don&apos;t have an account? <Link href="/register">Create one</Link>
        </div>
      </div>
    </main>
  );
}
