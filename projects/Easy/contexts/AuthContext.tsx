import React, { createContext, useContext, useEffect, useState } from 'react';
import { getCurrentUser, getCurrentProfile, onAuthStateChange, signOut } from '../lib/auth';
import type { Profile } from '../lib/auth';

interface AuthContextType {
  user: any | null;
  profile: Profile | null;
  loading: boolean;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<any | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);

  const refreshProfile = async () => {
    if (user) {
      try {
        const profileData = await getCurrentProfile();
        setProfile(profileData);
      } catch (error) {
        console.error('Error fetching profile:', error);
      }
    }
  };

  useEffect(() => {
    let mounted = true;
    
    // Initialize auth state
    const initializeAuth = async () => {
      try {
        console.log('🔍 Initializing auth state...');
        
        // Get current user first (faster than waiting for auth state change)
        const currentUser = await getCurrentUser();
        console.log('👤 Current user from getCurrentUser:', currentUser);
        
        if (mounted) {
          setUser(currentUser);
          console.log('✅ User set in state:', currentUser);
          
          // Load profile in background if user exists
          if (currentUser) {
            console.log('🔄 Loading profile for user:', currentUser.id);
            getCurrentProfile().then(profileData => {
              if (mounted) {
                console.log('✅ Profile loaded:', profileData);
                setProfile(profileData);
              }
            }).catch(error => {
              console.error('Error fetching profile:', error);
            });
          }
        }
      } catch (error) {
        console.error('Error initializing auth:', error);
      } finally {
        if (mounted) {
          setLoading(false);
          console.log('🏁 Auth initialization complete');
        }
      }
    };

    // Listen for auth state changes
    const { data: { subscription } } = onAuthStateChange((authUser) => {
      if (mounted) {
        console.log('🔄 Auth state change detected:', authUser);
        
        // Handle different auth states
        if (authUser === null) {
          console.log('👤 User signed out, setting null');
          setUser(null);
          setProfile(null);
        } else if (authUser === 'INITIAL_SESSION') {
          console.log('⏳ Ignoring INITIAL_SESSION, waiting for real user');
          // Don't set user for INITIAL_SESSION, wait for real user
        } else if (authUser === 'SIGNED_IN') {
          console.log('✅ User signed in, getting current user...');
          // SIGNED_IN is a state, not the user object. Get the actual user.
          getCurrentUser().then(currentUser => {
            if (mounted && currentUser) {
              console.log('✅ Setting real user in state:', currentUser);
              setUser(currentUser);
              
              getCurrentProfile().then(profileData => {
                if (mounted) setProfile(profileData);
              }).catch(error => {
                console.error('Error fetching profile:', error);
              });
            }
          }).catch(error => {
            console.error('Error getting current user:', error);
            if (mounted) setUser(null);
          });
        } else if (authUser && typeof authUser === 'object' && 'id' in authUser && authUser.id) {
          console.log('✅ Setting real user in state:', authUser);
          setUser(authUser);
          
          getCurrentProfile().then(profileData => {
            if (mounted) setProfile(profileData);
          }).catch(error => {
            console.error('Error fetching profile:', error);
          });
        } else {
          console.log('⚠️ Unknown auth state:', authUser);
        }
        
        setLoading(false);
      }
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, []);

  const handleSignOut = async () => {
    try {
      await signOut();
      setUser(null);
      setProfile(null);
    } catch (error) {
      console.error('Error signing out:', error);
    }
  };

  const value: AuthContextType = {
    user,
    profile,
    loading,
    signOut: handleSignOut,
    refreshProfile
  };

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
};
