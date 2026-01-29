import React from 'react';
import { Link } from 'react-router-dom';
import { Logo } from '../../constants';

export const RiceScoringGuide: React.FC = () => {
  return (
    <div className="min-h-screen bg-background-dark text-white">
      {/* Header */}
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

      {/* Article Content */}
      <article className="max-w-4xl mx-auto px-6 py-20">
        {/* Article Header */}
        <div className="mb-12">
          <div className="flex items-center gap-4 mb-6">
            <span className="px-3 py-1 bg-primary/10 text-primary rounded-full text-sm font-medium">
              Prioritization
            </span>
            <span className="text-slate-500">Jan 15, 2026</span>
            <span className="text-slate-500">•</span>
            <span className="text-slate-500">8 min read</span>
          </div>
          <h1 className="text-5xl font-bold mb-6 leading-tight">
            The Ultimate Guide to RICE Scoring
          </h1>
          <p className="text-xl text-slate-400 leading-relaxed">
            Learn how to implement RICE scoring framework to prioritize your product features effectively and make data-driven decisions.
          </p>
        </div>

        {/* Article Body */}
        <div className="prose prose-invert max-w-none">
          <h2 className="text-3xl font-bold mb-6 mt-12">What is RICE Scoring?</h2>
          <p className="text-lg text-slate-300 mb-6 leading-relaxed">
            RICE is a prioritization framework that helps product teams make objective decisions about what features to build next. 
            It stands for Reach, Impact, Confidence, and Effort - four key factors that help you score and rank your product ideas.
          </p>

          <h2 className="text-3xl font-bold mb-6 mt-12">Understanding the Components</h2>
          
          <h3 className="text-2xl font-bold mb-4 mt-8">Reach</h3>
          <p className="text-lg text-slate-300 mb-6 leading-relaxed">
            Reach measures how many users will be affected by this feature over a specific time period. 
            This could be measured in users per month, transactions per day, or any other relevant metric for your product.
          </p>

          <h3 className="text-2xl font-bold mb-4 mt-8">Impact</h3>
          <p className="text-lg text-slate-300 mb-6 leading-relaxed">
            Impact assesses how much this feature will affect individual users or your business metrics. 
            Typically scored on a scale (1-3 or 1-5), where higher numbers indicate greater impact.
          </p>

          <h3 className="text-2xl font-bold mb-4 mt-8">Confidence</h3>
          <p className="text-lg text-slate-300 mb-6 leading-relaxed">
            Confidence represents how confident you are in your estimates for reach, impact, and effort. 
            This helps account for uncertainty in your prioritization decisions.
          </p>

          <h3 className="text-2xl font-bold mb-4 mt-8">Effort</h3>
          <p className="text-lg text-slate-300 mb-6 leading-relaxed">
            Effort measures how much work this feature will require from your team. 
            This is typically measured in "person-months" or story points.
          </p>

          <h2 className="text-3xl font-bold mb-6 mt-12">The RICE Formula</h2>
          <div className="bg-card-dark border border-border-dark rounded-xl p-6 mb-6">
            <code className="text-xl text-primary">
              RICE Score = (Reach × Impact × Confidence) ÷ Effort
            </code>
          </div>

          <h2 className="text-3xl font-bold mb-6 mt-12">Practical Example</h2>
          <p className="text-lg text-slate-300 mb-6 leading-relaxed">
            Let's say you're evaluating a new user onboarding feature:
          </p>
          <ul className="list-disc list-inside text-lg text-slate-300 mb-6 space-y-2">
            <li><strong>Reach:</strong> 5,000 new users per month</li>
            <li><strong>Impact:</strong> 3 (high impact on user retention)</li>
            <li><strong>Confidence:</strong> 80% (0.8)</li>
            <li><strong>Effort:</strong> 2 person-months</li>
          </ul>
          <p className="text-lg text-slate-300 mb-6 leading-relaxed">
            RICE Score = (5,000 × 3 × 0.8) ÷ 2 = 6,000
          </p>

          <h2 className="text-3xl font-bold mb-6 mt-12">Best Practices</h2>
          <ul className="list-disc list-inside text-lg text-slate-300 mb-6 space-y-2">
            <li>Be consistent with your time periods when measuring reach</li>
            <li>Use the same impact scale across all features</li>
            <li>Involve your entire team in estimating confidence</li>
            <li>Review and adjust your scoring regularly</li>
            <li>Use RICE scores as a guide, not absolute rules</li>
          </ul>

          <h2 className="text-3xl font-bold mb-6 mt-12">Common Pitfalls to Avoid</h2>
          <ul className="list-disc list-inside text-lg text-slate-300 mb-6 space-y-2">
            <li>Don't game the system by inflating numbers</li>
            <li>Avoid analysis paralysis - use reasonable estimates</li>
            <li>Remember that RICE doesn't account for dependencies</li>
            <li>Don't ignore strategic initiatives that might have lower scores</li>
          </ul>

          <h2 className="text-3xl font-bold mb-6 mt-12">Conclusion</h2>
          <p className="text-lg text-slate-300 mb-6 leading-relaxed">
            RICE scoring is a powerful framework for making objective prioritization decisions. 
            By considering reach, impact, confidence, and effort, you can ensure that your team is working on features that deliver the most value to your users and business.
          </p>
        </div>

        {/* Article Footer */}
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
