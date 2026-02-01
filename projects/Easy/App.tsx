import React, { useState, useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { Auth } from './components/Auth';
import { Onboarding } from './components/Onboarding';
import { Dashboard } from './components/Dashboard';
import { Projects } from './components/Projects';
import { Landing } from './components/Landing';
import { AboutUs } from './components/AboutUs';
import { FeaturesPage } from './components/FeaturesPage';
import { Contact } from './components/Contact';
import { Careers } from './components/Careers';
import { Blog } from './components/Blog';
import { TermsOfService } from './components/TermsOfService';
import { PrivacyPolicy } from './components/PrivacyPolicy';
import { CookiePolicy } from './components/CookiePolicy';
import { Security } from './components/Security';
import { RiceScoringGuide } from './components/blog/RiceScoringGuide';
import { TeamAlignmentPriorities } from './components/blog/TeamAlignmentPriorities';
import { CommonMistakes } from './components/blog/CommonMistakes';
import { DataDrivenDecisions } from './components/blog/DataDrivenDecisions';
import { ProductRoadmap } from './components/blog/ProductRoadmap';
import { UserFeedback } from './components/blog/UserFeedback';
import { ProductMetrics } from './components/blog/ProductMetrics';
import { AgilePrioritization } from './components/blog/AgilePrioritization';
import { CustomerDevelopment } from './components/blog/CustomerDevelopment';
import { StakeholderManagement } from './components/blog/StakeholderManagement';
import { FeatureFlagging } from './components/blog/FeatureFlagging';
import { ProductLedGrowth } from './components/blog/ProductLedGrowth';
import { handleOAuthCallback } from './lib/auth';

// Protected route component for authenticated users
const ProtectedRoute: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, loading } = useAuth();
  
  if (loading) {
    return (
      <div className="min-h-screen bg-[#101622] text-white flex items-center justify-center">
        <div className="text-center">
          <div className="w-12 h-12 border-4 border-primary border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
          <p className="text-lg">Loading...</p>
        </div>
      </div>
    );
  }
  
  if (!user) {
    return <Navigate to="/auth" replace />;
  }
  
  return <>{children}</>;
};

// Auth redirect component
const AuthRedirect: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, loading } = useAuth();
  
  if (loading) {
    return (
      <div className="min-h-screen bg-[#101622] text-white flex items-center justify-center">
        <div className="text-center">
          <div className="w-12 h-12 border-4 border-primary border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
          <p className="text-lg">Loading...</p>
        </div>
      </div>
    );
  }
  
  if (user) {
    return <Navigate to="/dashboard" replace />;
  }
  
  return <>{children}</>;
};

// OAuth Callback component
const OAuthCallback: React.FC = () => {
  const { user, loading } = useAuth();
  const [processing, setProcessing] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const processCallback = async () => {
      try {
        console.log('Processing OAuth callback...');
        console.log('Current URL:', window.location.href);
        
        // Check if we have hash fragments with tokens
        if (window.location.hash && window.location.hash.includes('access_token')) {
          console.log('Hash tokens detected, processing...');
          await handleOAuthCallback();
        }
        
        // Wait a moment for auth state to update
        setTimeout(() => {
          setProcessing(false);
          // Check if user is authenticated after processing
          if (user) {
            window.location.href = '/dashboard';
          } else {
            setError('Authentication failed - no user session found');
          }
        }, 2000);
      } catch (err: any) {
        console.error('OAuth callback error:', err);
        setError(err.message || 'Authentication failed');
        setProcessing(false);
      }
    };

    processCallback();
  }, [user]);

  if (processing) {
    return (
      <div className="min-h-screen bg-[#101622] text-white flex items-center justify-center">
        <div className="text-center">
          <div className="w-12 h-12 border-4 border-primary border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
          <p className="text-lg">Completing authentication...</p>
          <p className="text-sm text-gray-400 mt-2">Please wait while we set up your account</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-[#101622] text-white flex items-center justify-center">
        <div className="text-center max-w-md">
          <div className="text-red-400 mb-4">❌</div>
          <h2 className="text-2xl font-bold mb-4">Authentication Failed</h2>
          <p className="text-gray-300 mb-6">{error}</p>
          <button 
            onClick={() => window.location.href = '/auth'}
            className="bg-primary hover:bg-primary/90 text-white px-6 py-3 rounded-lg font-medium"
          >
            Try Again
          </button>
        </div>
      </div>
    );
  }

  return <Navigate to="/dashboard" replace />;
};

const AppContent: React.FC = () => {
  const { user, profile, loading } = useAuth();
  const [authMode, setAuthMode] = useState<'login' | 'signup'>('signup');

  // Check for OAuth tokens on app load
  useEffect(() => {
    const checkOAuthTokens = () => {
      if (window.location.hash && window.location.hash.includes('access_token')) {
        console.log('OAuth tokens detected on app load, letting AuthContext handle...');
        
        // Clear the hash to prevent issues
        window.location.hash = '';
        
        // The AuthContext will handle the rest through onAuthStateChange
        // Just wait a bit and then redirect if user is authenticated
        setTimeout(() => {
          if (user) {
            console.log('User authenticated after OAuth, redirecting to dashboard');
            window.location.href = '/dashboard';
          } else {
            console.log('User not authenticated after OAuth, staying on current page');
          }
        }, 2000);
      }
    };

    if (!loading) {
      checkOAuthTokens();
    }
  }, [loading, user]);

  const handleStartOnboarding = () => {
    if (user) {
      window.location.href = '/dashboard';
    } else {
      setAuthMode('signup');
      window.location.href = '/auth';
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleLoginClick = () => {
    setAuthMode('login');
    window.location.href = '/auth';
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleAuthComplete = async (email: string, isNewUser: boolean = false) => {
    console.log('handleAuthComplete called with:', { email, isNewUser, user: !!user });
    
    if (isNewUser) {
      window.location.href = '/onboarding';
      return;
    }
    
    // For existing users, check onboarding status
    const checkOnboardingAndRedirect = async () => {
      try {
        const { getCurrentUser } = await import('./lib/auth');
        const currentUser = await getCurrentUser();
        
        if (!currentUser) {
          setTimeout(checkOnboardingAndRedirect, 500);
          return;
        }
        
        const { hasCompletedOnboarding } = await import('./lib/onboarding');
        const completed = await hasCompletedOnboarding();
        
        window.location.href = completed ? '/dashboard' : '/onboarding';
      } catch (error) {
        console.error('Error checking onboarding status:', error);
        window.location.href = '/onboarding';
      }
    };
    
    checkOnboardingAndRedirect();
  };

  const handleQuestionnaireComplete = () => {
    window.location.href = '/dashboard';
  };

  return (
    <Router>
      <Routes>
        {/* Public Routes */}
        <Route path="/" element={<Landing onGetStarted={handleStartOnboarding} onLogin={handleLoginClick} user={profile} />} />
        <Route path="/about" element={<AboutUs />} />
        <Route path="/features" element={<FeaturesPage />} />
        <Route path="/contact" element={<Contact />} />
        <Route path="/careers" element={<Careers />} />
        <Route path="/blog" element={<Blog />} />
        <Route path="/blog/rice-scoring-guide" element={<RiceScoringGuide />} />
        <Route path="/blog/team-alignment-priorities" element={<TeamAlignmentPriorities />} />
        <Route path="/blog/common-mistakes" element={<CommonMistakes />} />
        <Route path="/blog/data-driven-decisions" element={<DataDrivenDecisions />} />
        <Route path="/blog/product-roadmap" element={<ProductRoadmap />} />
        <Route path="/blog/user-feedback" element={<UserFeedback />} />
        <Route path="/blog/product-metrics" element={<ProductMetrics />} />
        <Route path="/blog/agile-prioritization" element={<AgilePrioritization />} />
        <Route path="/blog/customer-development" element={<CustomerDevelopment />} />
        <Route path="/blog/stakeholder-management" element={<StakeholderManagement />} />
        <Route path="/blog/feature-flagging" element={<FeatureFlagging />} />
        <Route path="/blog/product-led-growth" element={<ProductLedGrowth />} />
        <Route path="/terms" element={<TermsOfService />} />
        <Route path="/privacy" element={<PrivacyPolicy />} />
        <Route path="/cookies" element={<CookiePolicy />} />
        <Route path="/security" element={<Security />} />
        
        {/* Auth Routes */}
        <Route path="/auth" element={
          <AuthRedirect>
            <Auth 
              initialMode={authMode} 
              onSuccess={handleAuthComplete} 
              onCancel={() => window.location.href = '/'} 
            />
          </AuthRedirect>
        } />
        
        <Route path="/auth/callback" element={<OAuthCallback />} />
        
        {/* Protected Routes */}
        <Route path="/onboarding" element={
          <ProtectedRoute>
            <Onboarding onComplete={handleQuestionnaireComplete} />
          </ProtectedRoute>
        } />
        
        <Route path="/dashboard" element={
          <ProtectedRoute>
            <Dashboard onViewChange={(view) => {
              if (view === 'projects') {
                window.location.href = '/projects';
              }
            }} />
          </ProtectedRoute>
        } />
        
        <Route path="/projects" element={
          <ProtectedRoute>
            <Projects onViewChange={(view) => {
              if (view === 'dashboard') {
                window.location.href = '/dashboard';
              }
            }} />
          </ProtectedRoute>
        } />
        
        {/* Catch all route */}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Router>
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
