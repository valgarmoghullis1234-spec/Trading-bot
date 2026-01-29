import { supabase } from './supabase_admin';

export interface OnboardingData {
  role: string;
  role_other?: string;
  company_stage: string;
  priority_method: string;
  industry: string;
  industry_other?: string;
  use_cases: string[];
  use_cases_other?: string;
}

export const saveOnboardingData = async (data: OnboardingData) => {
  const { data: { user } } = await supabase.auth.getUser();
  
  if (!user) {
    throw new Error('User not authenticated');
  }

  const { data: result, error } = await supabase
    .from('onboarding_responses')
    .upsert({
      user_id: user.id,
      role: data.role,
      role_other: data.role_other || null,
      company_stage: data.company_stage,
      priority_method: data.priority_method,
      industry: data.industry,
      industry_other: data.industry_other || null,
      use_cases: data.use_cases,
      use_cases_other: data.use_cases_other || null,
    })
    .select()
    .single();

  if (error) throw error;
  return result;
};

export const getOnboardingData = async () => {
  const { data: { user } } = await supabase.auth.getUser();
  
  if (!user) {
    console.error('No authenticated user found');
    throw new Error('User not authenticated');
  }

  console.log('Fetching onboarding data for user:', user.id);

  // Use .select() without .single() to handle multiple rows
  const { data, error } = await supabase
    .from('onboarding_responses')
    .select('*')
    .eq('user_id', user.id)
    .order('created_at', { ascending: false }) // Get the most recent one
    .limit(1); // Only get the latest record

  console.log('Onboarding query result:', { data, error });

  if (error) {
    console.error('Onboarding query error:', error);
    throw error;
  }

  // Return the first (most recent) record or null
  return data && data.length > 0 ? data[0] : null;
};

export const hasCompletedOnboarding = async () => {
  try {
    console.log('Checking if user has completed onboarding...');
    const data = await getOnboardingData();
    const completed = !!data;
    console.log('Onboarding completion check result:', { completed, data });
    return completed;
  } catch (error) {
    console.error('Error checking onboarding status:', error);
    return false;
  }
};
