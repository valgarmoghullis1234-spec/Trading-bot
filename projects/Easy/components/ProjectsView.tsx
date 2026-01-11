import React from 'react';
import { Project } from '../lib/projects';

interface ProjectsViewProps {
  projects: Project[];
  searchTerm: string;
  setSearchTerm: (term: string) => void;
  onProjectSelect: (project: Project) => void;
  onCreateProject: () => void;
  onToggleSidebar: () => void;
}

const FolderIcon = () => (
  <svg className="w-6 h-6" fill="currentColor" viewBox="0 0 24 24">
    <path d="M10 4H4c-1.11 0-2 .89-2 2v12c0 1.11.89 2 2 2h16c1.11 0 2-.89 2-2V8c0-1.11-.89-2-2-2h-8l-2-2z"/>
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

export const ProjectsView: React.FC<ProjectsViewProps> = ({
  projects,
  searchTerm,
  setSearchTerm,
  onProjectSelect,
  onCreateProject,
  onToggleSidebar
}) => {
  // Filter projects based on the global search term (same as dashboard)
  const filteredProjects = projects.filter(project => 
    project.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    project.description?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    project.app_type.toLowerCase().includes(searchTerm.toLowerCase()) ||
    project.business_model.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <header className="bg-card-dark border-b border-border-dark px-6 py-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <button
              onClick={onToggleSidebar}
              className="p-2 rounded-lg hover:bg-card-dark/50 transition-colors"
            >
              <svg className="w-6 h-6" fill="currentColor" viewBox="0 0 24 24">
                <path d="M3 18h18v-2H3v2zm0-5h18v-2H3v2zm0-7v2h18V6H3z"/>
              </svg>
            </button>
            
            <div>
              <h1 className="text-2xl font-bold text-white">Projects</h1>
              <p className="text-gray-400 text-sm">Manage all your projects</p>
            </div>
          </div>

          <div className="flex items-center gap-4">
            {/* Search Bar */}
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                <SearchIcon />
              </div>
              <input
                type="text"
                placeholder="Search projects..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-64 pl-10 pr-4 py-2 bg-background-dark border border-border-dark rounded-lg focus:outline-none focus:border-primary"
              />
              {searchTerm && (
                <button
                  onClick={() => setSearchTerm('')}
                  className="absolute inset-y-0 right-0 pr-3 flex items-center"
                >
                  <svg className="w-4 h-4 text-gray-400 hover:text-white transition-colors" fill="currentColor" viewBox="0 0 24 24">
                    <path d="M19 6.41L17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z"/>
                  </svg>
                </button>
              )}
            </div>

            <button 
              onClick={onCreateProject}
              className="flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-primary to-primary/80 hover:from-primary/90 hover:to-primary/70 text-white rounded-lg font-medium transition-all duration-300"
            >
              <AddIcon />
              New Project
            </button>
          </div>
        </div>
      </header>

      {/* Projects Grid */}
      <main className="flex-1 overflow-auto p-6 bg-gradient-to-br from-[#0a0e1a] via-[#101622] to-[#0a0e1a]">
        {filteredProjects.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full">
            <div className="text-center max-w-2xl">
              <div className="w-24 h-24 bg-gradient-to-br from-primary/20 to-primary/10 rounded-2xl flex items-center justify-center mx-auto mb-8 backdrop-blur-sm border border-primary/20">
                <FolderIcon />
              </div>
              <h2 className="text-3xl font-bold bg-gradient-to-r from-white to-gray-400 bg-clip-text text-transparent mb-6">
                {searchTerm ? 'No Projects Found' : 'No Projects Yet'}
              </h2>
              <p className="text-gray-400 mb-8 text-lg">
                {searchTerm 
                  ? `No projects match your search for "${searchTerm}"`
                  : 'Create your first project to start managing your product backlog'
                }
              </p>
              {!searchTerm && (
                <button 
                  onClick={onCreateProject}
                  className="flex items-center gap-3 px-8 py-4 bg-gradient-to-r from-primary via-primary/90 to-primary/80 hover:from-primary/100 hover:via-primary/95 hover:to-primary/90 text-white rounded-2xl font-semibold transition-all duration-300 hover:shadow-2xl hover:shadow-primary/30 hover:scale-105 backdrop-blur-sm border border-primary/50"
                >
                  <AddIcon />
                  Create Your First Project
                </button>
              )}
            </div>
          </div>
        ) : (
          <div className="max-w-7xl mx-auto">
            {/* Results Count */}
            {searchTerm && (
              <div className="mb-8">
                <p className="text-gray-400 text-sm font-medium">
                  Found {filteredProjects.length} {filteredProjects.length === 1 ? 'project' : 'projects'} matching "{searchTerm}"
                </p>
              </div>
            )}

            {/* Modern Projects Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
              {filteredProjects.map((project, index) => (
                <div
                  key={project.id}
                  onClick={() => onProjectSelect(project)}
                  className="group relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#1a1f2e]/80 to-[#0d1117]/80 backdrop-blur-sm border border-[#2d3748]/50 hover:border-primary/50 transition-all duration-500 hover:scale-105 hover:shadow-2xl hover:shadow-primary/20 cursor-pointer"
                  style={{
                    animationDelay: `${index * 100}ms`
                  }}
                >
                  {/* Glassmorphism Background Pattern */}
                  <div className="absolute inset-0 bg-gradient-to-br from-primary/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-500"></div>
                  <div className="absolute inset-0 bg-gradient-to-br from-white/5 via-transparent to-white/2 opacity-30"></div>
                  
                  {/* Content */}
                  <div className="relative p-6 h-full flex flex-col">
                    {/* Header */}
                    <div className="flex justify-between items-start mb-6">
                      <div className="w-14 h-14 bg-gradient-to-br from-primary/30 to-primary/10 rounded-2xl flex items-center justify-center group-hover:from-primary/40 group-hover:to-primary/20 transition-all duration-500 group-hover:scale-110 backdrop-blur-sm border border-primary/20">
                        <FolderIcon />
                      </div>
                      <div className="flex flex-col items-end gap-2">
                        <span className={`px-3 py-1.5 text-xs font-bold rounded-full border transition-all duration-500 backdrop-blur-sm ${
                          project.status === 'active' 
                            ? 'bg-gradient-to-r from-emerald-500/20 to-green-500/10 text-emerald-400 border-emerald-500/40 group-hover:border-emerald-500/60 group-hover:from-emerald-500/30 group-hover:to-green-500/20' 
                            : 'bg-gradient-to-r from-gray-500/20 to-gray-600/10 text-gray-400 border-gray-500/40 group-hover:border-gray-500/60'
                        }`}>
                          {project.status}
                        </span>
                        <div className="text-xs text-gray-500 font-medium">
                          {project.items_count || 0} items
                        </div>
                      </div>
                    </div>
                    
                    {/* Title */}
                    <h3 className="text-xl font-bold text-white mb-3 group-hover:text-primary transition-colors duration-500 line-clamp-2 leading-tight">
                      {project.name}
                    </h3>
                    
                    {/* Description */}
                    <p className="text-gray-400 text-sm mb-6 line-clamp-3 leading-relaxed">
                      {project.description}
                    </p>
                    
                    {/* Metadata Grid */}
                    <div className="grid grid-cols-2 gap-3 mb-6">
                      <div className="bg-gradient-to-br from-[#0d1117]/60 to-[#1a1f2e]/30 rounded-xl p-3 backdrop-blur-sm border border-[#2d3748]/30">
                        <div className="text-xs text-gray-500 font-medium mb-1">Type</div>
                        <div className="text-sm text-white font-semibold bg-[#0d1117]/50 px-2 py-1 rounded-lg text-center">
                          {project.app_type}
                        </div>
                      </div>
                      <div className="bg-gradient-to-br from-[#0d1117]/60 to-[#1a1f2e]/30 rounded-xl p-3 backdrop-blur-sm border border-[#2d3748]/30">
                        <div className="text-xs text-gray-500 font-medium mb-1">Model</div>
                        <div className="text-sm text-white font-semibold bg-[#0d1117]/50 px-2 py-1 rounded-lg text-center">
                          {project.prioritization_model}
                        </div>
                      </div>
                    </div>
                    
                    {/* Footer */}
                    <div className="mt-auto pt-4 border-t border-[#2d3748]/30">
                      <div className="flex items-center justify-between">
                        <p className="text-xs text-gray-500 font-medium">
                          Updated {new Date(project.updated_at).toLocaleDateString('en-US', { 
                            month: 'short', 
                            day: 'numeric',
                            year: 'numeric'
                          })}
                        </p>
                        <div className="flex items-center gap-2 text-primary opacity-0 group-hover:opacity-100 transition-opacity duration-500">
                          <span className="text-xs font-medium">View Details</span>
                          <svg className="w-4 h-4 group-hover:translate-x-1 transition-transform duration-300" fill="currentColor" viewBox="0 0 24 24">
                            <path d="M10 6L8.59 7.41 13.17 12l-4.58 4.59L10 18l6-6z"/>
                          </svg>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Hover Effect Overlay */}
                  <div className="absolute inset-0 bg-gradient-to-t from-primary/10 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-500 pointer-events-none"></div>
                </div>
              ))}
            </div>
          </div>
        )}
      </main>
    </div>
  );
};
