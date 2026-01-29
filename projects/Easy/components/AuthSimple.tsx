import React, { useState } from 'react';
import { supabase } from '../lib/supabase_admin';

interface AuthSimpleProps {
  onSuccess: (email: string) => void;
  onCancel: () => void;
}

export const AuthSimple: React.FC<AuthSimpleProps> = ({ onSuccess, onCancel }) => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    try {
      console.log('Simple auth attempt for:', email);
      
      // Direct Supabase auth call
      const { data, error } = await supabase.auth.signInWithPassword({
        email,
        password,
      });

      console.log('Simple auth result:', { data, error });

      if (error) {
        throw error;
      }

      if (data.user) {
        console.log('Simple auth success! User:', data.user);
        console.log('Calling onSuccess callback...');
        onSuccess(email, false); // Always false for simple login (not signup)
        console.log('onSuccess callback completed');
      } else {
        setError('No user returned');
      }
    } catch (error: any) {
      console.error('Simple auth error:', error);
      setError(error.message || 'Login failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#101622] text-white flex items-center justify-center p-6">
      <div className="w-full max-w-md bg-[#192233] rounded-2xl p-8 border border-[#324467]">
        <h2 className="text-2xl font-bold mb-6">Simple Login Test</h2>
        
        {error && (
          <div className="bg-red-500/20 border border-red-500 text-red-400 px-4 py-3 rounded-lg mb-4">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <input
              type="email"
              placeholder="Email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full bg-[#101622] border border-[#324467] rounded-lg px-4 py-3 text-white"
              required
            />
          </div>
          
          <div>
            <input
              type="password"
              placeholder="Password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full bg-[#101622] border border-[#324467] rounded-lg px-4 py-3 text-white"
              required
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-[#135bec] hover:bg-[#135bec]/90 text-white font-bold py-3 rounded-lg disabled:opacity-50"
          >
            {loading ? 'Logging in...' : 'Login'}
          </button>
        </form>

        <button
          onClick={onCancel}
          className="w-full mt-4 text-center text-gray-400 hover:text-white"
        >
          Cancel
        </button>
      </div>
    </div>
  );
};
