import React from 'react';
import { Link } from 'react-router-dom';
import { Logo } from '../../constants';

export const ProductMetrics: React.FC = () => {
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
              Analytics
            </span>
            <span className="text-slate-500">Dec 15, 2025</span>
            <span className="text-slate-500">•</span>
            <span className="text-slate-500">7 min read</span>
          </div>
          <h1 className="text-5xl font-bold mb-6 leading-tight">
            Product Metrics That Actually Matter
          </h1>
          <p className="text-xl text-slate-400 leading-relaxed">
            Discover the key performance indicators that drive product success and how to track them effectively.
          </p>
        </div>

        <div className="prose prose-invert max-w-none">
          <h2 className="text-3xl font-bold mb-6 mt-12">The Problem with Vanity Metrics</h2>
          <p className="text-lg text-slate-300 mb-6 leading-relaxed">
            Many product teams get caught up tracking vanity metrics that look good on reports but don't actually drive business value. 
            True product metrics should directly correlate with user value and business outcomes.
          </p>

          <h2 className="text-3xl font-bold mb-6 mt-12">North Star Metrics</h2>
          <p className="text-lg text-slate-300 mb-6 leading-relaxed">
            Every product should have a North Star Metric that represents the core value users get from your product. 
            This metric should be the single most important indicator of product success.
          </p>

          <h2 className="text-3xl font-bold mb-6 mt-12">Essential Product Metrics</h2>
          
          <h3 className="text-2xl font-bold mb-4 mt-8">1. User Engagement</h3>
          <ul className="list-disc list-inside text-lg text-slate-300 mb-6 space-y-2">
            <li>Daily Active Users (DAU) / Monthly Active Users (MAU)</li>
            <li>Session duration and frequency</li>
            <li>Feature adoption rates</li>
            <li>User retention curves</li>
          </ul>

          <h3 className="text-2xl font-bold mb-4 mt-8">2. User Satisfaction</h3>
          <ul className="list-disc list-inside text-lg text-slate-300 mb-6 space-y-2">
            <li>Net Promoter Score (NPS)</li>
            <li>Customer Satisfaction (CSAT)</li>
            <li>Customer Effort Score (CES)</li>
            <li>User feedback sentiment analysis</li>
          </ul>

          <h3 className="text-2xl font-bold mb-4 mt-8">3. Business Impact</h3>
          <ul className="list-disc list-inside text-lg text-slate-300 mb-6 space-y-2">
            <li>Customer Lifetime Value (CLV)</li>
            <li>Customer Acquisition Cost (CAC)</li>
            <li>Monthly Recurring Revenue (MRR)</li>
            <li>Conversion rates at key funnels</li>
          </ul>

          <h3 className="text-2xl font-bold mb-4 mt-8">4. Product Health</h3>
          <ul className="list-disc list-inside text-lg text-slate-300 mb-6 space-y-2">
            <li>Time to value (TTV)</li>
            <li>Feature usage distribution</li>
            <li>Error rates and performance metrics</li>
            <li>User journey completion rates</li>
          </ul>

          <h2 className="text-3xl font-bold mb-6 mt-12">Setting Up Your Metrics Dashboard</h2>
          <p className="text-lg text-slate-300 mb-6 leading-relaxed">
            Create a centralized dashboard that tracks your most important metrics in real-time. 
            This should be accessible to the entire team and updated automatically.
          </p>

          <h2 className="text-3xl font-bold mb-6 mt-12">From Metrics to Insights</h2>
          <p className="text-lg text-slate-300 mb-6 leading-relaxed">
            Metrics alone aren't enough - you need to understand the stories behind the numbers. 
            Look for patterns, correlations, and causal relationships to drive actionable insights.
          </p>

          <h2 className="text-3xl font-bold mb-6 mt-12">Common Pitfalls to Avoid</h2>
          <ul className="list-disc list-inside text-lg text-slate-300 mb-6 space-y-2">
            <li>Tracking too many metrics at once</li>
            <li>Focusing on lagging indicators only</li>
            <li>Ignoring qualitative feedback</li>
            <li>Not segmenting your data properly</li>
          </ul>

          <h2 className="text-3xl font-bold mb-6 mt-12">Conclusion</h2>
          <p className="text-lg text-slate-300 mb-6 leading-relaxed">
            The right metrics will guide your product decisions and help you build something users truly love. 
            Focus on metrics that drive action and align with your product's core value proposition.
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
