import { supabase } from './supabase_admin';

export interface DashboardStats {
  itemsThisWeek: number;
  dueSoon: number;
  topPriority: number;
}

export interface ProjectWithStats {
  id: string;
  name: string;
  description: string;
  app_type: string;
  business_model: string;
  tech_stack: string[];
  prioritization_model: string;
  user_id: string;
  status: string;
  items_count: number;
  created_at: string;
  updated_at: string;
  // Dynamic stats
  items_this_week?: number;
  items_due_soon?: number;
  high_priority_items?: number;
}

export const calculateProjectStats = async (projectId: string): Promise<{
  items_this_week: number;
  items_due_soon: number;
  high_priority_items: number;
}> => {
  try {
    const today = new Date();
    console.log('🗓️ Today is:', today.toDateString());
    
    // Calculate start of week (Sunday) and end of week (Saturday)
    const startOfWeek = new Date(today);
    const dayOfWeek = today.getDay(); // 0 = Sunday, 6 = Saturday
    startOfWeek.setDate(today.getDate() - dayOfWeek); // Go back to Sunday
    startOfWeek.setHours(0, 0, 0, 0);
    
    const endOfWeek = new Date(startOfWeek);
    endOfWeek.setDate(startOfWeek.getDate() + 6); // Go to Saturday
    endOfWeek.setHours(23, 59, 59, 999);
    
    console.log('📅 Week range:', {
      start: startOfWeek.toDateString(),
      end: endOfWeek.toDateString()
    });
    
    // Calculate "due soon" - items due within 3 days (including today)
    const threeDaysFromNow = new Date(today);
    threeDaysFromNow.setDate(today.getDate() + 3);
    threeDaysFromNow.setHours(23, 59, 59, 999);
    
    console.log('⏰ Due soon window:', {
      today: today.toDateString(),
      threeDays: threeDaysFromNow.toDateString()
    });

    // Get all items for this project
    const { data: items, error } = await supabase
      .from('project_items')
      .select('*')
      .eq('project_id', projectId);
      // Removed .eq('status', 'active') since status column doesn't exist

    if (error) {
      console.error('Error fetching project items:', error);
      return {
        items_this_week: 0,
        items_due_soon: 0,
        high_priority_items: 0
      };
    }

    if (!items || items.length === 0) {
      console.log('📦 No items found for project:', projectId);
      return {
        items_this_week: 0,
        items_due_soon: 0,
        high_priority_items: 0
      };
    }

    console.log('📋 Found items:', items.length);
    console.log('📋 Items with due dates:', items.filter(item => item.due_date).map(item => ({
      title: item.title,
      due_date: item.due_date,
      due_date_parsed: new Date(item.due_date).toDateString()
    })));

    // Calculate stats
    const stats = items.reduce((acc, item) => {
      // Items created this week
      const createdDate = new Date(item.created_at);
      console.log(`📝 Item "${item.title}" created:`, createdDate.toDateString());
      if (createdDate >= startOfWeek && createdDate <= endOfWeek) {
        acc.items_this_week++;
        console.log(`✅ "${item.title}" counts for "This Week"`);
      }

      // Items due soon (within 3 days, including today)
      if (item.due_date) {
        const dueDate = new Date(item.due_date);
        console.log(`⏰ Item "${item.title}" due:`, dueDate.toDateString());
        
        // Check if due date is between today and 3 days from now
        if (dueDate >= today && dueDate <= threeDaysFromNow) {
          acc.items_due_soon++;
          console.log(`✅ "${item.title}" counts for "Due Soon"`);
        }
      }

      // High priority items (based on score or priority level)
      let isHighPriority = false;
      
      if (item.prioritization_model === 'rice') {
        const riceScore = calculateRICEScore(item);
        isHighPriority = riceScore.score > 10; // High RICE score threshold
      } else if (item.prioritization_model === 'moscow') {
        isHighPriority = item.priority === 'must' || item.priority === 'should';
      } else if (item.prioritization_model === 'ice') {
        const iceScore = calculateICEScore(item);
        isHighPriority = iceScore.score > 8; // High ICE score threshold
      } else {
        // For custom models, check if there's a priority field
        isHighPriority = item.priority === 'high' || item.priority === 'critical';
      }

      if (isHighPriority) {
        acc.high_priority_items++;
      }

      return acc;
    }, {
      items_this_week: 0,
      items_due_soon: 0,
      high_priority_items: 0
    });

    console.log('📊 Final stats for project', projectId, ':', stats);
    return stats;

  } catch (error) {
    console.error('Error calculating project stats:', error);
    return {
      items_this_week: 0,
      items_due_soon: 0,
      high_priority_items: 0
    };
  }
};

export const calculateRICEScore = (item: any) => {
  const reach = parseInt(item.reach) || 0;
  const impact = item.impact === 'high' ? 3 : item.impact === 'medium' ? 2 : item.impact === 'low' ? 1 : 1;
  const confidence = parseInt(item.confidence) || 0;
  const effort = parseInt(item.effort) || 1;
  
  const baseScore = (reach * impact * confidence) / effort;
  
  // Add urgency multiplier for due dates
  let urgencyMultiplier = 1.0;
  if (item.due_date) {
    const dueDate = new Date(item.due_date);
    const today = new Date();
    const daysUntilDue = Math.ceil((dueDate.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
    
    if (daysUntilDue <= 0) {
      urgencyMultiplier = 2.0; // Overdue
    } else if (daysUntilDue <= 3) {
      urgencyMultiplier = 1.5; // Due soon
    } else if (daysUntilDue <= 7) {
      urgencyMultiplier = 1.2; // Due this week
    }
  }
  
  return {
    score: baseScore * urgencyMultiplier,
    urgency: urgencyMultiplier > 1.0 ? 'high' : 'normal'
  };
};

export const calculateICEScore = (item: any) => {
  const impact = item.impact === 'high' ? 3 : item.impact === 'medium' ? 2 : item.impact === 'low' ? 1 : 1;
  const confidence = parseInt(item.confidence) || 0;
  const ease = item.ease === 'high' ? 3 : item.ease === 'medium' ? 2 : item.ease === 'low' ? 1 : 1;
  
  const baseScore = (impact * confidence * ease) / 10;
  
  // Add urgency multiplier for due dates
  let urgencyMultiplier = 1.0;
  if (item.due_date) {
    const dueDate = new Date(item.due_date);
    const today = new Date();
    const daysUntilDue = Math.ceil((dueDate.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
    
    if (daysUntilDue <= 0) {
      urgencyMultiplier = 2.0; // Overdue
    } else if (daysUntilDue <= 3) {
      urgencyMultiplier = 1.5; // Due soon
    } else if (daysUntilDue <= 7) {
      urgencyMultiplier = 1.2; // Due this week
    }
  }
  
  return {
    score: baseScore * urgencyMultiplier,
    urgency: urgencyMultiplier > 1.0 ? 'high' : 'normal'
  };
};

export const getAllProjectsWithStats = async (userId: string): Promise<ProjectWithStats[]> => {
  try {
    // Get all projects for the user
    const { data: projects, error } = await supabase
      .from('projects')
      .select('*')
      .eq('user_id', userId)
      .eq('status', 'active')
      .order('updated_at', { ascending: false });

    if (error) {
      console.error('Error fetching projects:', error);
      return [];
    }

    if (!projects || projects.length === 0) {
      return [];
    }

    // Calculate stats for each project
    const projectsWithStats = await Promise.all(
      projects.map(async (project) => {
        const stats = await calculateProjectStats(project.id);
        return {
          ...project,
          ...stats
        };
      })
    );

    return projectsWithStats;

  } catch (error) {
    console.error('Error getting projects with stats:', error);
    return [];
  }
};
