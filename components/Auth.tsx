
import React, { useState } from 'react';
import { Logo } from '../constants';

interface AuthProps {
  initialMode: 'login' | 'signup';
  onSuccess: (email: string, isNewUser: boolean) => void;
  onCancel: () => void;
}

export const Auth: React.FC<AuthProps> = ({ initialMode, onSuccess, onCancel }) => {
  const [mode, setMode] = useState<'login' | 'signup'>(initialMode);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const validateEmail = (email: string) => {
    return String(email)
      .toLowerCase()
      .match(
        /^(([^<>()[\]\\.,;:\s@"]+(\.[^<>()[\]\\.,;:\s@"]+)*)|(".+"))@((\[[0-9]{1,3}\.[0-9]{1,3}\.[0-9]{1,3}\.[0-9]{1,3}\])|(([a-zA-Z\-0-9]+\.)+[a-zA-Z]{2,}))$/
      );
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!validateEmail(email)) {
      setError('Please enter a valid email address.');
      return;
    }

    if (password.length < 8) {
      setError('Password must be at least 8 characters long.');
      return;
    }

    setIsLoading(true);
    // Simulate API call
    setTimeout(() => {
      setIsLoading(false);
      onSuccess(email, mode === 'signup');
    }, 1200);
  };

  const handleGoogleAuth = () => {
    setIsLoading(true);
    // Simulate Google login
    setTimeout(() => {
      setIsLoading(false);
      onSuccess('demo.user@gmail.com', mode === 'signup');
    }, 1500);
  };

  return (
    <div className="min-h-screen bg-background-dark flex flex-col items-center justify-center p-6 relative overflow-hidden">
      {/* Decorative Orbs */}
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[800px] h-[800px] bg-primary/10 blur-[150px] rounded-full -z-10" />
      
      <div className="w-full max-w-md flex flex-col gap-8 animate-in fade-in zoom-in-95 duration-500">
        <div className="flex flex-col items-center gap-4">
          <div className="cursor-pointer" onClick={onCancel}>
            <Logo />
          </div>
          <h1 className="text-3xl font-black text-white tracking-tight">
            {mode === 'login' ? 'Welcome back' : 'Create your account'}
          </h1>
          <p className="text-slate-400 text-sm text-center">
            {mode === 'login' 
              ? 'Enter your details to access your dashboard' 
              : 'Join thousands of product managers today'}
          </p>
        </div>

        <div className="bg-card-dark border border-border-dark rounded-3xl p-8 shadow-2xl">
          <div className="flex flex-col gap-4">
            <button 
              onClick={handleGoogleAuth}
              disabled={isLoading}
              className="flex items-center justify-center gap-3 w-full h-12 bg-white text-slate-900 rounded-xl font-bold hover:bg-slate-100 transition-all disabled:opacity-50"
            >
              <svg className="size-5" viewBox="0 0 24 24">
                <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4"/>
                <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/>
                <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z" fill="#FBBC05"/>
                <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"/>
              </svg>
              Continue with Google
            </button>

            <div className="flex items-center gap-4 my-2">
              <div className="h-px flex-1 bg-border-dark" />
              <span className="text-xs text-slate-500 font-bold uppercase tracking-widest">or</span>
              <div className="h-px flex-1 bg-border-dark" />
            </div>

            <form onSubmit={handleSubmit} className="flex flex-col gap-4">
              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-400 uppercase tracking-wider ml-1">Email address</label>
                <input 
                  type="email"
                  required
                  disabled={isLoading}
                  placeholder="name@company.com"
                  className="w-full h-12 bg-background-dark border border-border-dark rounded-xl px-4 text-white focus:outline-none focus:border-primary transition-all placeholder:text-slate-600"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </div>

              <div className="space-y-1">
                <div className="flex justify-between items-center ml-1">
                  <label className="text-xs font-bold text-slate-400 uppercase tracking-wider">Password</label>
                  {mode === 'login' && (
                    <button type="button" className="text-[10px] text-primary hover:underline font-bold">Forgot password?</button>
                  )}
                </div>
                <input 
                  type="password"
                  required
                  disabled={isLoading}
                  placeholder="••••••••"
                  className="w-full h-12 bg-background-dark border border-border-dark rounded-xl px-4 text-white focus:outline-none focus:border-primary transition-all placeholder:text-slate-600"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
              </div>

              {error && (
                <div className="text-xs text-red-400 font-medium bg-red-400/10 p-3 rounded-lg border border-red-400/20">
                  {error}
                </div>
              )}

              <button 
                type="submit"
                disabled={isLoading}
                className="w-full h-14 bg-primary text-white rounded-xl font-bold text-lg mt-2 hover:bg-primary/90 transition-all shadow-xl shadow-primary/20 flex items-center justify-center disabled:opacity-50"
              >
                {isLoading ? (
                  <div className="size-6 border-2 border-white/20 border-t-white rounded-full animate-spin" />
                ) : (
                  mode === 'login' ? 'Log in' : 'Create account'
                )}
              </button>
            </form>
          </div>
        </div>

        <div className="flex justify-center gap-2 text-sm font-medium">
          <span className="text-slate-500">
            {mode === 'login' ? "Don't have an account?" : "Already have an account?"}
          </span>
          <button 
            onClick={() => setMode(mode === 'login' ? 'signup' : 'login')}
            className="text-primary hover:text-primary/80 transition-colors font-bold"
          >
            {mode === 'login' ? 'Sign up' : 'Log in'}
          </button>
        </div>

        <button 
          onClick={onCancel}
          className="text-slate-500 hover:text-white transition-colors text-xs font-bold flex items-center justify-center gap-2"
        >
          <span className="material-symbols-outlined text-sm">arrow_back</span>
          Back to homepage
        </button>
      </div>
    </div>
  );
};
