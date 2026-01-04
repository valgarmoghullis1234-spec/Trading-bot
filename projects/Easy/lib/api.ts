import { supabase } from './supabase';
import type { Database } from './supabase';

export type Profile = Database['public']['Tables']['profiles']['Row'];
export type Team = Database['public']['Tables']['teams']['Row'];
export type Product = Database['public']['Tables']['products']['Row'];
export type Feature = Database['public']['Tables']['features']['Row'];
export type Vote = Database['public']['Tables']['votes']['Row'];

// Teams API
export const createTeam = async (teamData: Omit<Team, 'id' | 'created_at' | 'updated_at'>) => {
  const { data, error } = await supabase
    .from('teams')
    .insert(teamData)
    .select()
    .single();

  if (error) throw error;
  return data;
};

export const getTeams = async () => {
  const { data, error } = await supabase
    .from('teams')
    .select(`
      *,
      profiles:created_by (full_name, email),
      products:products (count)
    `);

  if (error) throw error;
  return data;
};

export const joinTeam = async (teamId: string) => {
  const user = await supabase.auth.getUser();
  if (!user.data.user) throw new Error('Not authenticated');

  const { data, error } = await supabase
    .from('profiles')
    .update({ team_id: teamId })
    .eq('id', user.data.user.id)
    .select()
    .single();

  if (error) throw error;
  return data;
};

// Products API
export const createProduct = async (productData: Omit<Product, 'id' | 'created_at' | 'updated_at'>) => {
  const { data, error } = await supabase
    .from('products')
    .insert(productData)
    .select()
    .single();

  if (error) throw error;
  return data;
};

export const getProducts = async (teamId?: string) => {
  let query = supabase
    .from('products')
    .select(`
      *,
      profiles:created_by (full_name),
      features:features (count)
    `);

  if (teamId) {
    query = query.eq('team_id', teamId);
  }

  const { data, error } = await query;
  if (error) throw error;
  return data;
};

export const updateProduct = async (id: string, updates: Partial<Product>) => {
  const { data, error } = await supabase
    .from('products')
    .update(updates)
    .eq('id', id)
    .select()
    .single();

  if (error) throw error;
  return data;
};

export const deleteProduct = async (id: string) => {
  const { error } = await supabase
    .from('products')
    .delete()
    .eq('id', id);

  if (error) throw error;
};

// Features API
export const createFeature = async (featureData: Omit<Feature, 'id' | 'created_at' | 'updated_at'>) => {
  const { data, error } = await supabase
    .from('features')
    .insert(featureData)
    .select(`
      *,
      products:product_id (name),
      profiles:created_by (full_name),
      assigned_profile:assigned_to (full_name)
    `)
    .single();

  if (error) throw error;
  return data;
};

export const getFeatures = async (productId?: string, status?: Feature['status']) => {
  let query = supabase
    .from('features')
    .select(`
      *,
      products:product_id (name, team_id),
      profiles:created_by (full_name),
      assigned_profile:assigned_to (full_name),
      votes:votes (count)
    `)
    .order('score', { ascending: false });

  if (productId) {
    query = query.eq('product_id', productId);
  }

  if (status) {
    query = query.eq('status', status);
  }

  const { data, error } = await query;
  if (error) throw error;
  return data;
};

export const updateFeature = async (id: string, updates: Partial<Feature>) => {
  const { data, error } = await supabase
    .from('features')
    .update(updates)
    .eq('id', id)
    .select(`
      *,
      products:product_id (name),
      profiles:created_by (full_name),
      assigned_profile:assigned_to (full_name)
    `)
    .single();

  if (error) throw error;
  return data;
};

export const deleteFeature = async (id: string) => {
  const { error } = await supabase
    .from('features')
    .delete()
    .eq('id', id);

  if (error) throw error;
};

export const updateFeatureScore = async (id: string, reach: number, impact: number, confidence: number, effort: number) => {
  const score = (reach * impact * (confidence / 100)) / effort;
  
  const { data, error } = await supabase
    .from('features')
    .update({
      reach,
      impact,
      confidence,
      effort,
      score
    })
    .eq('id', id)
    .select()
    .single();

  if (error) throw error;
  return data;
};

// Voting API
export const voteOnFeature = async (featureId: string, vote: 1 | 2 | 3 | 4 | 5, comment?: string) => {
  const user = await supabase.auth.getUser();
  if (!user.data.user) throw new Error('Not authenticated');

  const { data, error } = await supabase
    .from('votes')
    .upsert({
      feature_id: featureId,
      user_id: user.data.user.id,
      vote,
      comment
    })
    .select(`
      *,
      profiles:user_id (full_name)
    `)
    .single();

  if (error) throw error;
  return data;
};

export const getFeatureVotes = async (featureId: string) => {
  const { data, error } = await supabase
    .from('votes')
    .select(`
      *,
      profiles:user_id (full_name)
    `)
    .eq('feature_id', featureId)
    .order('created_at', { ascending: false });

  if (error) throw error;
  return data;
};

export const getAverageVote = async (featureId: string) => {
  const { data, error } = await supabase
    .from('votes')
    .select('vote')
    .eq('feature_id', featureId);

  if (error) throw error;
  
  if (!data || data.length === 0) return 0;
  
  const sum = data.reduce((acc, vote) => acc + vote.vote, 0);
  return sum / data.length;
};

// Analytics API
export const getTeamAnalytics = async (teamId: string) => {
  // First get the products for this team
  const { data: products, error: productsError } = await supabase
    .from('products')
    .select('id')
    .eq('team_id', teamId);

  if (productsError) throw productsError;
  if (!products || products.length === 0) return [];

  const productIds = products.map(p => p.id);

  // Then get features for those products
  const { data, error } = await supabase
    .from('features')
    .select(`
      status,
      priority,
      score,
      products:product_id (name)
    `)
    .in('product_id', productIds);

  if (error) throw error;
  return data;
};

export const getTopFeatures = async (teamId: string, limit = 10) => {
  // First get the products for this team
  const { data: products, error: productsError } = await supabase
    .from('products')
    .select('id')
    .eq('team_id', teamId);

  if (productsError) throw productsError;
  if (!products || products.length === 0) return [];

  const productIds = products.map(p => p.id);

  // Then get features for those products
  const { data, error } = await supabase
    .from('features')
    .select(`
      *,
      products:product_id (name),
      votes:votes (count)
    `)
    .in('product_id', productIds)
    .order('score', { ascending: false })
    .limit(limit);

  if (error) throw error;
  return data;
};

// Real-time subscriptions
export const subscribeToFeatures = (productId: string, callback: (payload: any) => void) => {
  return supabase
    .channel(`features:${productId}`)
    .on('postgres_changes', 
      { 
        event: '*', 
        schema: 'public', 
        table: 'features',
        filter: `product_id=eq.${productId}`
      }, 
      callback
    )
    .subscribe();
};

export const subscribeToVotes = (featureId: string, callback: (payload: any) => void) => {
  return supabase
    .channel(`votes:${featureId}`)
    .on('postgres_changes', 
      { 
        event: '*', 
        schema: 'public', 
        table: 'votes',
        filter: `feature_id=eq.${featureId}`
      }, 
      callback
    )
    .subscribe();
};
