'use client';

import { clsx } from 'clsx';
import { useMobileTier } from '@/components/mobile/mobile-tier-context';
import MobileTopBar from '@/components/mobile/shell/mobile-top-bar';
import { Suspense, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import Image from 'next/image';
import { Mail, Lock, Eye, EyeOff, AlertCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { supabase } from '@/lib/supabase/client';
import { toast } from 'sonner';
import PageLoading from '@/components/ui/page-loading';
import GoogleSignInButton from '@/components/auth/google-sign-in-button';
import { trackLoginSuccess } from '@/lib/gtag';
import { logActivity } from '@/lib/logActivity';
import ConfirmEmailPanel from '@/components/auth/confirm-email-panel';
import { resendConfirmation } from '@/lib/auth-confirm';
import { safeRedirect } from '@/lib/safe-redirect';

function LoginContent() {
  // Mobile tier (docs/mobile-tier-plan.md, wave 3): full-screen sign-in below md —
  // top bar with back, left-aligned title, form without the card frame.
  const tier = useMobileTier() !== null;
  const router = useRouter();
  const searchParams = useSearchParams();
  const redirect = safeRedirect(searchParams.get('redirect'));

  const [formData, setFormData] = useState({ email: '', password: '' });
  const [showPassword, setShowPassword] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [isLoading, setIsLoading] = useState(false);
  const [unconfirmedEmail, setUnconfirmedEmail] = useState<string | null>(null);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
    if (errors[name]) setErrors(prev => ({ ...prev, [name]: '' }));
  };

  const validationMessages = {
    emailRequired: 'Email is required',
    emailInvalid: 'Invalid email address',
    credentialRequired: 'Password is required',
  } as const;

  const validate = () => {
    const errs: Record<string, string> = {};
    if (!formData.email.trim()) errs.email = validationMessages.emailRequired;
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email)) errs.email = validationMessages.emailInvalid;
    if (!formData.password) errs.password = validationMessages.credentialRequired;
    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) return;

    setIsLoading(true);
    try {
      const { error } = await supabase.auth.signInWithPassword({
        email: formData.email,
        password: formData.password,
      });

      if (error) {
        if (error.code === 'email_not_confirmed' || /email not confirmed/i.test(error.message)) {
          // Send a fresh link and show the check-your-email screen.
          await resendConfirmation(formData.email);
          setUnconfirmedEmail(formData.email.trim());
          return;
        }
        toast.error(error.message === 'Invalid login credentials'
          ? 'Invalid email or password'
          : error.message);
        setErrors({ password: 'Invalid email or password' });
        return;
      }

      toast.success('Welcome back!');
      trackLoginSuccess({ method: 'email' });
      logActivity({ action: 'LOGIN', details: { method: 'email' } });
      router.push(redirect);
    } catch (err: any) {
      toast.error('Login failed. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  const logoSrc = process.env.NEXT_PUBLIC_LOGO_URL || '/images/logo.png';

  if (unconfirmedEmail) {
    return <ConfirmEmailPanel email={unconfirmedEmail} reason="login" onChangeEmail={() => setUnconfirmedEmail(null)} />;
  }

  return (
    <main className={clsx('min-h-screen bg-gray-50 flex items-center justify-center py-12 px-4', tier && 'max-md:block max-md:min-h-0 max-md:bg-m-surface max-md:px-0 max-md:pb-10 max-md:pt-0')}>
      {tier && <MobileTopBar title="" backHref="/" />}
      <div className={clsx('max-w-md w-full space-y-8', tier && 'max-md:space-y-6 max-md:px-6')}>
        <div className={clsx('text-center', tier && 'max-md:text-left')}>
          <Link href="/" className="inline-block">
            <Image src={logoSrc} alt="JulineMart" width={60} height={60} className={clsx('mx-auto', tier && 'max-md:mx-0 max-md:mt-2')} />
          </Link>
          <h2 className={clsx('mt-6 text-3xl font-bold text-gray-900', tier && 'max-md:mt-5 max-md:text-[28px] max-md:font-semibold max-md:leading-9 max-md:text-m-on-surface')}>Welcome back</h2>
          <p className="mt-2 text-sm text-gray-600">Sign in to your account to continue</p>
        </div>

        <div className={clsx('bg-white rounded-lg shadow-md p-8', tier && 'max-md:bg-transparent max-md:p-0 max-md:shadow-none')}>
          <div className="mb-6">
            <GoogleSignInButton text="signin" redirectTo={redirect} />
          </div>

          <div className="relative my-6">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-gray-300" />
            </div>
            <div className="relative flex justify-center text-sm">
              <span className="px-4 bg-white text-gray-500">Or continue with email</span>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-6">
            <Input
              label="Email Address"
              type="email"
              name="email"
              value={formData.email}
              onChange={handleChange}
              error={errors.email}
              startIcon={<Mail className="w-5 h-5" />}
              placeholder="you@example.com"
              fullWidth
              autoComplete="email"
              disabled={isLoading}
            />
            <Input
              label="Password"
              type={showPassword ? 'text' : 'password'}
              name="password"
              value={formData.password}
              onChange={handleChange}
              error={errors.password}
              startIcon={<Lock className="w-5 h-5" />}
              endIcon={
                <button type="button" onClick={() => setShowPassword(!showPassword)} className="focus:outline-none" tabIndex={-1}>
                  {showPassword ? <Eye className="w-5 h-5 text-gray-400" /> : <EyeOff className="w-5 h-5 text-gray-400" />}
                </button>
              }
              placeholder="Enter your password"
              fullWidth
              autoComplete="current-password"
              disabled={isLoading}
            />

            <div className="flex items-center justify-between">
              <label className="flex items-center">
                <input type="checkbox" className="w-4 h-4 text-primary-600 border-gray-300 rounded" />
                <span className="ml-2 text-sm text-gray-600">Remember me</span>
              </label>
              <Link href="/forgot-password" className="text-sm text-primary-600 hover:text-primary-700 font-medium">
                Forgot password?
              </Link>
            </div>

            <Button type="submit" variant="primary" size="lg" fullWidth isLoading={isLoading} disabled={isLoading}>
              {isLoading ? 'Signing in...' : 'Sign in'}
            </Button>
          </form>

          <div className="mt-6 text-center">
            <p className="text-sm text-gray-600">
              Don&apos;t have an account?{' '}
              <Link href="/signup" className="text-primary-600 hover:text-primary-700 font-medium">
                Sign up for free
              </Link>
            </p>
          </div>
        </div>

        <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
          <div className="flex items-start gap-3">
            <AlertCircle className="w-5 h-5 text-blue-600 flex-shrink-0 mt-0.5" />
            <div className="text-sm text-blue-800">
              <p className="font-medium mb-1">Secure Login</p>
              <p>Your password is encrypted and we never share your personal information.</p>
            </div>
          </div>
        </div>

        {tier && (
          <nav aria-label="Help" className="flex flex-wrap items-center justify-center gap-x-1 text-m-body-s text-m-on-surface-variant md:hidden">
            {[
              { href: '/contact', label: 'Contact us' },
              { href: '/page/refund_returns', label: 'Returns policy' },
              { href: '/page/terms-of-service', label: 'Terms' },
              { href: '/page/privacy-policy', label: 'Privacy' },
            ].map((link) => (
              <Link key={link.href} href={link.href} className="inline-flex min-h-12 items-center px-2 active:text-m-on-surface">
                {link.label}
              </Link>
            ))}
          </nav>
        )}

        <div className={clsx('text-center', tier && 'max-md:hidden')}>
          <Link href="/" className="inline-flex items-center text-sm text-gray-600 hover:text-gray-900">
            <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
            </svg>
            Back to home
          </Link>
        </div>
      </div>
    </main>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<PageLoading text="Loading login..." />}>
      <LoginContent />
    </Suspense>
  );
}
