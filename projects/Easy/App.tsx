import React, { useState, useEffect } from 'react';
import { Navbar } from './components/Navbar';
import { Hero } from './components/Hero';
import { Features } from './components/Features';
import { InteractiveDemo } from './components/InteractiveDemo';
import { Showcase } from './components/Showcase';
import { CTA } from './components/CTA';
import { Footer } from './components/Footer';
import { Auth } from './components/Auth';
import { Onboarding } from './components/Onboarding';
import { Dashboard } from './components/Dashboard';
import { Projects } from './components/Projects';
import { AuthProvider, useAuth } from './contexts/AuthContext';

const AppContent: React.FC = () => {
  const { user, profile, loading } = useAuth();
  const [view, setView] = useState<'landing' | 'auth' | 'onboarding' | 'dashboard' | 'projects'>('landing');
  const [authMode, setAuthMode] = useState<'login' | 'signup'>('signup');
  const [initialCheckDone, setInitialCheckDone] = useState(false);

  // Save current view to localStorage when it changes (except landing)
  useEffect(() => {
    if (view !== 'landing') {
      localStorage.setItem('lastView', view);
    } else {
      localStorage.removeItem('lastView');
    }
  }, [view]);

  // Check user authentication and onboarding status on initial load
  useEffect(() => {
    if (!loading && !initialCheckDone) {
      const checkAuthAndRedirect = async () => {
        console.log('🔍 Checking authentication status...');
        
        if (user) {
          console.log('✅ User is authenticated:', user.email);
          try {
            const { hasCompletedOnboarding } = await import('./lib/onboarding');
            const completed = await hasCompletedOnboarding();
            
            if (completed) {
              console.log('✅ User completed onboarding, redirecting to dashboard');
              setView('dashboard');
            } else {
              console.log('⚠️ User has not completed onboarding, redirecting to onboarding');
              setView('onboarding');
            }
          } catch (error) {
            console.error('❌ Error checking onboarding status:', error);
            setView('onboarding');
          }
        } else {
          console.log('⚠️ User not authenticated, staying on landing page');
          setView('landing');
        }
        setInitialCheckDone(true);
      };
      
      checkAuthAndRedirect();
    }
  }, [user, loading, initialCheckDone]);

  // Handle auth state changes - redirect to login if user logs out (but not if user is intentionally going to auth)
  useEffect(() => {
    if (!loading && initialCheckDone && !user && view !== 'landing' && view !== 'auth') {
      console.log('User logged out, redirecting to landing page');
      setView('landing');
    }
  }, [user, loading, view, initialCheckDone]);

  const handleStartOnboarding = () => {
    if (user) {
      // If user is logged in, check onboarding status and redirect appropriately
      const checkOnboardingAndRedirect = async () => {
        try {
          const { hasCompletedOnboarding } = await import('./lib/onboarding');
          const completed = await hasCompletedOnboarding();
          
          if (completed) {
            setView('dashboard');
          } else {
            setView('onboarding');
          }
        } catch (error) {
          console.error('Error checking onboarding status:', error);
          setView('onboarding');
        }
      };
      
      checkOnboardingAndRedirect();
    } else {
      // If user is not logged in, show signup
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

  const handleAuthComplete = async (email: string, isNewUser: boolean = false) => {
    console.log('handleAuthComplete called with:', { email, isNewUser, user: !!user });
    
    if (isNewUser) {
      console.log('New user, setting view to onboarding');
      setView('onboarding');
      return;
    }
    
    // For existing users, check onboarding status directly using auth state
    const checkOnboardingAndRedirect = async () => {
      try {
        // Get current user directly from auth
        const { getCurrentUser } = await import('./lib/auth');
        const currentUser = await getCurrentUser();
        
        if (!currentUser) {
          console.log('No current user found, waiting...');
          // Wait a bit and try again
          setTimeout(checkOnboardingAndRedirect, 500);
          return;
        }
        
        console.log('Current user found:', currentUser.id);
        
        // Check onboarding status
        const { hasCompletedOnboarding } = await import('./lib/onboarding');
        const completed = await hasCompletedOnboarding();
        console.log('Onboarding completed:', completed);
        
        if (completed) {
          console.log('User completed onboarding, showing dashboard');
          setView('dashboard');
        } else {
          console.log('User has not completed onboarding, showing questionnaire');
          setView('onboarding');
        }
      } catch (error) {
        console.error('Error checking onboarding status:', error);
        // Default to onboarding if there's an error
        setView('onboarding');
      }
    };
    
    // Start checking immediately
    checkOnboardingAndRedirect();
  };

  const handleQuestionnaireComplete = () => {
    setView('dashboard');
  };

  if (loading || !initialCheckDone) {
    return (
      <div className="min-h-screen bg-[#101622] text-white flex items-center justify-center">
        <div className="text-center">
          <div className="w-12 h-12 border-4 border-primary border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
          <p className="text-lg">Loading...</p>
        </div>
      </div>
    );
  }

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
    return <Onboarding onComplete={handleQuestionnaireComplete} />;
  }

  if (view === 'dashboard') {
    return <Dashboard onViewChange={setView} />;
  }

  if (view === 'projects') {
    return <Projects onViewChange={setView} />;
  }

  return (
    <div className="min-h-screen flex flex-col scroll-smooth">
      <Navbar onGetStarted={handleStartOnboarding} onLogin={handleLoginClick} user={profile} />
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

const App: React.FC = () => {
  return (
    <AuthProvider>
      <AppContent />
    </AuthProvider>
  );
};

export default App;
