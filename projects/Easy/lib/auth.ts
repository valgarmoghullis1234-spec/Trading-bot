import { supabase } from './supabase_admin';
import type { Database } from './supabase_admin';

export type Profile = Database['public']['Tables']['profiles']['Row'];

// Contact form submission
export const submitContactForm = async (formData: {
  name: string;
  email: string;
  company: string;
  message: string;
}) => {
  const { data, error } = await supabase
    .from('contact_submissions')
    .insert([
      {
        name: formData.name,
        email: formData.email,
        company: formData.company,
        message: formData.message,
        created_at: new Date().toISOString()
      }
    ]);

  if (error) throw error;
  return data;
};

// Newsletter subscription
export const subscribeToNewsletter = async (email: string) => {
  const { data, error } = await supabase
    .from('newsletter_subscriptions')
    .insert([
      {
        email: email,
        created_at: new Date().toISOString(),
        status: 'active'
      }
    ]);

  if (error) throw error;
  return data;
};

// Authentication functions
export const signUp = async (email: string, password: string, fullName: string) => {
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      data: {
        full_name: fullName,
      },
    },
  });

  if (error) throw error;
  return data;
};

export const signIn = async (email: string, password: string) => {
  const { data, error } = await supabase.auth.signInWithPassword({
    email,
    password,
  });

  if (error) throw error;
  return data;
};

export const signOut = async () => {
  const { error } = await supabase.auth.signOut();
  if (error) throw error;
};

export const getCurrentUser = async () => {
  const { data: { user } } = await supabase.auth.getUser();
  return user;
};

export const getCurrentProfile = async () => {
  const { data: { user } } = await supabase.auth.getUser();
  
  if (!user) {
    throw new Error('User not authenticated');
  }

  try {
    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', user.id)
      .single();

    if (error) {
      // If profile doesn't exist, create a default one
      if (error.code === 'PGRST116') {
        const { data: newProfile, error: createError } = await supabase
          .from('profiles')
          .insert({
            id: user.id,
            email: user.email,
            full_name: user.user_metadata?.full_name || user.email?.split('@')[0] || 'User',
          })
          .select()
          .single();
        
        if (createError) throw createError;
        return newProfile;
      }
      throw error;
    }
    
    return data;
  } catch (error) {
    console.error('Profile error:', error);
    // Return null instead of throwing to allow login to continue
    return null;
  }
};

// Social authentication
export const signInWithGoogle = async () => {
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: {
      redirectTo: `${window.location.origin}/auth/callback`,
      queryParams: {
        access_type: 'offline',
        prompt: 'consent',
      },
    },
  });

  if (error) throw error;
  return data;
};

export const signInWithGitHub = async () => {
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: 'github',
    options: {
      redirectTo: `${window.location.origin}/auth/callback`,
    },
  });

  if (error) throw error;
  return data;
};

// Handle OAuth callback
export const handleOAuthCallback = async () => {
  try {
    console.log('Processing OAuth callback...');
    console.log('Current URL:', window.location.href);
    
    // Manually parse hash fragment if present
    if (window.location.hash && window.location.hash.includes('access_token')) {
      console.log('Hash fragment detected, parsing manually...');
      
      // Use Supabase's built-in hash fragment handling
      const { data, error } = await supabase.auth.getSession();
      
      if (error) {
        console.error('Error getting session from hash:', error);
        throw error;
      }
      
      if (data.session) {
        console.log('Session established from hash:', data.session);
        // Create profile if it doesn't exist
        try {
          await getCurrentProfile();
        } catch (profileError) {
          console.log('Profile creation handled in getCurrentProfile');
        }
        return data.session.user;
      }
      
      // If no session from hash, try to get user directly
      const { data: userData, error: userError } = await supabase.auth.getUser();
      
      if (userError) {
        console.error('Error getting user from hash:', userError);
        throw userError;
      }
      
      if (userData.user) {
        console.log('User established from hash:', userData.user);
        // Create profile if it doesn't exist
        try {
          await getCurrentProfile();
        } catch (profileError) {
          console.log('Profile creation handled in getCurrentProfile');
        }
        return userData.user;
      }
    }
    
    throw new Error('No authentication data found in hash fragment');
  } catch (error) {
    console.error('OAuth callback processing error:', error);
    throw error;
  }
};

// Manual hash fragment parser (fallback)
export const parseHashFragment = () => {
  const hash = window.location.hash.substring(1); // Remove #
  const params = new URLSearchParams(hash);
  
  return {
    access_token: params.get('access_token'),
    refresh_token: params.get('refresh_token'),
    expires_in: params.get('expires_in'),
    token_type: params.get('token_type'),
    provider_token: params.get('provider_token')
  };
};

// Password reset
export const resetPassword = async (email: string) => {
  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: `${window.location.origin}/reset-password`,
  });

  if (error) throw error;
};

export const updatePassword = async (newPassword: string) => {
  const { error } = await supabase.auth.updateUser({
    password: newPassword,
  });

  if (error) throw error;
};

// Profile management
export const updateProfile = async (updates: Partial<Profile>) => {
  const user = await getCurrentUser();
  if (!user) throw new Error('No user logged in');

  const { data, error } = await supabase
    .from('profiles')
    .update(updates)
    .eq('id', user.id)
    .select()
    .single();

  if (error) throw error;
  return data;
};

// Session management
export const onAuthStateChange = (callback: (event: string, session: any) => void) => {
  return supabase.auth.onAuthStateChange(callback);
};

// Check if user is authenticated
export const isAuthenticated = async () => {
  const user = await getCurrentUser();
  return !!user;
};
