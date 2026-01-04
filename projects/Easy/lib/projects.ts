import { supabase, supabaseAdmin } from './supabase_admin';

export interface Project {
  id: string;
  name: string;
  description: string;
  app_type: string;
  business_model: string;
  tech_stack: string[];
  prioritization_model: string;
  user_id: string;
  created_at: string;
  updated_at: string;
  status: 'active' | 'archived';
  items_count: number;
}

export interface ProjectItem {
  id: string;
  title: string;
  description: string;
  reach: number;
  impact: number;
  confidence: number;
  effort: number;
  rice_score: number;
  project_id: string;
  user_id: string;
  created_at: string;
  updated_at: string;
  due_date?: string;
  item_type?: string;
}

export async function createProject(projectData: {
  name: string;
  app_type: string;
  business_model: string;
  tech_stack: string[];
  prioritization_model: string;
  user_id: string;
}): Promise<Project> {
  try {
    console.log('🚀 Creating project in database:', projectData);
    
    // Use admin client to bypass RLS for project creation
    const { data, error } = await supabaseAdmin
      .from('projects')
      .insert([{
        name: projectData.name,
        description: `${projectData.app_type} - ${projectData.business_model}`,
        app_type: projectData.app_type,
        business_model: projectData.business_model,
        tech_stack: projectData.tech_stack,
        prioritization_model: projectData.prioritization_model,
        user_id: projectData.user_id,
        status: 'active',
        items_count: 0,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
      }])
      .select()
      .single();

    if (error) {
      console.error('❌ Supabase error:', error);
      console.error('❌ Error details:', {
        message: error.message,
        details: error.details,
        hint: error.hint
      });
      throw new Error(`Database error: ${error.message}`);
    }
    
    console.log('✅ Project created in database:', data);
    return data;
  } catch (error) {
    console.error('❌ Error in createProject:', error);
    console.error('❌ Full error:', {
      message: error.message,
      stack: error.stack,
      name: error.name
    });
    throw error;
  }
}

export async function getUserProjects(userId: string): Promise<Project[]> {
  try {
    // Guard clause to prevent undefined user_id
    if (!userId || userId === 'undefined') {
      console.warn('⚠️ getUserProjects called with invalid userId:', userId);
      return [];
    }
    
    console.log('🔍 Fetching projects for user:', userId);
    const { data, error } = await supabase
      .from('projects')
      .select('*')
      .eq('user_id', userId)
      .order('updated_at', { ascending: false });

    if (error) {
      console.error('❌ Supabase error fetching projects:', error);
      throw error;
    }
    
    console.log('✅ Projects fetched:', data?.length || 0);
    return data || [];
  } catch (error) {
    console.error('Error fetching projects:', error);
    throw error;
  }
}

export async function updateProject(projectId: string, updates: Partial<Project>): Promise<Project> {
  try {
    const { data, error } = await supabase
      .from('projects')
      .update({
        ...updates,
        updated_at: new Date().toISOString()
      })
      .eq('id', projectId)
      .select()
      .single();

    if (error) throw error;
    return data;
  } catch (error) {
    console.error('Error updating project:', error);
    throw error;
  }
}

export async function deleteProject(projectId: string): Promise<void> {
  try {
    const { error } = await supabase
      .from('projects')
      .delete()
      .eq('id', projectId);

    if (error) throw error;
  } catch (error) {
    console.error('Error deleting project:', error);
    throw error;
  }
}

// Project Items functions
export async function createProjectItem(itemData: {
  title: string;
  description: string;
  reach: number;
  impact: number;
  confidence: number;
  effort: number;
  project_id: string;
  user_id: string;
  due_date?: string;
  item_type?: string;
}): Promise<ProjectItem> {
  try {
    // Use admin client to bypass RLS for item creation
    const { data, error } = await supabaseAdmin
      .from('project_items')
      .insert([{
        title: itemData.title,
        description: itemData.description,
        reach: itemData.reach,
        impact: itemData.impact,
        confidence: itemData.confidence,
        effort: itemData.effort,
        project_id: itemData.project_id,
        user_id: itemData.user_id,
        due_date: itemData.due_date || null,
        item_type: itemData.item_type || 'story'
      }])
      .select()
      .single();

    if (error) throw error;
    return data;
  } catch (error) {
    console.error('Error creating project item:', error);
    throw error;
  }
}

export async function getProjectItems(projectId: string): Promise<ProjectItem[]> {
  try {
    const { data, error } = await supabase
      .from('project_items')
      .select('*')
      .eq('project_id', projectId)
      .order('created_at', { ascending: false });

    if (error) throw error;
    
    // Sort by RICE score on client side for better performance
    return (data || []).sort((a, b) => (b.rice_score || 0) - (a.rice_score || 0));
  } catch (error) {
    console.error('Error fetching project items:', error);
    throw error;
  }
}

export async function updateProjectItem(itemId: string, updates: Partial<ProjectItem>): Promise<ProjectItem> {
  try {
    const { data, error } = await supabase
      .from('project_items')
      .update({
        ...updates,
        updated_at: new Date().toISOString()
      })
      .eq('id', itemId)
      .select()
      .single();

    if (error) throw error;
    return data;
  } catch (error) {
    console.error('Error updating project item:', error);
    throw error;
  }
}

export async function deleteProjectItem(itemId: string): Promise<void> {
  try {
    const { error } = await supabase
      .from('project_items')
      .delete()
      .eq('id', itemId);

    if (error) throw error;
  } catch (error) {
    console.error('Error deleting project item:', error);
    throw error;
  }
}
