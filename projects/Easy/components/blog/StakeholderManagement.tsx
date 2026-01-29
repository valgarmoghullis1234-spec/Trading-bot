import React from 'react';
import { Link } from 'react-router-dom';
import { Logo } from '../../constants';

export const StakeholderManagement: React.FC = () => {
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
              Team Management
            </span>
            <span className="text-slate-500">Nov 30, 2025</span>
            <span className="text-slate-500">•</span>
            <span className="text-slate-500">7 min read</span>
          </div>
          <h1 className="text-5xl font-bold mb-6 leading-tight">
            Stakeholder Management for Product Managers
          </h1>
          <p className="text-xl text-slate-400 leading-relaxed">
            Navigate complex stakeholder relationships and build consensus for your product decisions.
          </p>
        </div>

        <div className="prose prose-invert max-w-none">
          <h2 className="text-3xl font-bold mb-6 mt-12">Understanding Your Stakeholders</h2>
          <p className="text-lg text-slate-300 mb-6 leading-relaxed">
            Stakeholders are anyone who can impact or be impacted by your product decisions. 
            This includes executives, engineering teams, sales, marketing, customers, and more.
          </p>

          <h2 className="text-3xl font-bold mb-6 mt-12">Stakeholder Mapping</h2>
          <p className="text-lg text-slate-300 mb-6 leading-relaxed">
            Map your stakeholders based on their influence and interest in your product. 
            This helps you prioritize your engagement efforts and tailor your communication approach.
          </p>

          <h2 className="text-3xl font-bold mb-6 mt-12">Key Stakeholder Groups</h2>
          
          <h3 className="text-2xl font-bold mb-4 mt-8">Executive Stakeholders</h3>
          <p className="text-lg text-slate-300 mb-6 leading-relaxed">
            Focus on business impact, ROI, and strategic alignment. 
            Keep them informed with regular updates and highlight how your decisions support company goals.
          </p>

          <h3 className="text-2xl font-bold mb-4 mt-8">Engineering Teams</h3>
          <p className="text-lg text-slate-300 mb-6 leading-relaxed">
            Involve them early in technical discussions and feasibility assessments. 
            Respect their expertise and provide clear requirements and timelines.
          </p>

          <h3 className="text-2xl font-bold mb-4 mt-8">Sales and Marketing</h3>
          <p className="text-lg text-slate-300 mb-6 leading-relaxed">
            They need to understand your product roadmap to plan their activities. 
            Provide them with the right messaging and competitive insights.
          </p>

          <h3 className="text-2xl font-bold mb-4 mt-8">Customers</h3>
          <p className="text-lg text-slate-300 mb-6 leading-relaxed">
            Your most important stakeholders. Listen to their feedback and involve them in beta testing. 
            Communicate changes and new features clearly.
          </p>

          <h2 className="text-3xl font-bold mb-6 mt-12">Communication Strategies</h2>
          <ul className="list-disc list-inside text-lg text-slate-300 mb-6 space-y-2">
            <li>Tailor your message to each stakeholder group</li>
            <li>Be transparent about challenges and trade-offs</li>
            <li>Provide regular updates on progress</li>
            <li>Create multiple channels for feedback</li>
            <li>Document decisions and share rationale</li>
          </ul>

          <h2 className="text-3xl font-bold mb-6 mt-12">Managing Conflicting Priorities</h2>
          <p className="text-lg text-slate-300 mb-6 leading-relaxed">
            When stakeholders have conflicting priorities, focus on finding common ground. 
            Use data and customer impact to mediate discussions and find win-win solutions.
          </p>

          <h2 className="text-3xl font-bold mb-6 mt-12">Building Trust and Credibility</h2>
          <p className="text-lg text-slate-300 mb-6 leading-relaxed">
            Consistency, transparency, and delivering on your promises are key to building trust. 
            Admit mistakes quickly and show how you're learning from them.
          </p>

          <h2 className="text-3xl font-bold mb-6 mt-12">Conclusion</h2>
          <p className="text-lg text-slate-300 mb-6 leading-relaxed">
            Effective stakeholder management is not about pleasing everyone - it's about aligning everyone around a shared vision 
            and making decisions that create the most value for your customers and business.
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
