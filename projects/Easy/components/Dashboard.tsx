import React, { useState, useEffect, useMemo } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { createProject, getUserProjects, Project } from '../lib/projects';
import { getAllProjectsWithStats } from '../lib/dashboardStats';
import { supabase } from '../lib/supabase_admin';
import { ProjectDetail } from './ProjectDetail';
import { ProjectsView } from './ProjectsView';

// Icon components
const FolderIcon = () => (
  <svg className="w-6 h-6" fill="currentColor" viewBox="0 0 24 24">
    <path d="M10 4H4c-1.11 0-2 .89-2 2v12c0 1.11.89 2 2 2h16c1.11 0 2-.89 2-2V8c0-1.11-.89-2-2-2h-8l-2-2z"/>
  </svg>
);

const ListIcon = () => (
  <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24">
    <path d="M3 13h2v-2H3v2zm0 4h2v-2H3v2zm0-8h2V7H3v2zm4 4h14v-2H7v2zm0 4h14v-2H7v2zM7 7v2h14V7H7z"/>
  </svg>
);

const MenuIcon = () => (
  <svg className="w-6 h-6" fill="currentColor" viewBox="0 0 24 24">
    <path d="M3 18h18v-2H3v2zm0-5h18v-2H3v2zm0-7v2h18V6H3z"/>
  </svg>
);

const SearchIcon = () => (
  <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24">
    <path d="M15.5 14h-.79l-.28-.27A6.471 6.471 0 0 0 16 9.5 6.5 6.5 0 1 0 9.5 16c1.61 0 3.09-.59 4.23-1.57l.27.28v.79l5 4.99L20.49 19l-4.99-5zm-6 0C7.01 14 5 11.99 5 9.5S7.01 5 9.5 5 14 7.01 14 9.5 11.99 14 9.5 14z"/>
  </svg>
);

const NotificationsIcon = () => (
  <svg className="w-6 h-6" fill="currentColor" viewBox="0 0 24 24">
    <path d="M12 22c1.1 0 2-.9 2-2h-4c0 1.1.89 2 2 2zm6-6v-5c0-3.07-1.64-5.64-4.5-6.32V4c0-.83-.67-1.5-1.5-1.5s-1.5.67-1.5 1.5v.68C7.63 5.36 6 7.92 6 11v5l-2 2v1h16v-1l-2-2z"/>
  </svg>
);

const AddIcon = () => (
  <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24">
    <path d="M19 13h-6v6h-2v-6H5v-2h6V5h2v6h6v2z"/>
  </svg>
);

const RocketIcon = () => (
  <svg className="w-10 h-10" fill="currentColor" viewBox="0 0 24 24">
    <path d="M12 2c0 5.52-4.48 10-10 10 0 5.52 4.48 10 10 10s10-4.48 10-10c-5.52 0-10-4.48-10-10z"/>
  </svg>
);

export const Dashboard: React.FC<{ onViewChange?: (view: string) => void }> = ({ onViewChange }) => {
  const { user, profile, signOut } = useAuth();
  const [projects, setProjects] = useState<Project[]>([]);
  const [showCreateProject, setShowCreateProject] = useState(false);
  const [showProjectsView, setShowProjectsView] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [loading, setLoading] = useState(true);
  const [selectedProject, setSelectedProject] = useState<Project | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [globalSearchTerm, setGlobalSearchTerm] = useState('');
  const [showGlobalSearch, setShowGlobalSearch] = useState(false);
  const [searchResults, setSearchResults] = useState<{
    projects: Project[];
    items: any[];
  }>({ projects: [], items: [] });
  const [searchLoading, setSearchLoading] = useState(false);
  const [searchedItems, setSearchedItems] = useState<any[]>([]); // Cache for searched items only
  const [formData, setFormData] = useState({
    projectName: '',
    appType: '',
    businessModel: '',
    appUrl: '',
    techStack: [] as string[],
    prioritizationModel: ''
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [showMoreTech, setShowMoreTech] = useState(false);

  // Load projects from database
  const loadProjects = async () => {
    console.log('🔍 Dashboard loadProjects called');
    console.log('👤 Dashboard user:', user);
    console.log('👤 Dashboard user ID:', user?.id);
    
    if (user && user.id) {
      try {
        console.log('🔄 Loading projects with stats for user:', user.id);
        const userProjectsWithStats = await getAllProjectsWithStats(user.id);
        console.log('✅ Dashboard projects with stats loaded:', userProjectsWithStats.length);
        console.log('📊 Projects stats:', userProjectsWithStats.map(p => ({
          name: p.name,
          items_this_week: p.items_this_week,
          items_due_soon: p.items_due_soon,
          high_priority_items: p.high_priority_items
        })));
        setProjects(userProjectsWithStats);
      } catch (error) {
        console.error('Error loading projects:', error);
      } finally {
        setLoading(false);
      }
    } else {
      console.warn('⚠️ Dashboard: No user or user ID available');
      setProjects([]);
      setLoading(false);
    }
  };

  useEffect(() => {
    loadProjects();
  }, [user]);

  const handleLogout = async () => {
    await signOut();
  };

  const handleCreateProject = () => {
    setShowCreateProject(true);
  };

  const validateForm = () => {
    const newErrors: Record<string, string> = {};
    
    if (!formData.projectName.trim()) {
      newErrors.projectName = 'Project name is required';
    } else if (formData.projectName.length < 3) {
      newErrors.projectName = 'Project name must be at least 3 characters';
    }
    
    if (!formData.appType) {
      newErrors.appType = 'App type is required';
    }
    
    if (!formData.businessModel) {
      newErrors.businessModel = 'Business model is required';
    }
    
    if (formData.techStack.length === 0) {
      newErrors.techStack = 'Select at least one technology';
    }
    
    if (!formData.prioritizationModel) {
      newErrors.prioritizationModel = 'Prioritization model is required';
    }
    
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (validateForm()) {
      try {
        if (!user) throw new Error('User not authenticated');
        
        const newProject = await createProject({
          name: formData.projectName,
          app_type: formData.appType,
          business_model: formData.businessModel,
          app_url: formData.appUrl,
          tech_stack: formData.techStack,
          prioritization_model: formData.prioritizationModel,
          user_id: user.id
        });

        setProjects(prev => [newProject, ...prev]);
        setShowCreateProject(false);
        setFormData({
          projectName: '',
          appType: '',
          businessModel: '',
          appUrl: '',
          techStack: [],
          prioritizationModel: ''
        });
        setErrors({});
      } catch (error) {
        console.error('Error creating project:', error);
      }
    }
  };

  const handleTechStackToggle = (tech: string) => {
    setFormData(prev => ({
      ...prev,
      techStack: prev.techStack.includes(tech)
        ? prev.techStack.filter(t => t !== tech)
        : [...prev.techStack, tech]
    }));
  };

  // Calculate dynamic statistics
  const weekStats = useMemo(() => {
    return projects.reduce((stats, project) => {
      const itemsThisWeek = (project.items_this_week || 0);
      const itemsDueSoon = (project.items_due_soon || 0);
      const highPriorityItems = (project.high_priority_items || 0);
      
      return {
        itemsThisWeek: stats.itemsThisWeek + itemsThisWeek,
        dueSoon: stats.dueSoon + itemsDueSoon,
        topPriority: stats.topPriority + highPriorityItems
      };
    }, {
      itemsThisWeek: 0,
      dueSoon: 0,
      topPriority: 0
    });
  }, [projects]);

  // Filter projects based on search term
  const filteredProjects = useMemo(() => {
    if (!searchTerm.trim()) {
      return projects;
    }
    
    const searchLower = searchTerm.toLowerCase();
    return projects.filter(project => 
      project.name.toLowerCase().includes(searchLower) ||
      project.description?.toLowerCase().includes(searchLower) ||
      project.app_type.toLowerCase().includes(searchLower) ||
      project.business_model.toLowerCase().includes(searchLower)
    );
  }, [projects, searchTerm]);

  // Fetch items only when user searches (lazy loading approach)
  const fetchItemsForSearch = async () => {
    if (searchedItems.length > 0) return; // Already fetched
    
    try {
      const projectIds = projects.map(p => p.id);
      const { data: allItems, error } = await supabase
        .from('project_items')
        .select('*')
        .in('project_id', projectIds)
        .eq('user_id', user?.id)
        .limit(100);

      if (!error && allItems) {
        const itemsWithProjectInfo = allItems.map(item => {
          const project = projects.find(p => p.id === item.project_id);
          return {
            ...item,
            project_name: project?.name || 'Unknown Project',
            project_id: project?.id || ''
          };
        });
        setSearchedItems(itemsWithProjectInfo);
      }
    } catch (error) {
      console.error('Error fetching items for search:', error);
    }
  };

  // Global search function - Lazy loading approach
  const performGlobalSearch = async (searchQuery: string) => {
    if (!searchQuery.trim()) {
      setSearchResults({ projects: [], items: [] });
      return;
    }

    setSearchLoading(true);
    try {
      const searchLower = searchQuery.toLowerCase();
      
      // Search projects (already loaded, no DB call needed)
      const matchingProjects = projects.filter(project => 
        project.name.toLowerCase().includes(searchLower) ||
        project.description?.toLowerCase().includes(searchLower) ||
        project.app_type.toLowerCase().includes(searchLower) ||
        project.business_model.toLowerCase().includes(searchLower)
      );

      // For items search, fetch them only if needed and not already fetched
      let matchingItems = [];
      if (searchQuery.length >= 2) {
        // Fetch items on first search if not already cached
        if (searchedItems.length === 0) {
          await fetchItemsForSearch();
        }
        
        // Search through fetched items
        matchingItems = searchedItems.filter(item => 
          item.title.toLowerCase().includes(searchLower) ||
          item.description?.toLowerCase().includes(searchLower)
        );
      }

      setSearchResults({
        projects: matchingProjects,
        items: matchingItems
      });
    } catch (error) {
      console.error('Global search error:', error);
      setSearchResults({ projects: [], items: [] });
    } finally {
      setSearchLoading(false);
    }
  };

  // Optimized debounced global search with longer delay
  useEffect(() => {
    const timeoutId = setTimeout(() => {
      if (globalSearchTerm && globalSearchTerm.length >= 2) {
        performGlobalSearch(globalSearchTerm);
      } else {
        setSearchResults({ projects: [], items: [] });
      }
    }, 500); // Increased debounce delay for better performance

    return () => clearTimeout(timeoutId);
  }, [globalSearchTerm, projects]);

  // Keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Cmd+K or Ctrl+K to focus search
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
        document.querySelector<HTMLInputElement>('input[placeholder*="Search"]')?.focus();
      }
      
      // Escape to close search
      if (e.key === 'Escape') {
        setShowGlobalSearch(false);
      }
    };

    // Click outside to close search
    const handleClickOutside = (e: MouseEvent) => {
      const searchContainer = document.querySelector('.relative input[placeholder*="Search"]')?.parentElement;
      if (searchContainer && !searchContainer.contains(e.target as Node)) {
        setShowGlobalSearch(false);
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    document.addEventListener('mousedown', handleClickOutside);

    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, []);

  // Handle Escape key for modal
  useEffect(() => {
    const handleEscapeKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && showCreateProject) {
        setShowCreateProject(false);
      }
    };

    document.addEventListener('keydown', handleEscapeKey);

    return () => {
      document.removeEventListener('keydown', handleEscapeKey);
    };
  }, [showCreateProject]);

  return (
    <div className="min-h-screen bg-background-dark text-white">
      <div className="flex min-h-screen relative">
        {/* Sidebar */}
        <aside className={`${sidebarOpen ? 'w-64' : 'w-20'} h-screen fixed left-0 top-0 bg-gradient-to-b from-card-dark to-[#0d1117] border-r border-border-dark transition-all duration-300 flex flex-col z-40`}>
          {/* Sidebar Header */}
          <div className="px-6 py-4 border-b border-border-dark/50">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-gradient-to-br from-primary to-primary/80 rounded-xl flex items-center justify-center shadow-lg">
                <span className="text-white font-bold text-lg">P</span>
              </div>
              {sidebarOpen && (
                <h2 className="text-xl font-bold bg-gradient-to-r from-white to-gray-400 bg-clip-text text-transparent">Prioritize</h2>
              )}
            </div>
          </div>

          {/* Navigation */}
          <nav className="flex-1 p-4 space-y-2">
            <button
              onClick={() => {
                setSelectedProject(null);
                setShowProjectsView(false);
                setShowCreateProject(false);
              }}
              className={`flex items-center gap-3 px-4 py-3 rounded-xl transition-all duration-300 w-full text-left ${
                !selectedProject && !showProjectsView && !showCreateProject
                  ? 'bg-gradient-to-r from-primary/20 to-primary/10 text-primary border border-primary/30 shadow-lg shadow-primary/10'
                  : 'hover:bg-card-dark/50 text-gray-400 hover:text-white hover:shadow-lg'
              }`}
            >
              <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24">
                <path d="M3 13h8V3H3v10zm0 8h8v-6H3v6zm10 0h8V11h-8v10zm0-18v6h8V3h-8z"/>
              </svg>
              {sidebarOpen && <span className="font-medium">Dashboard</span>}
            </button>
            <button
              onClick={() => {
                setShowProjectsView(true);
                setSelectedProject(null);
                setShowCreateProject(false);
              }}
              className={`flex items-center gap-3 px-4 py-3 rounded-xl transition-all duration-300 w-full text-left ${
                showProjectsView && !selectedProject
                  ? 'bg-gradient-to-r from-primary/20 to-primary/10 text-primary border border-primary/30 shadow-lg shadow-primary/10' 
                  : 'hover:bg-card-dark/50 text-gray-400 hover:text-white hover:shadow-lg'
              }`}
            >
              <FolderIcon />
              {sidebarOpen && <span className="font-medium">Projects</span>}
            </button>
            <button
              onClick={() => setShowCreateProject(true)}
              className={`flex items-center gap-3 px-4 py-3 rounded-xl transition-all duration-300 ${
                showCreateProject 
                  ? 'bg-gradient-to-r from-primary to-primary/80 text-white shadow-lg shadow-primary/10' 
                  : 'hover:bg-card-dark/50 text-gray-400 hover:text-white hover:shadow-lg'
              }`}
            >
              <AddIcon />
              {sidebarOpen && <span className="font-medium">New Project</span>}
            </button>
          </nav>

          {/* Sidebar Footer */}
          <div className="p-4 border-t border-border-dark/50">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-gradient-to-br from-gray-600 to-gray-700 rounded-xl flex items-center justify-center shadow-lg">
                <span className="text-sm font-bold text-white">
                  {profile?.full_name?.charAt(0).toUpperCase() || user?.email?.charAt(0).toUpperCase()}
                </span>
              </div>
              {sidebarOpen && (
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-white truncate">
                    {profile?.full_name || user?.email}
                  </p>
                </div>
              )}
            </div>
          </div>
        </aside>

        {/* Main Content */}
        <main className={`flex-1 transition-all duration-300 ${sidebarOpen ? 'ml-64' : 'ml-20'}`}>
          {selectedProject ? (
            <ProjectDetail 
              project={selectedProject} 
              onBack={() => setSelectedProject(null)}
              onProjectUpdate={loadProjects}
              onToggleSidebar={() => setSidebarOpen(!sidebarOpen)}
            />
          ) : showProjectsView ? (
            <ProjectsView 
              projects={projects}
              searchTerm={searchTerm}
              setSearchTerm={setSearchTerm}
              onProjectSelect={(project) => setSelectedProject(project)}
              onCreateProject={() => setShowCreateProject(true)}
              onToggleSidebar={() => setSidebarOpen(!sidebarOpen)}
            />
          ) : (
            <div className="flex flex-col">
              {/* Top Header */}
              <header className="bg-card-dark border-b border-border-dark px-6 py-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-4">
                    <button
                      onClick={() => setSidebarOpen(!sidebarOpen)}
                      className="p-2 rounded-lg hover:bg-card-dark/50 transition-colors"
                    >
                      <MenuIcon />
                    </button>
                    
                    <div className="relative">
                      <input
                        type="text"
                        placeholder="Search projects and items... (⌘K)"
                        value={globalSearchTerm}
                        onChange={(e) => setGlobalSearchTerm(e.target.value)}
                        onFocus={() => setShowGlobalSearch(true)}
                        className="w-64 px-4 py-2 bg-background-dark border border-border-dark rounded-lg focus:outline-none focus:border-primary pl-10"
                      />
                      <div className="absolute left-3 top-2.5 text-gray-400">
                        <SearchIcon />
                      </div>
                      {globalSearchTerm && (
                        <button
                          onClick={() => setGlobalSearchTerm('')}
                          className="absolute right-3 top-2.5 text-gray-400 hover:text-white transition-colors"
                        >
                          <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24">
                            <path d="M19 6.41L17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z"/>
                          </svg>
                        </button>
                      )}

                      {/* Global Search Dropdown */}
                      {showGlobalSearch && (
                        <div className="absolute top-full mt-2 w-full bg-card-dark border border-border-dark rounded-lg shadow-xl z-50 max-h-96 overflow-y-auto">
                          {searchLoading ? (
                            <div className="p-4 text-center">
                              <div className="w-6 h-6 border-2 border-primary/20 border-t-primary rounded-full animate-spin mx-auto mb-2"></div>
                              <p className="text-gray-400 text-sm">Searching...</p>
                            </div>
                          ) : searchResults.projects.length === 0 && searchResults.items.length === 0 ? (
                            <div className="p-4 text-center">
                              <p className="text-gray-400 text-sm">
                                {globalSearchTerm ? `No results for "${globalSearchTerm}"` : 'Type to search projects and items'}
                              </p>
                            </div>
                          ) : (
                            <div className="py-2">
                              {/* Projects Results */}
                              {searchResults.projects.length > 0 && (
                                <div className="mb-2">
                                  <div className="px-4 py-2 text-xs font-semibold text-gray-400 uppercase tracking-wider">
                                    Projects ({searchResults.projects.length})
                                  </div>
                                  {searchResults.projects.map((project) => (
                                    <button
                                      key={project.id}
                                      onClick={() => {
                                        setSelectedProject(project);
                                        setShowGlobalSearch(false);
                                        setGlobalSearchTerm('');
                                      }}
                                      className="w-full px-4 py-3 flex items-center gap-3 hover:bg-card-dark/50 transition-colors text-left"
                                    >
                                      <div className="w-8 h-8 bg-primary/20 rounded-lg flex items-center justify-center">
                                        <FolderIcon />
                                      </div>
                                      <div className="flex-1 min-w-0">
                                        <p className="text-white font-medium truncate">{project.name}</p>
                                        <p className="text-gray-400 text-sm truncate">{project.description}</p>
                                      </div>
                                    </button>
                                  ))}
                                </div>
                              )}

                              {/* Items Results */}
                              {searchResults.items.length > 0 && (
                                <div>
                                  <div className="px-4 py-2 text-xs font-semibold text-gray-400 uppercase tracking-wider">
                                    Items ({searchResults.items.length})
                                  </div>
                                  {searchResults.items.map((item) => (
                                    <button
                                      key={item.id}
                                      onClick={() => {
                                        const project = projects.find(p => p.id === item.project_id);
                                        if (project) {
                                          setSelectedProject(project);
                                          setShowGlobalSearch(false);
                                          setGlobalSearchTerm('');
                                        }
                                      }}
                                      className="w-full px-4 py-3 flex items-center gap-3 hover:bg-card-dark/50 transition-colors text-left"
                                    >
                                      <div className="w-8 h-8 bg-blue-500/20 rounded-lg flex items-center justify-center">
                                        <ListIcon />
                                      </div>
                                      <div className="flex-1 min-w-0">
                                        <p className="text-white font-medium truncate">{item.title}</p>
                                        <p className="text-gray-400 text-sm truncate">
                                          {item.project_name} • {item.description}
                                        </p>
                                      </div>
                                    </button>
                                  ))}
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-4">
                    <button className="relative p-3 rounded-xl hover:bg-card-dark/50 transition-all duration-300 hover:scale-105 group">
                      <NotificationsIcon />
                    </button>
                    
                    <div className="relative">
                      <button className="w-12 h-12 bg-gradient-to-br from-gray-600 to-gray-700 rounded-2xl flex items-center justify-center shadow-lg hover:shadow-xl hover:from-gray-500 hover:to-gray-600 transition-all duration-300 hover:scale-105 group">
                        <span className="text-sm font-bold text-white">
                          {profile?.full_name?.charAt(0).toUpperCase() || user?.email?.charAt(0).toUpperCase()}
                        </span>
                      </button>
                    </div>
                    
                    <button
                      onClick={handleLogout}
                      className="px-6 py-3 bg-gradient-to-r from-red-500 to-red-600 hover:from-red-600 hover:to-red-700 text-white rounded-xl text-sm font-medium transition-all duration-300 hover:shadow-lg hover:shadow-red-500/25 hover:scale-105 flex items-center gap-2"
                    >
                      <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24">
                        <path d="M17 7l-1.41 1.41L6.83 16H17v2h2v2h2v2H6.83l8.58 8.59L17 7z"/>
                      </svg>
                      Logout
                    </button>
                  </div>
                </div>
              </header>

              {/* Page Content */}
              <main className="flex-1 overflow-auto">
                {loading ? (
                  <div className="flex items-center justify-center h-full p-8">
                    <div className="text-center">
                      <div className="w-12 h-12 border-4 border-primary/20 border-t-primary rounded-full animate-spin mx-auto mb-4"></div>
                      <p className="text-gray-400">Loading your projects...</p>
                    </div>
                  </div>
                ) : projects.length === 0 ? (
                  <div className="flex flex-col items-center justify-center h-full p-8">
                    <div className="text-center max-w-2xl">
                      <div className="w-20 h-20 bg-primary/10 rounded-full flex items-center justify-center mx-auto mb-6">
                        <RocketIcon />
                      </div>
                      
                      <h1 className="text-4xl font-bold mb-4">Welcome to Prioritize!</h1>
                      <p className="text-gray-400 text-lg mb-8">
                        Your workspace is looking a little empty. Let's get things moving by creating your first project to organize and score your backlog items.
                      </p>
                      
                      <div className="bg-card-dark border border-border-dark rounded-xl p-8 max-w-md mx-auto">
                        <h3 className="text-xl font-semibold mb-2">Ready for liftoff?</h3>
                        <p className="text-gray-400 mb-6">
                          Create a project, select a prioritization framework like RICE or WSJF, and start making data-driven decisions.
                        </p>
                        <button 
                          onClick={handleCreateProject}
                          className="w-full flex items-center justify-center gap-2 px-6 py-3 bg-primary hover:bg-primary/90 text-white rounded-lg font-medium transition-colors"
                        >
                          <AddIcon />
                          Create First Project
                        </button>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="p-6">
                    <div className="max-w-7xl mx-auto space-y-8">
                      {/* Dashboard Header */}
                      <div>
                        <h1 className="text-3xl font-bold mb-2">Dashboard</h1>
                        <p className="text-gray-400">Welcome back! Here's an overview of your product management workspace.</p>
                      </div>

                      {/* Stats Cards */}
                      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                        <div className="bg-gradient-to-br from-blue-500/10 to-blue-600/5 border border-blue-500/20 rounded-2xl p-6 backdrop-blur-sm hover:shadow-xl hover:shadow-blue-500/10 transition-all duration-300 hover:scale-105">
                          <div className="flex items-center justify-between mb-4">
                            <div className="w-14 h-14 bg-gradient-to-br from-blue-500 to-blue-600 rounded-2xl flex items-center justify-center shadow-lg">
                              <FolderIcon />
                            </div>
                            <div className="w-2 h-2 bg-blue-400 rounded-full animate-pulse"></div>
                          </div>
                          <h3 className="text-3xl font-bold text-white mb-1">{projects.length}</h3>
                          <p className="text-blue-300 text-sm font-medium">Total Projects</p>
                        </div>

                        <div className="bg-gradient-to-br from-emerald-500/10 to-emerald-600/5 border border-emerald-500/20 rounded-2xl p-6 backdrop-blur-sm hover:shadow-xl hover:shadow-emerald-500/10 transition-all duration-300 hover:scale-105">
                          <div className="flex items-center justify-between mb-4">
                            <div className="w-14 h-14 bg-gradient-to-br from-emerald-500 to-emerald-600 rounded-2xl flex items-center justify-center shadow-lg">
                              <ListIcon />
                            </div>
                            <div className="w-2 h-2 bg-emerald-400 rounded-full animate-pulse"></div>
                          </div>
                          <h3 className="text-3xl font-bold text-white mb-1">
                            {projects.reduce((sum, project) => sum + (project.items_count || 0), 0)}
                          </h3>
                          <p className="text-emerald-300 text-sm font-medium">Total Items</p>
                        </div>

                        <div className="bg-gradient-to-br from-amber-500/10 to-amber-600/5 border border-amber-500/20 rounded-2xl p-6 backdrop-blur-sm hover:shadow-xl hover:shadow-amber-500/10 transition-all duration-300 hover:scale-105">
                          <div className="flex items-center justify-between mb-4">
                            <div className="w-14 h-14 bg-gradient-to-br from-amber-500 to-amber-600 rounded-2xl flex items-center justify-center shadow-lg">
                              <svg className="w-7 h-7 text-white" fill="currentColor" viewBox="0 0 24 24">
                                <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"/>
                              </svg>
                            </div>
                            <span className="text-sm text-amber-400 font-semibold bg-amber-500/20 px-2 py-1 rounded-full">{weekStats.dueSoon}</span>
                          </div>
                          <h3 className="text-3xl font-bold text-white mb-1">{weekStats.dueSoon}</h3>
                          <p className="text-amber-300 text-sm font-medium">Due Soon</p>
                        </div>

                        <div className="bg-gradient-to-br from-purple-500/10 to-purple-600/5 border border-purple-500/20 rounded-2xl p-6 backdrop-blur-sm hover:shadow-xl hover:shadow-purple-500/10 transition-all duration-300 hover:scale-105">
                          <div className="flex items-center justify-between mb-4">
                            <div className="w-14 h-14 bg-gradient-to-br from-purple-500 to-purple-600 rounded-2xl flex items-center justify-center shadow-lg">
                              <svg className="w-7 h-7 text-white" fill="currentColor" viewBox="0 0 24 24">
                                <path d="M9 11H7v2h2v-2zm4 0h-2v2h2v-2zm4 0h-2v2h2v-2zm2-7h-1V2h-2v2H8V2H6v2H5c-1.11 0-1.99.9-1.99 2L3 20c0 1.1.89 2 2 2h14c1.1 0 2-.9 2-2V6c0-1.1-.9-2-2-2zm0 16H5V9h14v11z"/>
                              </svg>
                            </div>
                            <span className="text-sm text-purple-400 font-semibold bg-purple-500/20 px-2 py-1 rounded-full">Due</span>
                          </div>
                          <h3 className="text-3xl font-bold text-white mb-1">{weekStats.itemsThisWeek}</h3>
                          <p className="text-purple-300 text-sm font-medium">This Week</p>
                        </div>
                      </div>

                      {/* Projects Section */}
                      <div className="space-y-8">
                        <div className="flex justify-between items-center">
                          <div>
                            <h2 className="text-3xl font-bold text-white mb-2 bg-gradient-to-r from-white to-gray-400 bg-clip-text text-transparent">Projects</h2>
                            <p className="text-gray-400">Manage your product backlog and prioritization</p>
                          </div>
                          <button 
                            onClick={() => setShowCreateProject(true)}
                            className="flex items-center gap-2 px-6 py-3 bg-gradient-to-r from-primary to-primary/80 hover:from-primary/90 hover:to-primary/70 text-white rounded-xl font-medium transition-all duration-300 hover:shadow-lg hover:shadow-primary/25 hover:scale-105"
                          >
                            <AddIcon />
                            New Project
                          </button>
                        </div>

                        {/* Search Bar */}
                        <div className="mb-6">
                          <div className="relative max-w-md">
                            <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                              <SearchIcon />
                            </div>
                            <input
                              type="text"
                              placeholder="Search projects by name, description, app type, or business model..."
                              value={searchTerm}
                              onChange={(e) => setSearchTerm(e.target.value)}
                              className="w-full pl-10 pr-4 py-3 bg-[#1a1f2e] border border-[#2d3748] rounded-xl text-white placeholder-gray-400 focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 transition-all duration-300"
                            />
                            {searchTerm && (
                              <button
                                onClick={() => setSearchTerm('')}
                                className="absolute inset-y-0 right-0 pr-3 flex items-center"
                              >
                                <svg className="w-5 h-5 text-gray-400 hover:text-white transition-colors" fill="currentColor" viewBox="0 0 24 24">
                                  <path d="M19 6.41L17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z"/>
                                </svg>
                              </button>
                            )}
                          </div>
                          {searchTerm && (
                            <p className="mt-2 text-sm text-gray-400">
                              Found {filteredProjects.length} {filteredProjects.length === 1 ? 'project' : 'projects'} matching "{searchTerm}"
                            </p>
                          )}
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
                          {filteredProjects.map((project) => (
                            <div 
                              key={project.id} 
                              className="bg-gradient-to-br from-[#1a1f2e] to-[#0d1117] border border-[#2d3748] rounded-2xl p-6 hover:border-primary/50 hover:shadow-xl hover:shadow-primary/10 transition-all duration-300 hover:scale-105 cursor-pointer group"
                              onClick={() => setSelectedProject(project)}
                            >
                              <div className="flex justify-between items-start mb-6">
                                <div className="w-16 h-16 bg-gradient-to-br from-primary/20 to-primary/10 rounded-2xl flex items-center justify-center group-hover:from-primary/30 group-hover:to-primary/20 transition-all duration-300">
                                  <FolderIcon />
                                </div>
                                <span className={`px-3 py-1 text-xs font-semibold rounded-full border transition-all duration-300 ${
                                  project.status === 'active' 
                                    ? 'bg-gradient-to-r from-green-500/20 to-emerald-500/10 text-emerald-400 border-emerald-500/30 group-hover:border-emerald-500/50'
                                    : 'bg-gradient-to-r from-gray-500/20 to-gray-600/10 text-gray-400 border-gray-500/30 group-hover:border-gray-500/50'
                                }`}>
                                  {project.status}
                                </span>
                              </div>
                              
                              <h3 className="text-xl font-bold text-white mb-3 group-hover:text-primary transition-colors duration-300">{project.name}</h3>
                              <p className="text-gray-400 text-sm mb-6 line-clamp-2">{project.description}</p>
                              
                              <div className="flex items-center justify-between text-sm pt-4 border-t border-[#2d3748]">
                                <div className="flex items-center gap-4">
                                  <span className="text-gray-400 flex items-center gap-2 bg-[#0d1117] px-3 py-1 rounded-lg">
                                    <ListIcon />
                                    {project.items_count} items
                                  </span>
                                  <span className="text-gray-400 bg-[#0d1117] px-3 py-1 rounded-lg">
                                    {project.prioritization_model}
                                  </span>
                                </div>
                                <span className="text-gray-500 text-xs bg-[#0d1117] px-3 py-1 rounded-lg">
                                  {new Date(project.updated_at).toLocaleDateString()}
                                </span>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </main>
            </div>
          )}
        </main>
      </div>

      {/* Create Project Modal */}
      {showCreateProject && (
        <div 
          className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              setShowCreateProject(false);
            }
          }}
        >
          <div 
            className="bg-card-dark border border-border-dark rounded-xl max-w-2xl w-full max-h-[90vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-6 border-b border-border-dark">
              <div className="flex items-center justify-between">
                <h2 className="text-2xl font-bold">Create New Project</h2>
                <button
                  onClick={() => setShowCreateProject(false)}
                  className="p-2 rounded-lg hover:bg-card-dark/50 transition-colors"
                >
                  <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24">
                    <path d="M19 6.41L17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z"/>
                  </svg>
                </button>
              </div>
            </div>

            <form onSubmit={handleSubmit} className="p-6 space-y-6">
              {/* Project Name */}
              <div>
                <label className="block text-sm font-medium mb-2">Project Name *</label>
                <input
                  type="text"
                  value={formData.projectName}
                  onChange={(e) => setFormData(prev => ({ ...prev, projectName: e.target.value }))}
                  className={`w-full px-4 py-2 bg-background-dark border rounded-lg focus:outline-none focus:border-primary ${
                    errors.projectName ? 'border-red-500' : 'border-border-dark'
                  }`}
                  placeholder="Enter project name"
                />
                {errors.projectName && (
                  <p className="text-red-400 text-sm mt-1">{errors.projectName}</p>
                )}
              </div>

              {/* App Type */}
              <div>
                <label className="block text-sm font-medium mb-2">App Type *</label>
                <select
                  value={formData.appType}
                  onChange={(e) => setFormData(prev => ({ ...prev, appType: e.target.value }))}
                  className={`w-full px-4 py-2 bg-background-dark border rounded-lg focus:outline-none focus:border-primary ${
                    errors.appType ? 'border-red-500' : 'border-border-dark'
                  }`}
                >
                  <option value="">Select app type</option>
                  <option value="Web Application">Web Application</option>
                  <option value="Mobile App">Mobile App</option>
                  <option value="Desktop App">Desktop App</option>
                  <option value="API/Backend">API/Backend</option>
                  <option value="Microservices">Microservices</option>
                  <option value="SaaS Platform">SaaS Platform</option>
                  <option value="E-commerce">E-commerce</option>
                  <option value="Progressive Web App">Progressive Web App</option>
                </select>
                {errors.appType && (
                  <p className="text-red-400 text-sm mt-1">{errors.appType}</p>
                )}
              </div>

              {/* App URL */}
              <div>
                <label className="block text-sm font-medium mb-2">Application URL (Optional)</label>
                <input
                  type="text"
                  value={formData.appUrl}
                  onChange={(e) => setFormData(prev => ({ ...prev, appUrl: e.target.value }))}
                  className="w-full px-4 py-2 bg-background-dark border border-border-dark rounded-lg focus:outline-none focus:border-primary"
                  placeholder="https://your-app-url.com"
                />
                <p className="text-gray-400 text-xs mt-1">Enter the live URL of your application (if available)</p>
              </div>

              {/* Business Model */}
              <div>
                <label className="block text-sm font-medium mb-2">Business Model *</label>
                <select
                  value={formData.businessModel}
                  onChange={(e) => setFormData(prev => ({ ...prev, businessModel: e.target.value }))}
                  className={`w-full px-4 py-2 bg-background-dark border rounded-lg focus:outline-none focus:border-primary ${
                    errors.businessModel ? 'border-red-500' : 'border-border-dark'
                  }`}
                >
                  <option value="">Select business model</option>
                  <option value="B2B SaaS">B2B SaaS</option>
                  <option value="B2C SaaS">B2C SaaS</option>
                  <option value="Marketplace">Marketplace</option>
                  <option value="E-commerce">E-commerce</option>
                  <option value="Subscription">Subscription</option>
                  <option value="Freemium">Freemium</option>
                  <option value="Advertising">Advertising</option>
                  <option value="Enterprise">Enterprise</option>
                </select>
                {errors.businessModel && (
                  <p className="text-red-400 text-sm mt-1">{errors.businessModel}</p>
                )}
              </div>

              {/* Tech Stack */}
              <div>
                <label className="block text-sm font-medium mb-2">Technology Stack *</label>
                <div className="space-y-2">
                  <div className="flex flex-wrap gap-2">
                    {['React', 'Vue.js', 'Angular', 'Node.js', 'Python', 'Django', 'Ruby on Rails', 'PostgreSQL', 'MongoDB', 'AWS', 'Docker', 'Kubernetes', 'Swift', 'Kotlin', 'Java', 'Flutter', 'React Native', 'TypeScript', 'JavaScript', 'Next.js', 'Express.js', 'MongoDB', 'MySQL', 'Redis', 'GraphQL', 'REST API', 'Firebase', 'Vercel', 'Heroku', 'Azure', 'Google Cloud', 'Machine Learning', 'AI/ML', 'TensorFlow', 'PyTorch', 'Blockchain', 'Web3', 'Ethereum', 'Smart Contracts', 'DevOps', 'CI/CD', 'GitHub Actions', 'Jenkins', 'Terraform', 'Ansible', 'Microservices', 'Serverless', 'Lambda', 'Kubernetes', 'Docker Swarm'].slice(0, showMoreTech ? 50 : 6).map((tech) => (
                      <button
                        key={tech}
                        type="button"
                        onClick={() => handleTechStackToggle(tech)}
                        className={`px-3 py-1 rounded-lg border transition-colors ${
                          formData.techStack.includes(tech)
                            ? 'bg-primary text-white border-primary'
                            : 'bg-background-dark border-border-dark hover:border-primary'
                        }`}
                      >
                        {tech}
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowMoreTech(!showMoreTech)}
                    className="text-primary hover:text-primary/80 text-sm"
                  >
                    {showMoreTech ? 'Show less' : 'Show more technologies'}
                  </button>
                </div>
                {errors.techStack && (
                  <p className="text-red-400 text-sm mt-1">{errors.techStack}</p>
                )}
              </div>

              {/* Prioritization Model */}
              <div>
                <label className="block text-sm font-medium mb-2">Prioritization Model *</label>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {[
                    { id: 'RICE', name: 'RICE', description: 'Reach, Impact, Confidence, Effort' },
                    { id: 'MoSCoW', name: 'MoSCoW', description: 'Must, Should, Could, Won\'t' },
                    { id: 'ICE', name: 'ICE', description: 'Impact, Confidence, Ease', disabled: true },
                    { id: 'Value vs Effort', name: 'Value vs Effort', description: 'Value vs Effort Matrix', disabled: true }
                  ].map((model) => (
                    <button
                      key={model.id}
                      type="button"
                      onClick={() => !model.disabled && setFormData(prev => ({ ...prev, prioritizationModel: model.id }))}
                      disabled={model.disabled}
                      className={`p-4 rounded-lg border transition-all text-left relative ${
                        formData.prioritizationModel === model.id && !model.disabled
                          ? 'bg-primary/10 border-primary text-primary'
                          : model.disabled
                          ? 'bg-gray-800/30 border-gray-700/50 text-gray-500 cursor-not-allowed opacity-60'
                          : 'bg-background-dark border-border-dark hover:border-primary/50 hover:bg-card-dark/50'
                      }`}
                    >
                      <div className="font-semibold mb-1">{model.name}</div>
                      <div className="text-xs text-gray-400">{model.description}</div>
                      {model.disabled && (
                        <div className="absolute top-2 right-2">
                          <span className="text-xs bg-yellow-500/20 text-yellow-400 px-2 py-1 rounded-full font-medium">
                            Coming Soon
                          </span>
                        </div>
                      )}
                    </button>
                  ))}
                </div>
                {errors.prioritizationModel && (
                  <p className="text-red-400 text-sm mt-1">{errors.prioritizationModel}</p>
                )}
              </div>

              {/* Form Actions */}
              <div className="flex gap-4 pt-4">
                <button
                  type="button"
                  onClick={() => setShowCreateProject(false)}
                  className="flex-1 px-4 py-2 bg-background-dark border border-border-dark rounded-lg hover:bg-card-dark/50 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-1 px-4 py-2 bg-primary hover:bg-primary/90 text-white rounded-lg font-medium transition-colors"
                >
                  Create Project
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
