'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { btnPrimaryCls, inputCls, labelCls } from '@/components/ui/Primitives';

export default function ResetPasswordPage() {
  const router = useRouter();
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const supabase = createClient();
    if (!supabase) {
      setError('Supabase is not configured.');
      return;
    }
    setLoading(true);
    const { error: err } = await supabase.auth.updateUser({ password });
    setLoading(false);
    if (err) {
      setError(err.message);
      return;
    }
    router.push('/');
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-[var(--bg-primary)]">
      <div className="w-full max-w-md ncc-card p-6 sm:p-8">
        <h1 className="text-xl font-bold mb-1">Reset Password</h1>
        <p className="text-xs text-[var(--text-secondary)] mb-5">Enter your new password below.</p>
        {error && <div className="mb-3 p-3 rounded-xl bg-red-600/15 border border-red-500/40 text-xs text-red-300">{error}</div>}
        <form onSubmit={handleReset} className="space-y-4">
          <div>
            <label className={labelCls}>New Password</label>
            <input type="password" required minLength={6} value={password} onChange={(e) => setPassword(e.target.value)} className={inputCls} />
          </div>
          <button type="submit" disabled={loading} className={btnPrimaryCls + ' w-full'}>
            {loading ? 'Updating...' : 'Update Password'}
          </button>
        </form>
      </div>
    </div>
  );
}
