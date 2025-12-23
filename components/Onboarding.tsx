
import React, { useState } from 'react';
import { Logo } from '../constants';

interface OnboardingProps {
  onComplete: () => void;
}

type Role = 'Founder' | 'Product Manager' | 'Tech Lead' | 'Engineering Manager' | 'Designer' | 'Other';
type Stage = 'MVP / Pre-seed' | 'Growth' | 'Enterprise';
type UseCase = 'Roadmap Planning' | 'Bug Tracking' | 'Backlog Grooming' | 'Feature Voting' | 'Other';

export const Onboarding: React.FC<OnboardingProps> = ({ onComplete }) => {
  const [role, setRole] = useState<Role | null>(null);
  const [otherRoleText, setOtherRoleText] = useState('');
  
  const [stage, setStage] = useState<Stage | null>(null);
  
  const [selectedUseCases, setSelectedUseCases] = useState<UseCase[]>([]);
  const [otherUseCaseText, setOtherUseCaseText] = useState('');

  const toggleUseCase = (useCase: UseCase) => {
    if (selectedUseCases.includes(useCase)) {
      setSelectedUseCases(selectedUseCases.filter(u => u !== useCase));
    } else {
      setSelectedUseCases([...selectedUseCases, useCase]);
    }
  };

  return (
    <div className="min-h-screen bg-background-dark text-white font-sans flex flex-col">
      {/* Header */}
      <header className="flex items-center justify-between border-b border-border-dark px-6 py-4 lg:px-10 bg-background-dark/50 glass-effect">
        <div className="flex items-center gap-3">
          <Logo />
          <h2 className="text-xl font-bold tracking-tight">Prioritize</h2>
        </div>
        <div className="hidden sm:flex items-center gap-4">
          <span className="text-sm font-medium text-slate-400">Already have an account?</span>
          <a className="text-sm font-bold text-primary hover:text-blue-400 transition-colors" href="#">Sign In</a>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 flex justify-center py-12 px-6">
        <div className="w-full max-w-3xl flex flex-col gap-12 animate-in fade-in duration-700">
          {/* Welcome Text */}
          <div className="flex flex-col gap-2">
            <h1 className="text-white text-3xl sm:text-5xl font-black leading-tight tracking-tight">
              Tell us a bit about yourself
            </h1>
            <p className="text-slate-400 text-base sm:text-lg font-normal">
              We'll customize your prioritization templates based on your answers.
            </p>
          </div>

          <form className="flex flex-col gap-12" onSubmit={(e) => e.preventDefault()}>
            {/* Question 1: Role */}
            <div className="flex flex-col gap-5">
              <h2 className="text-white text-lg font-bold tracking-tight">
                What is your primary role?
              </h2>
              <div className="flex flex-wrap gap-3">
                {['Founder', 'Product Manager', 'Tech Lead', 'Engineering Manager', 'Designer', 'Other'].map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setRole(r as Role)}
                    className={`px-5 py-2.5 rounded-lg border text-sm font-semibold transition-all ${
                      role === r 
                      ? 'bg-primary border-primary text-white shadow-lg shadow-primary/20' 
                      : 'bg-[#232f48] border-[#232f48] text-slate-300 hover:border-slate-500'
                    }`}
                  >
                    {r}
                  </button>
                ))}
              </div>
              {role === 'Other' && (
                <div className="animate-in slide-in-from-top-2 duration-300">
                  <input
                    type="text"
                    placeholder="Specify your role..."
                    className="w-full sm:w-80 bg-background-dark border border-border-dark rounded-lg px-4 py-3 text-white focus:outline-none focus:border-primary transition-colors"
                    value={otherRoleText}
                    onChange={(e) => setOtherRoleText(e.target.value)}
                  />
                </div>
              )}
            </div>

            {/* Question 2: Company Stage */}
            <div className="flex flex-col gap-5">
              <h2 className="text-white text-lg font-bold tracking-tight">
                What is your company stage?
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                {[
                  { id: 'MVP / Pre-seed', icon: 'rocket_launch', desc: 'Idea phase or early prototyping.', color: 'text-primary bg-primary/10' },
                  { id: 'Growth', icon: 'trending_up', desc: 'Scaling user base and features.', color: 'text-purple-400 bg-purple-400/10' },
                  { id: 'Enterprise', icon: 'domain', desc: 'Large teams and complex workflows.', color: 'text-emerald-400 bg-emerald-400/10' }
                ].map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setStage(s.id as Stage)}
                    className={`text-left p-5 rounded-xl border transition-all flex flex-col gap-4 h-full ${
                      stage === s.id 
                      ? 'bg-[#135bec]/10 border-primary ring-1 ring-primary' 
                      : 'bg-[#1C2333] border-border-dark hover:border-slate-500'
                    }`}
                  >
                    <div className="flex justify-between items-start w-full">
                      <div className={`size-10 rounded-lg flex items-center justify-center ${s.color}`}>
                        <span className="material-symbols-outlined">{s.icon}</span>
                      </div>
                      {stage === s.id && (
                        <span className="material-symbols-outlined text-primary">check_circle</span>
                      )}
                    </div>
                    <div>
                      <p className="text-white font-bold text-base">{s.id}</p>
                      <p className="text-slate-500 text-sm mt-1 leading-snug">{s.desc}</p>
                    </div>
                  </button>
                ))}
              </div>
            </div>

            {/* Question 3: Why? */}
            <div className="flex flex-col gap-5">
              <h2 className="text-white text-lg font-bold tracking-tight">
                Why do you want to use it?
              </h2>
              <div className="flex flex-wrap gap-2">
                {['Roadmap Planning', 'Bug Tracking', 'Backlog Grooming', 'Feature Voting', 'Other'].map((u) => (
                  <button
                    key={u}
                    type="button"
                    onClick={() => toggleUseCase(u as UseCase)}
                    className={`px-4 py-2 rounded-full text-xs font-bold border transition-all ${
                      selectedUseCases.includes(u as UseCase)
                      ? 'bg-primary/20 border-primary text-primary'
                      : 'bg-[#232f48] border-transparent text-slate-400 hover:bg-[#324467]'
                    }`}
                  >
                    {u}
                  </button>
                ))}
              </div>
              {selectedUseCases.includes('Other') && (
                <div className="animate-in slide-in-from-top-2 duration-300">
                  <textarea
                    placeholder="Tell us more about your needs..."
                    className="w-full bg-background-dark border border-border-dark rounded-lg px-4 py-3 text-white focus:outline-none focus:border-primary transition-colors h-24 resize-none"
                    value={otherUseCaseText}
                    onChange={(e) => setOtherUseCaseText(e.target.value)}
                  />
                </div>
              )}
            </div>

            {/* Actions */}
            <div className="flex flex-col sm:flex-row gap-6 pt-6 items-center">
              <button 
                onClick={onComplete}
                disabled={!role || !stage || selectedUseCases.length === 0}
                className="w-full sm:w-auto px-10 py-4 bg-primary hover:bg-primary/90 disabled:opacity-50 disabled:hover:bg-primary text-white font-bold rounded-xl shadow-xl shadow-primary/20 transition-all transform active:scale-95 flex items-center justify-center gap-2"
              >
                Continue
                <span className="material-symbols-outlined text-sm">arrow_forward</span>
              </button>
              <button 
                type="button"
                onClick={onComplete}
                className="text-sm font-bold text-slate-500 hover:text-white transition-colors"
              >
                Skip for now
              </button>
            </div>
          </form>
        </div>
      </main>

      {/* Decorative gradient at bottom */}
      <div className="fixed bottom-0 left-0 w-full h-32 bg-gradient-to-t from-background-dark to-transparent pointer-events-none z-10 opacity-50"></div>
    </div>
  );
};
