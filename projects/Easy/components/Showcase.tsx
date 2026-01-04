
import React from 'react';

export const Showcase: React.FC = () => {
  return (
    <section className="py-24">
      <div className="max-w-7xl mx-auto px-6">
        <div className="mb-12">
          <h2 className="text-3xl font-bold">See Prioritize in Action</h2>
          <div className="h-1 w-20 bg-primary mt-2 rounded-full" />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-4 h-[800px] md:h-[600px]">
          {/* Main Dashboard Large */}
          <div className="md:col-span-6 md:row-span-2 group relative rounded-xl border border-border-dark overflow-hidden bg-gradient-to-br from-slate-800 to-slate-900">
            <div className="absolute inset-0 bg-gradient-to-br from-primary/20 to-purple-600/20" />
            <div className="relative p-8 h-full flex flex-col justify-between">
              <div>
                <h3 className="text-2xl font-bold text-white mb-2">Main Dashboard</h3>
                <p className="text-slate-400">Complete overview of your product backlog and priorities</p>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="bg-slate-800/50 p-4 rounded-lg border border-slate-700">
                  <div className="text-primary text-lg font-bold">24</div>
                  <div className="text-slate-400 text-sm">Active Stories</div>
                </div>
                <div className="bg-slate-800/50 p-4 rounded-lg border border-slate-700">
                  <div className="text-green-400 text-lg font-bold">8.5</div>
                  <div className="text-slate-400 text-sm">Avg Score</div>
                </div>
              </div>
            </div>
            <div className="absolute inset-0 bg-slate-900/20 group-hover:bg-transparent transition-colors duration-300" />
          </div>

          {/* Feature Detail */}
          <div className="md:col-span-3 group relative rounded-xl border border-border-dark overflow-hidden bg-gradient-to-br from-slate-800 to-slate-900">
            <div className="absolute inset-0 bg-gradient-to-br from-blue-600/20 to-cyan-600/20" />
            <div className="relative p-6 h-full flex flex-col justify-between">
              <div>
                <h4 className="text-lg font-bold text-white mb-2">Feature Details</h4>
                <p className="text-slate-400 text-sm">Deep dive into user stories</p>
              </div>
              <div className="space-y-2">
                <div className="h-2 bg-slate-700 rounded-full w-3/4" />
                <div className="h-2 bg-slate-700 rounded-full w-1/2" />
                <div className="h-2 bg-slate-700 rounded-full w-2/3" />
              </div>
            </div>
          </div>

          {/* Analytics */}
          <div className="md:col-span-3 group relative rounded-xl border border-border-dark overflow-hidden bg-gradient-to-br from-slate-800 to-slate-900">
            <div className="absolute inset-0 bg-gradient-to-br from-green-600/20 to-emerald-600/20" />
            <div className="relative p-6 h-full flex flex-col justify-between">
              <div>
                <h4 className="text-lg font-bold text-white mb-2">Analytics</h4>
                <p className="text-slate-400 text-sm">Track your progress</p>
              </div>
              <div className="flex items-end space-x-1">
                <div className="w-4 h-8 bg-primary/60 rounded-t" />
                <div className="w-4 h-12 bg-primary/80 rounded-t" />
                <div className="w-4 h-6 bg-primary/60 rounded-t" />
                <div className="w-4 h-16 bg-primary rounded-t" />
                <div className="w-4 h-10 bg-primary/70 rounded-t" />
              </div>
            </div>
          </div>

          {/* Team Members */}
          <div className="md:col-span-3 group relative rounded-xl border border-border-dark overflow-hidden bg-gradient-to-br from-slate-800 to-slate-900">
            <div className="absolute inset-0 bg-gradient-to-br from-purple-600/20 to-pink-600/20" />
            <div className="relative p-6 h-full flex flex-col justify-between">
              <div>
                <h4 className="text-lg font-bold text-white mb-2">Team Collaboration</h4>
                <p className="text-slate-400 text-sm">Work together seamlessly</p>
              </div>
              <div className="flex -space-x-2">
                <div className="w-8 h-8 bg-primary rounded-full border-2 border-slate-800" />
                <div className="w-8 h-8 bg-green-500 rounded-full border-2 border-slate-800" />
                <div className="w-8 h-8 bg-purple-500 rounded-full border-2 border-slate-800" />
                <div className="w-8 h-8 bg-slate-600 rounded-full border-2 border-slate-800 flex items-center justify-center text-xs">+3</div>
              </div>
            </div>
          </div>

          {/* Settings */}
          <div className="md:col-span-3 group relative rounded-xl border border-border-dark overflow-hidden bg-gradient-to-br from-slate-800 to-slate-900">
            <div className="absolute inset-0 bg-gradient-to-br from-orange-600/20 to-red-600/20" />
            <div className="relative p-6 h-full flex flex-col justify-between">
              <div>
                <h4 className="text-lg font-bold text-white mb-2">Settings</h4>
                <p className="text-slate-400 text-sm">Customize your workflow</p>
              </div>
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-sm text-slate-400">Notifications</span>
                  <div className="w-10 h-6 bg-primary rounded-full relative">
                    <div className="absolute right-1 top-1 w-4 h-4 bg-white rounded-full" />
                  </div>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-sm text-slate-400">Auto-save</span>
                  <div className="w-10 h-6 bg-slate-600 rounded-full relative">
                    <div className="absolute left-1 top-1 w-4 h-4 bg-white rounded-full" />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
