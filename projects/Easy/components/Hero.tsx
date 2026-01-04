
import React from 'react';
import { IMAGES } from '../constants';

interface HeroProps {
  onGetStarted: () => void;
}

export const Hero: React.FC<HeroProps> = ({ onGetStarted }) => {
  return (
    <section className="relative pt-32 pb-20 overflow-hidden">
      {/* Background Orbs */}
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[1000px] h-[600px] bg-primary/20 blur-[120px] rounded-full pointer-events-none -z-10" />
      
      <div className="max-w-7xl mx-auto px-6 grid grid-cols-1 lg:grid-cols-2 gap-16 items-center">
        <div className="flex flex-col gap-8 max-w-xl">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-primary/10 border border-primary/20 w-fit">
            <span className="size-2 rounded-full bg-primary animate-pulse"></span>
            <span className="text-xs font-semibold text-primary uppercase tracking-wide">New: Roadmap View</span>
          </div>

          <h1 className="text-5xl md:text-6xl lg:text-7xl font-black leading-[1.1] tracking-tight">
            Stop Guessing. <br />
            <span className="text-primary drop-shadow-[0_0_15px_rgba(19,91,236,0.3)]">Start Prioritizing.</span>
          </h1>

          <p className="text-lg text-slate-400 leading-relaxed">
            The all-in-one workspace for Product Managers and Founders to rank user stories, squash bugs, and align teams on the roadmap.
          </p>

          <div className="flex flex-wrap gap-4 pt-4">
            <button 
              onClick={onGetStarted}
              className="h-14 px-8 bg-primary hover:bg-primary/90 text-white rounded-xl font-bold text-lg shadow-[0_0_30px_rgba(19,91,236,0.4)] transition-all hover:-translate-y-0.5 active:scale-95"
            >
              Start Prioritizing Free
            </button>
            <button className="h-14 px-8 bg-card-dark/50 border border-border-dark hover:bg-card-dark text-white rounded-xl font-semibold text-lg transition-all hover:border-slate-400">
              View Demo
            </button>
          </div>

          <div className="flex items-center gap-2 text-sm text-slate-500">
            <svg className="w-5 h-5 text-green-500" fill="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
              <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-2 15l-5-5 1.41-1.41L10 14.17l7.59-7.59L19 8l-9 9z"/>
            </svg>
            <span>No credit card required</span>
          </div>
        </div>

        <div className="relative group">
          <div className="absolute -inset-1 bg-gradient-to-r from-primary to-purple-600 rounded-2xl blur opacity-25 group-hover:opacity-40 transition duration-1000"></div>
          <div className="relative rounded-2xl border border-border-dark overflow-hidden aspect-[4/3] bg-gradient-to-br from-slate-800 to-slate-900 shadow-2xl">
            {/* Mock Dashboard Content */}
            <div className="absolute inset-0 p-6">
              {/* Header */}
              <div className="flex justify-between items-center mb-4">
                <div className="h-6 w-32 bg-slate-700 rounded-lg"></div>
                <div className="flex gap-2">
                  <div className="w-8 h-8 bg-slate-700 rounded-lg"></div>
                  <div className="w-8 h-8 bg-slate-700 rounded-lg"></div>
                </div>
              </div>
              
              {/* Main Content */}
              <div className="space-y-4">
                <div className="bg-slate-800/50 p-4 rounded-xl border border-slate-700">
                  <div className="flex items-center gap-3 mb-3">
                    <div className="w-10 h-10 bg-green-500/20 rounded-lg flex items-center justify-center">
                      <svg className="w-6 h-6 text-green-500" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M4.5 12.75l6 6 9-13.5" />
                      </svg>
                    </div>
                    <div className="flex-1">
                      <div className="h-3 w-3/4 bg-slate-600 rounded-full mb-2"></div>
                      <div className="h-2 w-1/2 bg-slate-700 rounded-full"></div>
                    </div>
                  </div>
                </div>
                
                <div className="grid grid-cols-2 gap-3">
                  <div className="bg-slate-800/50 p-3 rounded-lg border border-slate-700">
                    <div className="h-2 w-16 bg-slate-600 rounded-full mb-2"></div>
                    <div className="h-8 bg-slate-700 rounded"></div>
                  </div>
                  <div className="bg-slate-800/50 p-3 rounded-lg border border-slate-700">
                    <div className="h-2 w-16 bg-slate-600 rounded-full mb-2"></div>
                    <div className="h-8 bg-slate-700 rounded"></div>
                  </div>
                </div>
              </div>
            </div>
            
            {/* Priority Badge Overlay */}
            <div className="absolute bottom-6 left-6 right-6 bg-card-dark p-4 rounded-xl border border-border-dark shadow-2xl flex items-center gap-4 animate-in fade-in slide-in-from-bottom-4 duration-700">
              <div className="w-12 h-12 rounded-full bg-green-500/10 flex items-center justify-center text-green-500">
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M4.5 12.75l6 6 9-13.5" />
                </svg>
              </div>
              <div className="flex-1">
                <div className="h-2.5 w-3/4 bg-slate-700 rounded-full mb-2.5" />
                <div className="h-2 w-1/3 bg-slate-800 rounded-full" />
              </div>
              <span className="px-3 py-1 rounded-md text-xs font-bold bg-primary/20 text-primary border border-primary/30 uppercase tracking-widest">
                High Priority
              </span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
