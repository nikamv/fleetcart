import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { useNavigate, Navigate } from 'react-router-dom';
import { zodResolver } from '@hookform/resolvers/zod';
import { loginSchema } from '@fleetcart/validation';
import { Button, FormField, TextInput } from '../components/UI.jsx';
import { useAuth } from '../lib/auth.jsx';

export default function LoginPage() {
  const [error, setError] = useState('');
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm({ resolver: zodResolver(loginSchema) });

  if (user) return <Navigate to="/" replace />;

  const onSubmit = async (values) => {
    setError('');
    try {
      await login(values);
      navigate('/', { replace: true });
    } catch (e) {
      setError(e.userMessage ?? 'Login failed');
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center p-4">
      <form onSubmit={handleSubmit(onSubmit)} className="w-full max-w-sm space-y-4 rounded-xl border border-slate-200 bg-surface p-6">
        <div>
          <h1 className="text-xl font-bold">FLEET<span className="text-brand-500">CART</span> Branch</h1>
          <p className="mt-1 text-xs text-slate-500">Sign in with credentials created by the Owner.</p>
        </div>
        <FormField label="Email" htmlFor="email" error={errors.email?.message}>
          <TextInput id="email" type="email" autoComplete="username" invalid={!!errors.email} {...register('email')} />
        </FormField>
        <FormField label="Password" htmlFor="password" error={errors.password?.message}>
          <TextInput id="password" type="password" autoComplete="current-password" invalid={!!errors.password} {...register('password')} />
        </FormField>
        <Button type="submit" disabled={isSubmitting}>{isSubmitting ? 'Signing in...' : 'Sign in'}</Button>
        {error && <p role="alert" className="rounded bg-red-500/10 p-2 text-xs text-red-300">{error}</p>}
      </form>
    </div>
  );
}
