import React from 'react';
import { Link } from 'react-router-dom';
import { Logo } from '../../constants';

export const CommonMistakes: React.FC = () => {
  return (
    <div className="min-h-screen bg-background-dark text-white">
      <header className="border-b border-border-dark bg-card-dark/50 backdrop-blur-sm sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-6 py-4">
          <div className="flex items-center justify-between">
            <Link to="/blog" className="flex items-center gap-2">
              <Logo />
              <span className="text-2xl font-bold tracking-tight">Prioritize</span>
            </Link>
            <Link to="/blog" className="text-slate-400 hover:text-primary transition-colors">
              ← Back to Blog
            </Link>
          </div>
        </div>
      </header>

      <article className="max-w-4xl mx-auto px-6 py-20">
        <div className="mb-12">
          <div className="flex items-center gap-4 mb-6">
            <span className="px-3 py-1 bg-primary/10 text-primary rounded-full text-sm font-medium">
              Best Practices
            </span>
            <span className="text-slate-500">Jan 5, 2026</span>
            <span className="text-slate-500">•</span>
            <span className="text-slate-500">7 min read</span>
          </div>
          <h1 className="text-5xl font-bold mb-6 leading-tight">
            Common Prioritization Mistakes to Avoid
          </h1>
          <p className="text-xl text-slate-400 leading-relaxed">
            Learn from these common prioritization pitfalls and how to avoid them in your product development process.
          </p>
        </div>

        <div className="prose prose-invert max-w-none">
          <h2 className="text-3xl font-bold mb-6 mt-12">1. The Loudest Voice Wins</h2>
          <p className="text-lg text-slate-300 mb-6 leading-relaxed">
            Letting the most senior or vocal person dictate priorities without data or framework leads to biased decisions. 
            Always use objective criteria and involve diverse perspectives.
          </p>

          <h2 className="text-3xl font-bold mb-6 mt-12">2. Ignoring Customer Feedback</h2>
          <p className="text-lg text-slate-300 mb-6 leading-relaxed">
            Building features based on assumptions rather than actual user needs is a recipe for failure. 
            Regularly collect and analyze customer feedback to inform your priorities.
          </p>

          <h2 className="text-3xl font-bold mb-6 mt-12">3. Analysis Paralysis</h2>
          <p className="text-lg text-slate-300 mb-6 leading-relaxed">
            Spending too much time perfecting your prioritization model can delay important decisions. 
            Use good enough data and iterate as you learn more.
          </p>

          <h2 className="text-3xl font-bold mb-6 mt-12">4. One-Size-Fits-All Approach</h2>
          <p className="text-lg text-slate-300 mb-6 leading-relaxed">
            Different types of decisions require different prioritization methods. 
            Don't apply the same framework to strategic initiatives and bug fixes.
          </p>

          <h2 className="text-3xl font-bold mb-6 mt-12">5. Forgetting Dependencies</h2>
          <p className="text-lg text-slate-300 mb-6 leading-relaxed">
            Prioritizing features without considering technical dependencies can create bottlenecks and delays. 
            Always map out dependencies before finalizing priorities.
          </p>

          <h2 className="text-3xl font-bold mb-6 mt-12">Conclusion</h2>
          <p className="text-lg text-slate-300 mb-6 leading-relaxed">
            Being aware of these common mistakes can help you build a more effective prioritization process. 
            Remember that good prioritization is about making the best possible decisions with the information you have.
          </p>
        </div>

        <div className="mt-16 pt-8 border-t border-border-dark">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 bg-slate-700 rounded-full"></div>
              <div>
                <p className="font-bold">Atul Jain</p>
                <p className="text-slate-500 text-sm">CEO & Co-Founder at Prioritize</p>
              </div>
            </div>
            <div className="flex gap-4">
              <button className="px-4 py-2 bg-primary/10 text-primary rounded-lg hover:bg-primary/20 transition-colors">
                Share
              </button>
            </div>
          </div>
        </div>
      </article>
    </div>
  );
};
