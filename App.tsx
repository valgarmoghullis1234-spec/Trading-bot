
import React, { useState } from 'react';
import { Navbar } from './components/Navbar';
import { Hero } from './components/Hero';
import { Features } from './components/Features';
import { InteractiveDemo } from './components/InteractiveDemo';
import { Showcase } from './components/Showcase';
import { CTA } from './components/CTA';
import { Footer } from './components/Footer';
import { Onboarding } from './components/Onboarding';
import { Auth } from './components/Auth';

const App: React.FC = () => {
  const [view, setView] = useState<'landing' | 'auth' | 'onboarding'>('landing');
  const [authMode, setAuthMode] = useState<'login' | 'signup'>('signup');
  const [user, setUser] = useState<{ email: string } | null>(null);

  const handleStartOnboarding = () => {
    if (user) {
      setView('onboarding');
    } else {
      setAuthMode('signup');
      setView('auth');
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleLoginClick = () => {
    setAuthMode('login');
    setView('auth');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleAuthComplete = (email: string, isNewUser: boolean) => {
    setUser({ email });
    if (isNewUser) {
      setView('onboarding');
    } else {
      setView('landing');
    }
  };

  if (view === 'auth') {
    return (
      <Auth 
        initialMode={authMode} 
        onSuccess={handleAuthComplete} 
        onCancel={() => setView('landing')} 
      />
    );
  }

  if (view === 'onboarding') {
    return <Onboarding onComplete={() => setView('landing')} />;
  }

  return (
    <div className="min-h-screen flex flex-col scroll-smooth">
      <Navbar onGetStarted={handleStartOnboarding} onLogin={handleLoginClick} user={user} />
      <main className="flex-1">
        <Hero onGetStarted={handleStartOnboarding} />
        <Features />
        <InteractiveDemo />
        <Showcase />
        <CTA onGetStarted={handleStartOnboarding} />
      </main>
      <Footer />
    </div>
  );
};

export default App;
