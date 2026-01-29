import React, { useState, useEffect, useRef, useMemo } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { getUserProjects, createProject, Project } from '../lib/projects';
import { ProjectDetail } from './ProjectDetail';

// Icon components
const FolderIcon = () => (
  <svg className="w-6 h-6" fill="currentColor" viewBox="0 0 24 24">
    <path d="M10 4H4c-1.11 0-2 .89-2 2v12c0 1.11.89 2 2 2h16c1.11 0 2-.89 2-2V8c0-1.11-.89-2-2-2h-8l-2-2z"/>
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

const AddIcon = () => (
  <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24">
    <path d="M19 13h-6v6h-2v-6H5v-2h6V5h2v6h6v2z"/>
  </svg>
);

export const Projects: React.FC<{ onViewChange?: (view: string) => void }> = ({ onViewChange }) => {
  const { user, profile, signOut } = useAuth();
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);
  const [initialLoad, setInitialLoad] = useState(true);
  const [selectedProject, setSelectedProject] = useState<Project | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [showCreateProject, setShowCreateProject] = useState(false);
  const [formData, setFormData] = useState({
    projectName: '',
    appType: '',
    businessModel: '',
    techStack: [] as string[],
    prioritizationModel: ''
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [showMoreTech, setShowMoreTech] = useState(false);

  // Cache projects to avoid unnecessary re-fetches
  const projectsCache = useRef<Project[]>([]);

  // Load projects from database with caching
  const loadProjects = async (forceRefresh = false) => {
    if (!user || !user.id) {
      console.warn('⚠️ loadProjects called without valid user:', user);
      setProjects([]);
      setLoading(false);
      setInitialLoad(false);
      return;
    }
    
    console.log('🔄 Loading projects for user:', user.id);
    
    // Return cached data if available and not forcing refresh
    if (!forceRefresh && projectsCache.current.length > 0) {
      console.log('📦 Using cached projects');
      setProjects(projectsCache.current);
      setLoading(false);
      setInitialLoad(false);
      return;
    }

    setLoading(true);
    try {
      const userProjects = await getUserProjects(user.id);
      console.log('✅ Projects loaded:', userProjects.length);
      setProjects(userProjects);
      projectsCache.current = userProjects; // Cache the results
    } catch (error) {
      console.error('Error loading projects:', error);
      setProjects([]); // Clear projects on error
    } finally {
      setLoading(false);
      setInitialLoad(false);
    }
  };

  useEffect(() => {
    loadProjects();
  }, [user]);

  const validateForm = () => {
    console.log('🔍 Validating form...');
    const newErrors: Record<string, string> = {};
    
    if (!formData.projectName.trim()) {
      newErrors.projectName = 'Project name is required';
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
    
    console.log('📝 Validation errors:', newErrors);
    setErrors(newErrors);
    
    const isValid = Object.keys(newErrors).length === 0;
    console.log('✅ Form is valid:', isValid);
    
    return isValid;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    console.log('🔍 Submit button clicked');
    console.log('📝 Form data:', formData);
    console.log('👤 User:', user);
    console.log('👤 User ID:', user?.id);
    console.log('👤 User object:', JSON.stringify(user, null, 2));
    
    if (validateForm()) {
      console.log('✅ Form validation passed');
      try {
        if (!user || !user.id) {
          console.error('❌ No user found or user ID is missing');
          alert('Please log in to create a project');
          return;
        }
        
        console.log('🚀 Creating project with data:', {
          name: formData.projectName,
          app_type: formData.appType,
          business_model: formData.businessModel,
          tech_stack: formData.techStack,
          prioritization_model: formData.prioritizationModel,
          user_id: user.id
        });
        
        const newProject = await createProject({
          name: formData.projectName,
          app_type: formData.appType,
          business_model: formData.businessModel,
          tech_stack: formData.techStack,
          prioritization_model: formData.prioritizationModel,
          user_id: user.id
        });

        console.log('✅ Project created successfully:', newProject);

        // Update both state and cache
        const updatedProjects = [newProject, ...projects];
        setProjects(updatedProjects);
        projectsCache.current = updatedProjects;
        
        console.log('🔄 Updated projects list');
        
        setShowCreateProject(false);
        setFormData({
          projectName: '',
          appType: '',
          businessModel: '',
          techStack: [],
          prioritizationModel: ''
        });
        setErrors({});
        
        console.log('🎉 Form reset and modal closed');
      } catch (error) {
        console.error('❌ Error creating project:', error);
        console.error('❌ Error details:', {
          message: error.message,
          stack: error.stack,
          name: error.name
        });
        
        // Show user-friendly error message
        alert(`Failed to create project: ${error.message || 'Unknown error'}`);
      }
    } else {
      console.log('❌ Form validation failed:', errors);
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

  // Loading skeleton component
const ProjectSkeleton = () => (
  <div className="bg-gradient-to-br from-card-dark to-background-dark border border-border-dark rounded-2xl p-6 animate-pulse">
    <div className="flex justify-between items-start mb-6">
      <div className="w-14 h-14 bg-gradient-to-br from-primary/20 to-primary/10 rounded-2xl"></div>
      <div className="w-20 h-6 bg-slate-700/50 rounded-full"></div>
    </div>
    <div className="space-y-4">
      <div className="h-6 bg-slate-700/50 rounded-lg w-3/4"></div>
      <div className="h-4 bg-slate-700/50 rounded-lg w-full"></div>
      <div className="h-4 bg-slate-700/50 rounded-lg w-5/6"></div>
      <div className="flex items-center gap-4">
        <div className="h-4 bg-slate-700/50 rounded w-8"></div>
        <div className="h-4 bg-slate-700/50 rounded w-16"></div>
      </div>
    </div>
    <div className="pt-4 border-t border-border-dark/50 mt-4">
      <div className="h-3 bg-slate-700/50 rounded w-24"></div>
    </div>
  </div>
);

// Filter projects based on search term (memoized)
const filteredProjects = useMemo(() => {
  if (!searchTerm.trim()) return projects;
  return projects.filter(project =>
    project.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    project.description.toLowerCase().includes(searchTerm.toLowerCase())
  );
}, [projects, searchTerm]);

  if (selectedProject) {
    return (
      <ProjectDetail 
        project={selectedProject} 
        onBack={() => setSelectedProject(null)}
        onProjectUpdate={loadProjects}
        onToggleSidebar={() => {}}
      />
    );
  }

  return (
    <div className="min-h-screen bg-background-dark text-white">
      <div className="flex min-h-screen">
        {/* Sidebar */}
        <aside className="w-64 h-screen bg-card-dark border-r border-border-dark flex flex-col">
          {/* Sidebar Header */}
          <div className="px-6 py-4 border-b border-border-dark">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 bg-primary rounded-lg flex items-center justify-center">
                <span className="text-white font-bold text-sm">P</span>
              </div>
              <h2 className="text-xl font-bold">Prioritize</h2>
            </div>
          </div>

          {/* Navigation */}
          <nav className="flex-1 p-4 space-y-2">
            <a href="#" 
              onClick={() => onViewChange && onViewChange('dashboard')}
              className="flex items-center gap-3 px-3 py-2 rounded-lg hover:bg-card-dark/50 text-gray-400 hover:text-white transition-colors">
              <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24">
                <path d="M3 13h8V3H3v10zm0 8h8v-6H3v6zm10 0h8V11h-8v10zm0-18v6h8V3h-8z"/>
              </svg>
              <span>Dashboard</span>
            </a>
            <button
              className="flex items-center gap-3 px-3 py-2 rounded-lg bg-primary/10 text-primary transition-colors w-full text-left"
            >
              <FolderIcon />
              <span>Projects</span>
            </button>
          </nav>

          {/* Sidebar Footer */}
          <div className="p-4 border-t border-border-dark">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 bg-gray-600 rounded-full flex items-center justify-center">
                <span className="text-sm font-medium">
                  {profile?.full_name?.charAt(0).toUpperCase() || user?.email?.charAt(0).toUpperCase()}
                </span>
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium truncate">
                  {profile?.full_name || user?.email}
                </p>
              </div>
            </div>
          </div>
        </aside>

        {/* Main Content */}
        <main className="flex-1">
          <div className="flex flex-col">
            {/* Top Header */}
            <header className="bg-card-dark border-b border-border-dark px-6 py-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-4">
                  <button
                    className="p-2 rounded-lg hover:bg-card-dark/50 transition-colors"
                  >
                    <MenuIcon />
                  </button>
                  
                  <div className="relative">
                    <input
                      type="text"
                      placeholder="Search projects..."
                      value={searchTerm}
                      onChange={(e) => setSearchTerm(e.target.value)}
                      className="w-64 px-4 py-2 bg-background-dark border border-border-dark rounded-lg focus:outline-none focus:border-primary pl-10"
                    />
                    <div className="absolute left-3 top-2.5 text-gray-400">
                      <SearchIcon />
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-4">
                  <button
                    onClick={() => setShowCreateProject(true)}
                    className="flex items-center gap-2 px-4 py-2 bg-primary hover:bg-primary/90 text-white rounded-lg font-medium transition-colors"
                  >
                    <AddIcon />
                    New Project
                  </button>
                  
                  <button className="p-2 rounded-lg hover:bg-card-dark/50 transition-colors">
                    <svg className="w-6 h-6" fill="currentColor" viewBox="0 0 24 24">
                      <path d="M12 22c1.1 0 2-.9 2-2h-4c0 1.1.89 2 2 2zm6-6v-5c0-3.07-1.64-5.64-4.5-6.32V4c0-.83-.67-1.5-1.5-1.5s-1.5.67-1.5 1.5v.68C7.63 5.36 6 7.92 6 11v5l-2 2v1h16v-1l-2-2z"/>
                    </svg>
                  </button>
                  
                  <div className="w-10 h-10 bg-gray-600 rounded-full flex items-center justify-center">
                    <span className="text-sm font-medium">
                      {profile?.full_name?.[0] || user?.email?.[0]?.toUpperCase()}
                    </span>
                  </div>
                  
                  <button
                    onClick={signOut}
                    className="px-4 py-2 bg-red-500 hover:bg-red-600 text-white rounded-lg text-sm font-medium transition-colors"
                  >
                    Logout
                  </button>
                </div>
              </div>
            </header>

            {/* Page Content */}
            <main className="flex-1 overflow-auto">
              {initialLoad ? (
                <div className="p-8">
                  <div className="mb-8">
                    <div className="flex items-center justify-between mb-4">
                      <div>
                        <div className="h-10 bg-slate-700/50 rounded-lg w-32 mb-2 animate-pulse"></div>
                        <div className="h-6 bg-slate-700/50 rounded-lg w-64 animate-pulse"></div>
                      </div>
                      <div className="text-right">
                        <div className="h-8 bg-slate-700/50 rounded-lg w-16 mb-1 animate-pulse"></div>
                        <div className="h-4 bg-slate-700/50 rounded-lg w-24 animate-pulse"></div>
                      </div>
                    </div>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
                    {[1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
                      <ProjectSkeleton key={i} />
                    ))}
                  </div>
                </div>
              ) : filteredProjects.length === 0 ? (
                <div className="flex flex-col items-center justify-center h-full p-8">
                  <div className="text-center max-w-2xl">
                    <div className="w-20 h-20 bg-primary/10 rounded-full flex items-center justify-center mx-auto mb-6">
                      <FolderIcon />
                    </div>
                    
                    <h1 className="text-4xl font-bold mb-4">No Projects Found</h1>
                    <p className="text-gray-400 text-lg mb-8">
                      {searchTerm ? 'No projects match your search criteria.' : 'You haven\'t created any projects yet.'}
                    </p>
                    
                    {!searchTerm && (
                      <div className="bg-card-dark border border-border-dark rounded-xl p-8 max-w-md mx-auto">
                        <h3 className="text-xl font-semibold mb-2">Create Your First Project</h3>
                        <p className="text-gray-400 mb-6">
                          Start organizing your work by creating a project and adding items to prioritize.
                        </p>
                        <button className="w-full flex items-center justify-center gap-2 px-6 py-3 bg-primary hover:bg-primary/90 text-white rounded-lg font-medium transition-colors">
                          <AddIcon />
                          Create Project
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              ) : (
                <div className="p-8">
                  {/* Page Header */}
                  <div className="mb-8">
                    <div className="flex items-center justify-between mb-4">
                      <div>
                        <h1 className="text-4xl font-bold text-white mb-2">Projects</h1>
                        <p className="text-slate-400 text-lg">
                          Manage and organize your prioritization projects
                        </p>
                      </div>
                      <div className="flex items-center gap-3">
                        <div className="text-right">
                          <p className="text-2xl font-bold text-primary">{filteredProjects.length}</p>
                          <p className="text-sm text-slate-400">Total Projects</p>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Projects Grid */}
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
                    {filteredProjects.map((project) => (
                      <div 
                        key={project.id} 
                        className="group relative bg-gradient-to-br from-card-dark to-background-dark border border-border-dark rounded-2xl p-6 hover:border-primary/30 hover:shadow-xl hover:shadow-primary/5 transition-all duration-300 cursor-pointer transform hover:-translate-y-1"
                        onClick={() => setSelectedProject(project)}
                      >
                        {/* Project Header */}
                        <div className="flex justify-between items-start mb-6">
                          <div className="w-14 h-14 bg-gradient-to-br from-primary/20 to-primary/10 rounded-2xl flex items-center justify-center group-hover:from-primary/30 group-hover:to-primary/20 transition-all duration-300">
                            <FolderIcon />
                          </div>
                          <span className={`px-3 py-1 text-xs font-medium rounded-full border backdrop-blur-sm ${
                            project.status === 'active' 
                              ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'
                              : 'bg-slate-500/10 text-slate-400 border-slate-500/20'
                          }`}>
                            {project.status}
                          </span>
                        </div>
                        
                        {/* Project Content */}
                        <div className="space-y-4">
                          <div>
                            <h3 className="text-xl font-bold text-white mb-2 group-hover:text-primary transition-colors duration-300">
                              {project.name}
                            </h3>
                            <p className="text-slate-400 text-sm leading-relaxed line-clamp-2">
                              {project.description || 'No description available'}
                            </p>
                          </div>
                          
                          {/* Project Stats */}
                          <div className="flex items-center justify-between text-sm">
                            <div className="flex items-center gap-4">
                              <div className="flex items-center gap-1">
                                <svg className="w-4 h-4 text-slate-500" fill="currentColor" viewBox="0 0 24 24">
                                  <path d="M3 13h8V3H3v10zm0 8h8v-6H3v6zm10 0h8V11h-8v10zm0-18v6h8V3h-8z"/>
                                </svg>
                                <span className="text-slate-400">
                                  {project.items_count || 0}
                                </span>
                              </div>
                              <div className="flex items-center gap-1">
                                <svg className="w-4 h-4 text-slate-500" fill="currentColor" viewBox="0 0 24 24">
                                  <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"/>
                                </svg>
                                <span className="text-slate-400 text-xs uppercase">
                                  {project.prioritization_model}
                                </span>
                              </div>
                            </div>
                          </div>

                          {/* Project Footer */}
                          <div className="pt-4 border-t border-border-dark/50">
                            <div className="flex items-center justify-between">
                              <div className="flex items-center gap-2 text-xs text-slate-500">
                                <svg className="w-3 h-3" fill="currentColor" viewBox="0 0 24 24">
                                  <path d="M11.99 2C6.47 2 2 6.48 2 12s4.47 10 9.99 10C17.52 22 22 17.52 22 12S17.52 2 11.99 2zM12 20c-4.42 0-8-3.58-8-8s3.58-8 8-8 8 3.58 8 8-3.58 8-8 8zm.5-13H11v6l5.25 3.15.75-1.23-4.5-2.67z"/>
                                </svg>
                                <span>Updated {new Date(project.updated_at).toLocaleDateString()}</span>
                              </div>
                              <div className="opacity-0 group-hover:opacity-100 transition-opacity duration-300">
                                <svg className="w-4 h-4 text-primary" fill="currentColor" viewBox="0 0 24 24">
                                  <path d="M10 6L8.59 7.41 13.17 12l-4.58 4.59L10 18l6-6z"/>
                                </svg>
                              </div>
                            </div>
                          </div>
                        </div>

                        {/* Hover Overlay */}
                        <div className="absolute inset-0 bg-gradient-to-t from-primary/5 to-transparent rounded-2xl opacity-0 group-hover:opacity-100 transition-opacity duration-300 pointer-events-none"></div>
                      </div>
                    ))}
                  </div>

                  {/* Empty State for Filtered Results */}
                  {filteredProjects.length === 0 && searchTerm && (
                    <div className="flex flex-col items-center justify-center py-16">
                      <div className="w-16 h-16 bg-slate-700/50 rounded-2xl flex items-center justify-center mb-4">
                        <SearchIcon />
                      </div>
                      <h3 className="text-xl font-semibold text-white mb-2">No projects found</h3>
                      <p className="text-slate-400 text-center max-w-md">
                        No projects match your search criteria. Try adjusting your search terms.
                      </p>
                    </div>
                  )}
                </div>
              )}
            </main>
          </div>
        </main>

        {/* Create Project Modal */}
        {showCreateProject && (
          <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
            <div className="bg-card-dark border border-border-dark rounded-xl p-6 w-full max-w-2xl max-h-[90vh] overflow-y-auto">
              <div className="flex justify-between items-center mb-6">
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

              <form onSubmit={handleSubmit} className="space-y-6">
                <div>
                  <label className="block text-sm font-medium mb-2">Project Name</label>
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
                    <p className="mt-1 text-sm text-red-500">{errors.projectName}</p>
                  )}
                </div>

                <div>
                  <label className="block text-sm font-medium mb-2">App Type</label>
                  <select
                    value={formData.appType}
                    onChange={(e) => setFormData(prev => ({ ...prev, appType: e.target.value }))}
                    className={`w-full px-4 py-2 bg-background-dark border rounded-lg focus:outline-none focus:border-primary ${
                      errors.appType ? 'border-red-500' : 'border-border-dark'
                    }`}
                  >
                    <option value="">Select app type</option>
                    <option value="web">Web Application</option>
                    <option value="mobile">Mobile Application</option>
                    <option value="desktop">Desktop Application</option>
                    <option value="api">API/Backend</option>
                    <option value="other">Other</option>
                  </select>
                  {errors.appType && (
                    <p className="mt-1 text-sm text-red-500">{errors.appType}</p>
                  )}
                </div>

                <div>
                  <label className="block text-sm font-medium mb-2">Business Model</label>
                  <select
                    value={formData.businessModel}
                    onChange={(e) => setFormData(prev => ({ ...prev, businessModel: e.target.value }))}
                    className={`w-full px-4 py-2 bg-background-dark border rounded-lg focus:outline-none focus:border-primary ${
                      errors.businessModel ? 'border-red-500' : 'border-border-dark'
                    }`}
                  >
                    <option value="">Select business model</option>
                    <option value="b2b">B2B</option>
                    <option value="b2c">B2C</option>
                    <option value="b2g">B2G</option>
                    <option value="marketplace">Marketplace</option>
                    <option value="saas">SaaS</option>
                    <option value="freemium">Freemium</option>
                    <option value="other">Other</option>
                  </select>
                  {errors.businessModel && (
                    <p className="mt-1 text-sm text-red-500">{errors.businessModel}</p>
                  )}
                </div>

                <div>
                  <label className="block text-sm font-medium mb-2">Technology Stack</label>
                  <div className="grid grid-cols-3 gap-2">
                    {['React', 'Vue', 'Angular', 'Node.js', 'Python', 'Java', 'TypeScript', 'Go', 'Rust', 'PostgreSQL', 'MongoDB', 'Redis'].map((tech) => (
                      <button
                        key={tech}
                        type="button"
                        onClick={() => handleTechStackToggle(tech)}
                        className={`px-3 py-2 rounded-lg border transition-colors ${
                          formData.techStack.includes(tech)
                            ? 'bg-primary/10 border-primary text-primary'
                            : 'bg-background-dark border-border-dark hover:border-primary/50'
                        }`}
                      >
                        {tech}
                      </button>
                    ))}
                  </div>
                  {errors.techStack && (
                    <p className="mt-1 text-sm text-red-500">{errors.techStack}</p>
                  )}
                </div>

                <div>
                  <label className="block text-sm font-medium mb-2">Prioritization Model</label>
                  <select
                    value={formData.prioritizationModel}
                    onChange={(e) => setFormData(prev => ({ ...prev, prioritizationModel: e.target.value }))}
                    className={`w-full px-4 py-2 bg-background-dark border rounded-lg focus:outline-none focus:border-primary ${
                      errors.prioritizationModel ? 'border-red-500' : 'border-border-dark'
                    }`}
                  >
                    <option value="">Select prioritization model</option>
                    <option value="rice">RICE (Reach, Impact, Confidence, Effort)</option>
                    <option value="moscow">MoSCoW (Must, Should, Could, Won't)</option>
                    <option value="ice">ICE (Impact, Confidence, Ease)</option>
                  </select>
                  {errors.prioritizationModel && (
                    <p className="mt-1 text-sm text-red-500">{errors.prioritizationModel}</p>
                  )}
                </div>

                <div className="flex gap-4 pt-4">
                  <button
                    type="button"
                    onClick={() => setShowCreateProject(false)}
                    className="flex-1 px-4 py-2 bg-card-dark border border-border-dark hover:bg-card-dark/50 text-white rounded-lg font-medium transition-colors"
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
    </div>
  );
};
