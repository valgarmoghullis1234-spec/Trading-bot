
import React, { useState } from 'react';
import { Logo } from '../constants';
import { signUp, signIn, signInWithGoogle } from '../lib/auth';
import { supabase } from '../lib/supabase_admin';

interface AuthProps {
  initialMode: 'login' | 'signup';
  onSuccess: (email: string, isNewUser: boolean) => void;
  onCancel: () => void;
}

export const Auth: React.FC<AuthProps> = ({ initialMode, onSuccess, onCancel }) => {
  const [mode, setMode] = useState<'login' | 'signup'>(initialMode);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const validateEmail = (email: string) => {
    return String(email)
      .toLowerCase()
      .match(
        /^(([^<>()[\]\\.,;:\s@"]+(\.[^<>()[\]\\.,;:\s@"]+)*)|(".+"))@((\[[0-9]{1,3}\.[0-9]{1,3}\.[0-9]{1,3}\.[0-9]{1,3}\])|(([a-zA-Z\-0-9]+\.)+[a-zA-Z]{2,}))$/
      );
  };

  const validatePassword = (password: string) => {
    // At least 8 characters, uppercase, lowercase, digit, and symbol
    const hasUpperCase = /[A-Z]/.test(password);
    const hasLowerCase = /[a-z]/.test(password);
    const hasDigit = /\d/.test(password);
    const hasSymbol = /[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]/.test(password);
    
    return password.length >= 8 && hasUpperCase && hasLowerCase && hasDigit && hasSymbol;
  };

  const checkUserExists = async (email: string) => {
    try {
      // Simple approach: Try to find user by checking profiles table first
      const { data: profileData, error: profileError } = await supabase
        .from('profiles')
        .select('email')
        .eq('email', email)
        .maybeSingle();
      
      if (profileData) {
        return true; // User exists in profiles
      }
      
      // If not in profiles, check by attempting sign-in with wrong password
      try {
        await supabase.auth.signInWithPassword({ email, password: 'definitely-wrong-password' });
        return false; // This shouldn't happen
      } catch (error: any) {
        // If error is about invalid credentials, user exists
        const errorMessages = [
          'Invalid login credentials',
          'Invalid credentials',
          'Wrong password'
        ];
        
        return errorMessages.some(msg => 
          error.message?.toLowerCase().includes(msg.toLowerCase())
        );
      }
    } catch {
      return false;
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!validateEmail(email)) {
      setError('Please enter a valid email address.');
      return;
    }

    if (!validatePassword(password)) {
      setError('Password must be at least 8 characters with uppercase, lowercase, digit, and symbol.');
      return;
    }

    setIsLoading(true);
    
    // Add timeout to prevent infinite loading
    const timeoutId = setTimeout(() => {
      setIsLoading(false);
      setError('Login taking too long. Please check your internet connection and try again.');
    }, 30000); // 30 second timeout

    try {
      console.log('Starting authentication...', mode);
      
      if (mode === 'signup') {
        console.log('Attempting signup...');
        await signUp(email, password, email.split('@')[0]);
        clearTimeout(timeoutId);
        console.log('Signup successful');
        onSuccess(email, true);
      } else {
        console.log('Attempting login...');
        const result = await signIn(email, password);
        clearTimeout(timeoutId);
        console.log('Login successful:', result);
        if (result.user) {
          onSuccess(email, false);
        }
      }
    } catch (error: any) {
      clearTimeout(timeoutId);
      console.error('Authentication error:', error);
      if (error.message.includes('Invalid login credentials') || 
                 error.message.includes('Invalid credentials')) {
        setError('Invalid email or password. Please check your credentials and try again.');
      } else if (error.message.includes('Email not confirmed')) {
        setError('Please check your email for confirmation link, or contact support.');
      } else {
        setError(error.message || 'Authentication failed. Please try again.');
      }
    } finally {
      clearTimeout(timeoutId);
      setIsLoading(false);
    }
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
                <div className="relative">
                  <input 
                    type={showPassword ? "text" : "password"}
                    required
                    disabled={isLoading}
                    placeholder="••••••••"
                    className="w-full h-12 bg-background-dark border border-border-dark rounded-xl px-4 pr-12 text-white focus:outline-none focus:border-primary transition-all placeholder:text-slate-600"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white transition-colors"
                  >
                    {showPassword ? (
                      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l3.59 3.59m0 0A9.953 9.953 0 0112 5c4.478 0 8.268 2.943 9.543 7a10.025 10.025 0 01-4.132 5.411m0 0L21 21" />
                      </svg>
                    ) : (
                      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                      </svg>
                    )}
                  </button>
                </div>
                {mode === 'signup' && (
                  <div className="text-xs text-slate-500 mt-1">
                    Must contain: 8+ chars, uppercase, lowercase, digit, symbol
                  </div>
                )}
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
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M10 19l-7-7m0 0l7-7m-7 7h18" />
          </svg>
          Back to homepage
        </button>
      </div>
    </div>
  );
};
