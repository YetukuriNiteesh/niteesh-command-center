'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/client';
import { btnPrimaryCls, inputCls, labelCls } from '@/components/ui/Primitives';

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setMessage(null);
    const supabase = createClient();
    if (!supabase) {
      setError('Supabase is not configured.');
      return;
    }
    setLoading(true);
    const { error: err } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/reset-password`,
    });
    setLoading(false);
    if (err) {
      setError(err.message);
      return;
    }
    setMessage('Password reset link sent to your email.');
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-[var(--bg-primary)]">
      <div className="w-full max-w-md ncc-card p-6 sm:p-8">
        <h1 className="text-xl font-bold mb-1">Forgot Password</h1>
        <p className="text-xs text-[var(--text-secondary)] mb-5">
          Enter your email to receive a password reset link.
        </p>
        {error && <div className="mb-3 p-3 rounded-xl bg-red-600/15 border border-red-500/40 text-xs text-red-300">{error}</div>}
        {message && <div className="mb-3 p-3 rounded-xl bg-emerald-600/15 border border-emerald-500/40 text-xs text-emerald-300">{message}</div>}
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className={labelCls}>Email</label>
            <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} className={inputCls} />
          </div>
          <button type="submit" disabled={loading} className={btnPrimaryCls + ' w-full'}>
            {loading ? 'Sending...' : 'Send Reset Link'}
          </button>
        </form>
        <p className="text-xs text-center mt-4">
          <Link href="/login" className="text-red-400 hover:underline">Back to Sign In</Link>
        </p>
      </div>
    </div>
  );
}
