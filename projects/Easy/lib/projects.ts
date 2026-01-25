import { supabase, supabaseAdmin } from './supabase_admin';

export interface Project {
  id: string;
  name: string;
  description: string;
  app_type: string;
  business_model: string;
  app_url?: string;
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
  // RICE fields (for backward compatibility)
  reach?: number;
  impact?: number;
  confidence?: number;
  effort?: number;
  // Dynamic fields for other models
  priority_level?: string;
  business_value?: string;
  implementation_effort?: string;
  risk_level?: string;
  ease_score?: number;
  value_score?: number;
  effort_score?: number;
  strategic_alignment?: string;
  // Common fields
  rice_score: number;
  prioritization_model: string;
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
  app_url?: string;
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
        app_url: projectData.app_url || null,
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
export async function createProjectItem(itemData: any, projectModel?: string): Promise<ProjectItem> {
  try {
    console.log('🚀 Creating project item with data:', itemData);
    
    // Prepare the insert data based on the prioritization model
    const insertData: any = {
      title: itemData.title,
      description: itemData.description,
      prioritization_model: itemData.prioritization_model || projectModel || 'RICE', // Fallback to project model
      project_id: itemData.project_id,
      user_id: itemData.user_id,
      due_date: itemData.due_date || null,
      item_type: itemData.item_type || 'story'
    };

    // Add model-specific fields
    const model = itemData.prioritization_model || projectModel || 'RICE';
    
    if (model === 'RICE') {
      // For RICE, use the original numeric fields with safe defaults
      insertData.reach = parseInt(itemData.reach) || 1;
      insertData.impact = parseInt(itemData.impact) || 1;
      insertData.confidence = parseFloat(itemData.confidence) || 1;
      insertData.effort = parseInt(itemData.effort) || 1; // Prevent division by zero
    } else if (model === 'MoSCoW') {
      // For MoSCoW, map form field names to database field names
      insertData.priority_level = itemData.priority;
      insertData.business_value = itemData.businessValue;
      insertData.implementation_effort = itemData.effort;
      insertData.risk_level = itemData.risk;
    } else if (model === 'ICE') {
      // For ICE, use ease_score and keep RICE fields for compatibility
      // Ensure all required fields are non-null to satisfy check_ice_fields constraint
      // Constraint requires: impact, confidence, ease_score to be non-null AND specific ranges
      insertData.reach = parseInt(itemData.reach) || 0;
      insertData.impact = parseInt(itemData.impact) || 1; // Default to 1 (Low) to satisfy constraint
      insertData.confidence = parseFloat(itemData.confidence) || 1; // Default to 1 (Low) to satisfy constraint  
      insertData.effort = parseInt(itemData.ease) || 1; // Default to 1 (Low) to satisfy constraint
      insertData.ease_score = parseInt(itemData.ease) || 1; // Default to 1 (Low) to satisfy constraint
      
      // Ensure all ICE fields are within valid ranges
      if (insertData.impact < 1 || insertData.impact > 5) insertData.impact = 1;
      if (insertData.confidence < 1 || insertData.confidence > 5) insertData.confidence = 1;
      if (insertData.effort < 1 || insertData.effort > 5) insertData.effort = 1;
      if (insertData.ease_score < 1 || insertData.ease_score > 5) insertData.ease_score = 1;
      
      // Set other common fields to prevent nulls
      insertData.title = itemData.title || '';
      insertData.description = itemData.description || '';
      insertData.status = itemData.status || 'active';
      insertData.prioritization_model = 'ICE';
    } else if (model === 'Custom') {
      // For Custom model
      insertData.value_score = parseInt(itemData.value) || 0;
      insertData.strategic_alignment = itemData.strategic;
      insertData.effort = parseInt(itemData.effort) || 0;
    } else if (model === 'Value vs Effort') {
      // For Value vs Effort model
      insertData.value_score = parseInt(itemData.value) || 0;
      insertData.effort_score = parseInt(itemData.effort) || 0;
      // Set RICE fields to safe values for compatibility (avoid division by zero)
      insertData.reach = 1;
      insertData.impact = 1;
      insertData.confidence = 1;
      insertData.effort = 1;
    }

    console.log('📝 Final insert data:', insertData);
    
    // Use admin client to bypass RLS for item creation
    const { data, error } = await supabaseAdmin
      .from('project_items')
      .insert([insertData])
      .select()
      .single();

    if (error) {
      console.error('❌ Supabase error creating item:', error);
      throw error;
    }
    
    console.log('✅ Project item created successfully:', data);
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
