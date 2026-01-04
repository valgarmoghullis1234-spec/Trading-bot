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
  <div className="bg-gradient-to-br from-[#1e293b] to-[#0f172a] border border-[#334155] rounded-2xl p-6 animate-pulse">
    <div className="flex justify-between items-start mb-6">
      <div className="w-14 h-14 bg-[#334155] rounded-xl"></div>
      <div className="w-20 h-6 bg-[#334155] rounded-full"></div>
    </div>
    <div className="h-6 bg-[#334155] rounded-lg mb-3 w-3/4"></div>
    <div className="h-4 bg-[#334155] rounded-lg mb-6 w-full"></div>
    <div className="h-4 bg-[#334155] rounded-lg mb-4 w-1/2"></div>
    <div className="flex justify-between pt-4 border-t border-[#334155]">
      <div className="h-3 bg-[#334155] rounded w-20"></div>
      <div className="h-3 bg-[#334155] rounded w-16"></div>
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
            <a href="#" className="flex items-center gap-3 px-3 py-2 rounded-lg hover:bg-card-dark/50 text-gray-400 hover:text-white transition-colors">
              <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24">
                <path d="M3 13h2v-2H3v2zm0 4h2v-2H3v2zm0-8h2V7H3v2zm4 4h14v-2H7v2zm0 4h14v-2H7v2zM7 7v2h14V7H7z"/>
              </svg>
              <span>Backlog</span>
            </a>
            <a href="#" className="flex items-center gap-3 px-3 py-2 rounded-lg hover:bg-card-dark/50 text-gray-400 hover:text-white transition-colors">
              <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24">
                <path d="M19.14 12.94c.04-.3.06-.61.06-.94 0-.32-.02-.64-.07-.94l2.03-1.58c.18-.14.23-.41.12-.61l-1.92-3.32c-.12-.22-.37-.29-.59-.22l-2.39.96c-.5-.38-1.03-.7-1.62-.94l-.36-2.54c-.04-.24-.24-.41-.48-.41h-3.84c-.24 0-.43.17-.47.41l-.36 2.54c-.59.24-1.13.57-1.62.94l-2.39-.96c-.22-.08-.47 0-.59.22L2.74 8.87c-.12.21-.08.47.12.61l2.03 1.58c-.05.3-.09.63-.09.94s.02.64.07.94l-2.03 1.58c-.18.14-.23.41-.12.61l1.92 3.32c.12.22.37.29.59.22l2.39-.96c.5.38 1.03.7 1.62.94l.36 2.54c.05.24.24.41.48.41h3.84c.24 0 .44-.17.47-.41l.36-2.54c.59-.24 1.13-.56 1.62-.94l2.39.96c.22.08.47 0 .59-.22l1.92-3.32c.12-.22.07-.47-.12-.61l-2.01-1.58zM12 15.6c-1.98 0-3.6-1.62-3.6-3.6s1.62-3.6 3.6-3.6 3.6 1.62 3.6 3.6-1.62 3.6-3.6 3.6z"/>
              </svg>
              <span>Settings</span>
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
                <div className="p-6">
                  <div className="mb-6">
                    <div className="h-8 bg-[#334155] rounded-lg w-48 mb-2 animate-pulse"></div>
                    <div className="h-4 bg-[#334155] rounded-lg w-32 animate-pulse"></div>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {[1, 2, 3, 4, 5, 6].map((i) => (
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
                <div className="p-6">
                  <div className="mb-6">
                    <h1 className="text-3xl font-bold mb-2">All Projects</h1>
                    <p className="text-gray-400">
                      {filteredProjects.length} {filteredProjects.length === 1 ? 'project' : 'projects'} found
                    </p>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {filteredProjects.map((project) => (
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
                            <span className="text-gray-400">
                              {project.items_count || 0} items
                            </span>
                            <span className="text-gray-400">
                              {project.prioritization_model}
                            </span>
                          </div>
                        </div>

                        <div className="mt-4 pt-4 border-t border-[#2d3748]">
                          <div className="flex items-center gap-2 text-xs text-gray-400">
                            <span>Updated {new Date(project.updated_at).toLocaleDateString()}</span>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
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
                    <option value="wsjf">WSJF (Weighted Shortest Job First)</option>
                    <option value="moscow">MoSCoW (Must, Should, Could, Won't)</option>
                    <option value="kano">Kano Model</option>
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
