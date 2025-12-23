
import React from 'react';

const FEATURE_DATA = [
  {
    icon: 'calculate',
    title: 'Smart Scoring',
    description: 'Assign customized scores to features based on impact, effort, and confidence metrics automatically.'
  },
  {
    icon: 'how_to_vote',
    title: 'Team Voting',
    description: 'Democratize prioritization. Get your whole team involved to surface the best ideas from every department.'
  },
  {
    icon: 'view_timeline',
    title: 'Roadmap View',
    description: 'Visualize your product strategy on a clear timeline. Drag and drop to adjust plans in real-time.'
  }
];

export const Features: React.FC = () => {
  return (
    <section id="features" className="py-24 bg-background-dark">
      <div className="max-w-7xl mx-auto px-6">
        <div className="text-center max-w-3xl mx-auto mb-16 flex flex-col gap-4">
          <h2 className="text-4xl md:text-5xl font-black tracking-tight">Streamline Your Workflow</h2>
          <p className="text-lg text-slate-400">
            Everything you need to build the right product at the right time. Simplify decision making with data.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          {FEATURE_DATA.map((feature, idx) => (
            <div 
              key={idx} 
              className="group p-8 rounded-2xl bg-card-dark border border-border-dark hover:border-primary/50 transition-all duration-300 hover:shadow-[0_0_40px_rgba(19,91,236,0.1)]"
            >
              <div className="size-14 rounded-xl bg-primary/10 flex items-center justify-center text-primary mb-6 group-hover:bg-primary group-hover:text-white transition-colors duration-300">
                <span className="material-symbols-outlined text-3xl font-light">{feature.icon}</span>
              </div>
              <h3 className="text-2xl font-bold mb-3">{feature.title}</h3>
              <p className="text-slate-400 leading-relaxed text-sm lg:text-base">
                {feature.description}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};
