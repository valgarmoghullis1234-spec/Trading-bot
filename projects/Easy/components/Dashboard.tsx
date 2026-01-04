import React, { useState, useEffect } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { createProject, getUserProjects, Project } from '../lib/projects';
import { ProjectDetail } from './ProjectDetail';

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
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [loading, setLoading] = useState(true);
  const [selectedProject, setSelectedProject] = useState<Project | null>(null);
  const [formData, setFormData] = useState({
    projectName: '',
    appType: '',
    businessModel: '',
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
        console.log('🔄 Loading projects for user:', user.id);
        const userProjects = await getUserProjects(user.id);
        console.log('✅ Dashboard projects loaded:', userProjects.length);
        setProjects(userProjects);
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

  return (
    <div className="min-h-screen bg-background-dark text-white">
      <div className="flex min-h-screen">
        {/* Sidebar */}
        <aside className={`${sidebarOpen ? 'w-64' : 'w-20'} h-screen bg-card-dark border-r border-border-dark transition-all duration-300 flex flex-col`}>
          {/* Sidebar Header */}
          <div className="px-6 py-4 border-b border-border-dark">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 bg-primary rounded-lg flex items-center justify-center">
                <span className="text-white font-bold text-sm">P</span>
              </div>
              {sidebarOpen && (
                <h2 className="text-xl font-bold">Prioritize</h2>
              )}
            </div>
          </div>

          {/* Navigation */}
          <nav className="flex-1 p-4 space-y-2">
            <button
              onClick={() => setSelectedProject(null)}
              className={`flex items-center gap-3 px-3 py-2 rounded-lg transition-colors w-full text-left ${
                selectedProject ? 'hover:bg-card-dark/50 text-gray-400 hover:text-white' : 'bg-primary/10 text-primary'
              }`}
            >
              <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24">
                <path d="M3 13h8V3H3v10zm0 8h8v-6H3v6zm10 0h8V11h-8v10zm0-18v6h8V3h-8z"/>
              </svg>
              {sidebarOpen && <span>Dashboard</span>}
            </button>
            <button
              onClick={() => onViewChange && onViewChange('projects')}
              className={`flex items-center gap-3 px-3 py-2 rounded-lg transition-colors w-full text-left ${
                selectedProject ? 'bg-primary/10 text-primary' : 'hover:bg-card-dark/50 text-gray-400 hover:text-white'
              }`}
            >
              <FolderIcon />
              {sidebarOpen && <span>Projects</span>}
            </button>
            <a href="#" className="flex items-center gap-3 px-3 py-2 rounded-lg hover:bg-card-dark/50 text-gray-400 hover:text-white transition-colors">
              <ListIcon />
              {sidebarOpen && <span>Backlog</span>}
            </a>
            <a href="#" className="flex items-center gap-3 px-3 py-2 rounded-lg hover:bg-card-dark/50 text-gray-400 hover:text-white transition-colors">
              <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24">
                <path d="M19.14 12.94c.04-.3.06-.61.06-.94 0-.32-.02-.64-.07-.94l2.03-1.58c.18-.14.23-.41.12-.61l-1.92-3.32c-.12-.22-.37-.29-.59-.22l-2.39.96c-.5-.38-1.03-.7-1.62-.94l-.36-2.54c-.04-.24-.24-.41-.48-.41h-3.84c-.24 0-.43.17-.47.41l-.36 2.54c-.59.24-1.13.57-1.62.94l-2.39-.96c-.22-.08-.47 0-.59.22L2.74 8.87c-.12.21-.08.47.12.61l2.03 1.58c-.05.3-.09.63-.09.94s.02.64.07.94l-2.03 1.58c-.18.14-.23.41-.12.61l1.92 3.32c.12.22.37.29.59.22l2.39-.96c.5.38 1.03.7 1.62.94l.36 2.54c.05.24.24.41.48.41h3.84c.24 0 .44-.17.47-.41l.36-2.54c.59-.24 1.13-.56 1.62-.94l2.39.96c.22.08.47 0 .59-.22l1.92-3.32c.12-.22.07-.47-.12-.61l-2.01-1.58zM12 15.6c-1.98 0-3.6-1.62-3.6-3.6s1.62-3.6 3.6-3.6 3.6 1.62 3.6 3.6-1.62 3.6-3.6 3.6z"/>
              </svg>
              {sidebarOpen && <span>Settings</span>}
            </a>
          </nav>

          {/* Sidebar Footer */}
          <div className="p-4 border-t border-border-dark">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 bg-gray-600 rounded-full flex items-center justify-center">
                <span className="text-sm font-medium">
                  {profile?.full_name?.charAt(0).toUpperCase() || user?.email?.charAt(0).toUpperCase()}
                </span>
              </div>
              {sidebarOpen && (
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium truncate">
                    {profile?.full_name || user?.email}
                  </p>
                </div>
              )}
            </div>
          </div>
        </aside>

        {/* Main Content */}
        <main className="flex-1">
          {selectedProject ? (
            <ProjectDetail 
              project={selectedProject} 
              onBack={() => setSelectedProject(null)}
              onProjectUpdate={loadProjects}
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
                        placeholder="Search items..."
                        className="w-64 px-4 py-2 bg-background-dark border border-border-dark rounded-lg focus:outline-none focus:border-primary pl-10"
                      />
                      <div className="absolute left-3 top-2.5 text-gray-400">
                        <SearchIcon />
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-4">
                    <button className="p-2 rounded-lg hover:bg-card-dark/50 transition-colors">
                      <NotificationsIcon />
                    </button>
                    
                    <div className="w-10 h-10 bg-gray-600 rounded-full flex items-center justify-center">
                      <span className="text-sm font-medium">
                        {profile?.full_name?.[0] || user?.email?.[0]?.toUpperCase()}
                      </span>
                    </div>
                    
                    <button
                      onClick={handleLogout}
                      className="px-4 py-2 bg-red-500 hover:bg-red-600 text-white rounded-lg text-sm font-medium transition-colors"
                    >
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
                        <div className="bg-card-dark border border-border-dark rounded-xl p-6">
                          <div className="flex items-center justify-between mb-4">
                            <div className="w-12 h-12 bg-blue-500/20 rounded-lg flex items-center justify-center">
                              <FolderIcon />
                            </div>
                            <span className="text-sm text-green-400">+12%</span>
                          </div>
                          <h3 className="text-2xl font-bold text-white mb-1">{projects.length}</h3>
                          <p className="text-gray-400 text-sm">Total Projects</p>
                        </div>

                        <div className="bg-card-dark border border-border-dark rounded-xl p-6">
                          <div className="flex items-center justify-between mb-4">
                            <div className="w-12 h-12 bg-green-500/20 rounded-lg flex items-center justify-center">
                              <ListIcon />
                            </div>
                            <span className="text-sm text-green-400">+8%</span>
                          </div>
                          <h3 className="text-2xl font-bold text-white mb-1">
                            {projects.reduce((sum, project) => sum + (project.items_count || 0), 0)}
                          </h3>
                          <p className="text-gray-400 text-sm">Total Items</p>
                        </div>

                        <div className="bg-card-dark border border-border-dark rounded-xl p-6">
                          <div className="flex items-center justify-between mb-4">
                            <div className="w-12 h-12 bg-purple-500/20 rounded-lg flex items-center justify-center">
                              <svg className="w-6 h-6" fill="currentColor" viewBox="0 0 24 24">
                                <path d="M9 11H7v2h2v-2zm4 0h-2v2h2v-2zm4 0h-2v2h2v-2zm2-7h-1V2h-2v2H8V2H6v2H5c-1.11 0-1.99.9-1.99 2L3 20c0 1.1.89 2 2 2h14c1.1 0 2-.9 2-2V6c0-1.1-.9-2-2-2zm0 16H5V9h14v11z"/>
                              </svg>
                            </div>
                            <span className="text-sm text-yellow-400">Due</span>
                          </div>
                          <h3 className="text-2xl font-bold text-white mb-1">3</h3>
                          <p className="text-gray-400 text-sm">This Week</p>
                        </div>

                        <div className="bg-card-dark border border-border-dark rounded-xl p-6">
                          <div className="flex items-center justify-between mb-4">
                            <div className="w-12 h-12 bg-orange-500/20 rounded-lg flex items-center justify-center">
                              <svg className="w-6 h-6" fill="currentColor" viewBox="0 0 24 24">
                                <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"/>
                              </svg>
                            </div>
                            <span className="text-sm text-green-400">High</span>
                          </div>
                          <h3 className="text-2xl font-bold text-white mb-1">RICE</h3>
                          <p className="text-gray-400 text-sm">Top Priority</p>
                        </div>
                      </div>

                      {/* Projects Section */}
                      <div>
                        <div className="flex justify-between items-center mb-6">
                          <div>
                            <h2 className="text-2xl font-bold text-white mb-2">Projects</h2>
                            <p className="text-gray-400">Manage your product backlog and prioritization</p>
                          </div>
                          <button 
                            onClick={() => setShowCreateProject(true)}
                            className="flex items-center gap-2 px-4 py-2 bg-primary hover:bg-primary/90 text-white rounded-lg font-medium transition-colors"
                          >
                            <AddIcon />
                            New Project
                          </button>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                          {projects.map((project) => (
                            <div 
                              key={project.id} 
                              className="bg-[#1a1f2e] border border-[#2d3748] rounded-xl p-6 hover:border-primary/50 hover:shadow-lg transition-all cursor-pointer"
                              onClick={() => setSelectedProject(project)}
                            >
                              <div className="flex justify-between items-start mb-4">
                                <div className="w-12 h-12 bg-[#135bec]/20 rounded-lg flex items-center justify-center">
                                  <FolderIcon />
                                </div>
                                <span className={`px-2 py-1 text-xs rounded-full border ${
                                  project.status === 'active' 
                                    ? 'bg-[#10b981]/20 text-[#10b981] border-[#10b981]/30'
                                    : 'bg-[#6b7280]/20 text-[#6b7280] border-[#6b7280]/30'
                                }`}>
                                  {project.status}
                                </span>
                              </div>
                              
                              <h3 className="text-lg font-semibold text-white mb-2">{project.name}</h3>
                              <p className="text-[#9ca3af] text-sm mb-4">{project.description}</p>
                              
                              <div className="flex items-center justify-between text-sm">
                                <div className="flex items-center gap-4">
                                  <span className="text-[#9ca3af] flex items-center gap-1">
                                    <ListIcon />
                                    {project.items_count} items
                                  </span>
                                  <span className="text-[#9ca3af]">
                                    {project.prioritization_model}
                                  </span>
                                </div>
                                <span className="text-[#6b7280] text-xs">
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
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-card-dark border border-border-dark rounded-xl max-w-2xl w-full max-h-[90vh] overflow-y-auto">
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
                    {['React', 'Vue.js', 'Angular', 'Node.js', 'Python', 'Django', 'Ruby on Rails', 'PostgreSQL', 'MongoDB', 'AWS', 'Docker', 'Kubernetes'].slice(0, showMoreTech ? 12 : 6).map((tech) => (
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
                    { id: 'WSJF', name: 'WSJF', description: 'Weighted Shortest Job First' },
                    { id: 'MoSCoW', name: 'MoSCoW', description: 'Must, Should, Could, Won\'t' },
                    { id: 'Kano Model', name: 'Kano Model', description: 'Customer satisfaction analysis' },
                    { id: 'ICE', name: 'ICE', description: 'Impact, Confidence, Ease' },
                    { id: 'Value vs Effort', name: 'Value vs Effort', description: 'Value vs Effort Matrix' }
                  ].map((model) => (
                    <button
                      key={model.id}
                      type="button"
                      onClick={() => setFormData(prev => ({ ...prev, prioritizationModel: model.id }))}
                      className={`p-4 rounded-lg border transition-all text-left ${
                        formData.prioritizationModel === model.id
                          ? 'bg-primary/10 border-primary text-primary'
                          : 'bg-background-dark border-border-dark hover:border-primary/50 hover:bg-card-dark/50'
                      }`}
                    >
                      <div className="font-semibold mb-1">{model.name}</div>
                      <div className="text-xs text-gray-400">{model.description}</div>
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
