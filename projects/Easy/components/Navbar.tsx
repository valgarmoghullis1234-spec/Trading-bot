
import React, { useState, useEffect } from 'react';
import { Logo } from '../constants';

interface NavbarProps {
  onGetStarted: () => void;
  onLogin: () => void;
  user: { email: string; full_name?: string } | null;
}

export const Navbar: React.FC<NavbarProps> = ({ onGetStarted, onLogin, user }) => {
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const handleScroll = () => setScrolled(window.scrollY > 20);
    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  return (
    <nav className={`fixed top-0 left-0 right-0 z-50 transition-all duration-300 ${scrolled ? 'glass-effect border-b border-border-dark' : 'bg-transparent'}`}>
      <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between">
        <div className="flex items-center gap-2 group cursor-pointer" onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}>
          <Logo />
          <span className="text-xl font-bold tracking-tight">Prioritize</span>
        </div>
        
        <div className="hidden md:flex items-center gap-8">
          <a href="#features" className="text-sm font-medium text-slate-300 hover:text-primary transition-colors">Features</a>
          <a href="#demo" className="text-sm font-medium text-slate-300 hover:text-primary transition-colors">Demo</a>
          <div className="h-4 w-px bg-border-dark mx-2" />
          
          {user ? (
            <div className="flex items-center gap-4">
              <span className="text-sm text-slate-400">Hi, <span className="text-white font-medium">{user.email?.split('@')[0] || user.full_name || 'User'}</span></span>
              <button 
                onClick={onGetStarted}
                className="px-5 py-2 bg-primary hover:bg-primary/90 rounded-lg text-sm font-bold transition-all shadow-lg shadow-primary/20"
              >
                Dashboard
              </button>
            </div>
          ) : (
            <>
              <button 
                onClick={onLogin}
                className="text-sm font-bold text-slate-300 hover:text-white transition-colors"
              >
                Login
              </button>
              <button 
                onClick={onGetStarted}
                className="px-5 py-2 bg-primary hover:bg-primary/90 rounded-lg text-sm font-bold transition-all shadow-lg shadow-primary/20"
              >
                Get Started
              </button>
            </>
          )}
        </div>

        <button className="md:hidden text-white">
          <span className="material-symbols-outlined">menu</span>
        </button>
      </div>
    </nav>
  );
};
