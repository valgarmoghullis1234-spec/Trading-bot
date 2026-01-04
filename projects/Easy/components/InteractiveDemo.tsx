
import React, { useState } from 'react';

interface Task {
  id: number;
  name: string;
  reach: number;
  impact: number;
  confidence: number;
  effort: number;
}

export const InteractiveDemo: React.FC = () => {
  const [tasks, setTasks] = useState<Task[]>([
    { id: 1, name: 'AI Search Integration', reach: 1000, impact: 3, confidence: 80, effort: 5 },
    { id: 2, name: 'Login Page Bug Fix', reach: 500, impact: 2, confidence: 100, effort: 1 },
  ]);

  const calculateScore = (t: Task) => {
    return ((t.reach * t.impact * (t.confidence / 100)) / t.effort).toFixed(1);
  };

  const updateTask = (id: number, field: keyof Task, value: number) => {
    setTasks(tasks.map(t => t.id === id ? { ...t, [field]: value } : t));
  };

  return (
    <section id="demo" className="py-24 bg-slate-900/50">
      <div className="max-w-7xl mx-auto px-6">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-16 items-center">
          <div>
            <h2 className="text-4xl font-black mb-6 tracking-tight">Try the RICE Framework</h2>
            <p className="text-slate-400 text-lg mb-8">
              Experience how Prioritize helps you make objective decisions. Use the RICE method (Reach, Impact, Confidence, Effort) to rank your backlog automatically.
            </p>
            
            <ul className="space-y-4">
              {[
                { label: 'Reach', desc: 'How many customers will this affect?', icon: 'users' },
                { label: 'Impact', desc: 'How much will this contribute to the goal?', icon: 'target' },
                { label: 'Confidence', desc: 'How sure are you about your estimates?', icon: 'check_circle' },
                { label: 'Effort', desc: 'Total time required from the team.', icon: 'schedule' }
              ].map((item, i) => (
                <li key={i} className="flex gap-4">
                  <div className="flex items-center justify-center w-6 h-6 text-primary">
                    {item.icon === 'users' && (
                      <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z"/>
                      </svg>
                    )}
                    {item.icon === 'target' && (
                      <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                        <circle cx="12" cy="12" r="3" strokeWidth="2"/>
                        <circle cx="12" cy="12" r="8" strokeWidth="2"/>
                        <circle cx="12" cy="12" r="11" strokeWidth="2"/>
                      </svg>
                    )}
                    {item.icon === 'check_circle' && (
                      <svg className="w-6 h-6" fill="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                        <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-2 15l-5-5 1.41-1.41L10 14.17l7.59-7.59L19 8l-9 9z"/>
                      </svg>
                    )}
                    {item.icon === 'schedule' && (
                      <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                        <circle cx="12" cy="12" r="10" strokeWidth="2"/>
                        <polyline points="12 6 12 12 16 14" strokeWidth="2"/>
                      </svg>
                    )}
                  </div>
                  <div>
                    <strong className="block text-white">{item.label}</strong>
                    <span className="text-sm text-slate-500">{item.desc}</span>
                  </div>
                </li>
              ))}
            </ul>
          </div>

          <div className="bg-card-dark border border-border-dark rounded-3xl p-8 shadow-2xl relative overflow-hidden">
             {/* Score Header */}
            <div className="flex justify-between items-center mb-8 pb-6 border-b border-border-dark">
              <h3 className="text-xl font-bold">Priority Calculator</h3>
              <span className="text-xs font-mono text-slate-500 uppercase tracking-widest">Interactive Demo</span>
            </div>

            <div className="space-y-10">
              {tasks.map(task => (
                <div key={task.id} className="p-6 rounded-2xl bg-background-dark/50 border border-border-dark/50">
                  <div className="flex justify-between items-center mb-6">
                    <input 
                      className="bg-transparent text-lg font-bold outline-none border-b border-transparent focus:border-primary w-2/3"
                      value={task.name}
                      onChange={(e) => updateTask(task.id, 'name' as any, e.target.value as any)}
                    />
                    <div className="text-right">
                      <div className="text-primary text-2xl font-black">{calculateScore(task)}</div>
                      <div className="text-[10px] text-slate-500 uppercase font-bold tracking-tighter">Score</div>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-x-8 gap-y-6">
                    <div className="space-y-2">
                      <div className="flex justify-between text-xs font-semibold text-slate-400">
                        <span>Reach</span>
                        <span className="text-white">{task.reach}</span>
                      </div>
                      <input 
                        type="range" min="100" max="5000" step="100"
                        className="w-full h-1.5 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-primary"
                        value={task.reach}
                        onChange={(e) => updateTask(task.id, 'reach', parseInt(e.target.value))}
                      />
                    </div>
                    <div className="space-y-2">
                      <div className="flex justify-between text-xs font-semibold text-slate-400">
                        <span>Impact</span>
                        <span className="text-white">{task.impact}x</span>
                      </div>
                      <input 
                        type="range" min="0.5" max="5" step="0.5"
                        className="w-full h-1.5 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-primary"
                        value={task.impact}
                        onChange={(e) => updateTask(task.id, 'impact', parseFloat(e.target.value))}
                      />
                    </div>
                    <div className="space-y-2">
                      <div className="flex justify-between text-xs font-semibold text-slate-400">
                        <span>Confidence</span>
                        <span className="text-white">{task.confidence}%</span>
                      </div>
                      <input 
                        type="range" min="10" max="100" step="10"
                        className="w-full h-1.5 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-primary"
                        value={task.confidence}
                        onChange={(e) => updateTask(task.id, 'confidence', parseInt(e.target.value))}
                      />
                    </div>
                    <div className="space-y-2">
                      <div className="flex justify-between text-xs font-semibold text-slate-400">
                        <span>Effort (wks)</span>
                        <span className="text-white">{task.effort}</span>
                      </div>
                      <input 
                        type="range" min="1" max="12" step="1"
                        className="w-full h-1.5 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-primary"
                        value={task.effort}
                        onChange={(e) => updateTask(task.id, 'effort', parseInt(e.target.value))}
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>

            <button className="w-full mt-8 py-4 rounded-xl border-2 border-dashed border-border-dark text-slate-500 font-bold hover:text-white hover:border-slate-500 transition-all">
              + Add New Story
            </button>
          </div>
        </div>
      </div>
    </section>
  );
};
