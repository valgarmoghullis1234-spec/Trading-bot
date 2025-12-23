
import React from 'react';
import { IMAGES } from '../constants';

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
          <div className="md:col-span-6 md:row-span-2 group relative rounded-xl border border-border-dark overflow-hidden">
            <div 
              className="absolute inset-0 bg-cover bg-center transition-transform duration-700 group-hover:scale-105"
              style={{ backgroundImage: `url(${IMAGES.action_1})` }}
            />
            <div className="absolute inset-0 bg-slate-900/20 group-hover:bg-transparent transition-colors duration-300" />
          </div>

          {/* Feature Detail */}
          <div className="md:col-span-3 group relative rounded-xl border border-border-dark overflow-hidden">
             <div 
              className="absolute inset-0 bg-cover bg-center transition-transform duration-700 group-hover:scale-105"
              style={{ backgroundImage: `url(${IMAGES.action_2})` }}
            />
          </div>

          {/* Analytics */}
          <div className="md:col-span-3 group relative rounded-xl border border-border-dark overflow-hidden">
             <div 
              className="absolute inset-0 bg-cover bg-center transition-transform duration-700 group-hover:scale-105"
              style={{ backgroundImage: `url(${IMAGES.action_3})` }}
            />
          </div>

          {/* Team Members */}
          <div className="md:col-span-3 group relative rounded-xl border border-border-dark overflow-hidden">
             <div 
              className="absolute inset-0 bg-cover bg-center transition-transform duration-700 group-hover:scale-105"
              style={{ backgroundImage: `url(${IMAGES.action_4})` }}
            />
          </div>

          {/* Settings */}
          <div className="md:col-span-3 group relative rounded-xl border border-border-dark overflow-hidden">
             <div 
              className="absolute inset-0 bg-cover bg-center transition-transform duration-700 group-hover:scale-105"
              style={{ backgroundImage: `url(${IMAGES.action_5})` }}
            />
          </div>
        </div>
      </div>
    </section>
  );
};
