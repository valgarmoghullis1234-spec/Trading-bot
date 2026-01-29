import React from 'react';
import { Link } from 'react-router-dom';
import { Logo } from '../../constants';

export const ProductRoadmap: React.FC = () => {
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
              Roadmapping
            </span>
            <span className="text-slate-500">Dec 25, 2025</span>
            <span className="text-slate-500">•</span>
            <span className="text-slate-500">8 min read</span>
          </div>
          <h1 className="text-5xl font-bold mb-6 leading-tight">
            Building a Product Roadmap That Actually Works
          </h1>
          <p className="text-xl text-slate-400 leading-relaxed">
            Learn how to create a product roadmap that aligns your team, communicates strategy, and drives execution without becoming a rigid commitment document.
          </p>
        </div>

        <div className="prose prose-invert max-w-none">
          <h2 className="text-3xl font-bold mb-6 mt-12">What is a Product Roadmap?</h2>
          <p className="text-lg text-slate-300 mb-6 leading-relaxed">
            A product roadmap is a strategic document that outlines the vision, direction, and progress of your product over time. 
            It's not a project plan with fixed dates, but rather a guide that shows where you're going and why.
          </p>

          <h2 className="text-3xl font-bold mb-6 mt-12">The Purpose of a Good Roadmap</h2>
          <ul className="list-disc list-inside text-lg text-slate-300 mb-6 space-y-2">
            <li>Communicate product vision and strategy</li>
            <li>Align stakeholders around priorities</li>
            <li>Provide context for decision making</li>
            <li>Manage expectations across the organization</li>
            <li>Guide resource allocation and planning</li>
          </ul>

          <h2 className="text-3xl font-bold mb-6 mt-12">Types of Roadmaps</h2>
          
          <h3 className="text-2xl font-bold mb-4 mt-8">Theme-Based Roadmap</h3>
          <p className="text-lg text-slate-300 mb-6 leading-relaxed">
            Organized around customer problems or business goals rather than specific features. 
            This approach provides flexibility in how you solve the problems.
          </p>

          <h3 className="text-2xl font-bold mb-4 mt-8">Outcome-Based Roadmap</h3>
          <p className="text-lg text-slate-300 mb-6 leading-relaxed">
            Focuses on the results you want to achieve rather than the features you'll build. 
            This aligns teams around customer and business outcomes.
          </p>

          <h3 className="text-2xl font-bold mb-4 mt-8">Timeline-Based Roadmap</h3>
          <p className="text-lg text-slate-300 mb-6 leading-relaxed">
            Shows initiatives across quarters or time periods. 
            Use this carefully as it can create false expectations about delivery dates.
          </p>

          <h2 className="text-3xl font-bold mb-6 mt-12">Building Your Roadmap</h2>
          
          <h3 className="text-2xl font-bold mb-4 mt-8">1. Start with Vision</h3>
          <p className="text-lg text-slate-300 mb-6 leading-relaxed">
            Define where you want to be in 1-3 years. What problems are you solving? 
            What impact do you want to have on your users and business?
          </p>

          <h3 className="text-2xl font-bold mb-4 mt-8">2. Identify Key Initiatives</h3>
          <p className="text-lg text-slate-300 mb-6 leading-relaxed">
            Break down your vision into major initiatives or themes. 
            These should be substantial efforts that move you closer to your vision.
          </p>

          <h3 className="text-2xl font-bold mb-4 mt-8">3. Prioritize Ruthlessly</h3>
          <p className="text-lg text-slate-300 mb-6 leading-relaxed">
            Use frameworks like RICE scoring to prioritize initiatives based on impact and effort. 
            Be realistic about what you can accomplish.
          </p>

          <h3 className="text-2xl font-bold mb-4 mt-8">4. Add Context and Dependencies</h3>
          <p className="text-lg text-slate-300 mb-6 leading-relaxed">
            Explain why each initiative matters and how they connect. 
            Note any dependencies or risks that might affect timing.
          </p>

          <h2 className="text-3xl font-bold mb-6 mt-12">Common Roadmap Mistakes</h2>
          <ul className="list-disc list-inside text-lg text-slate-300 mb-6 space-y-2">
            <li>Making it too detailed and rigid</li>
            <li>Not updating it regularly</li>
            <li>Hiding it from the team</li>
            <li>Treating it as a commitment document</li>
            <li>Ignoring market changes and new information</li>
          </ul>

          <h2 className="text-3xl font-bold mb-6 mt-12">Communicating Your Roadmap</h2>
          <p className="text-lg text-slate-300 mb-6 leading-relaxed">
            Different audiences need different levels of detail:
          </p>
          <ul className="list-disc list-inside text-lg text-slate-300 mb-6 space-y-2">
            <li><strong>Executives:</strong> High-level themes and business impact</li>
            <li><strong>Engineering:</strong> Technical dependencies and feasibility</li>
            <li><strong>Sales/Marketing:</strong> Customer value and competitive advantages</li>
            <li><strong>Customers:</strong> Benefits and problems being solved</li>
          </ul>

          <h2 className="text-3xl font-bold mb-6 mt-12">Tools for Roadmapping</h2>
          <ul className="list-disc list-inside text-lg text-slate-300 mb-6 space-y-2">
            <li>Productboard, Roadmunk, or ProductPlan</li>
            <li>Confluence or Notion for documentation</li>
            <li>Miro or Mural for collaborative planning</li>
            <li>PowerPoint or Google Slides for presentations</li>
          </ul>

          <h2 className="text-3xl font-bold mb-6 mt-12">Maintaining Your Roadmap</h2>
          <p className="text-lg text-slate-300 mb-6 leading-relaxed">
            Review and update your roadmap quarterly. As you learn more about your market and customers, 
            be prepared to adjust your priorities and timing.
          </p>

          <h2 className="text-3xl font-bold mb-6 mt-12">Conclusion</h2>
          <p className="text-lg text-slate-300 mb-6 leading-relaxed">
            A great roadmap is a living document that guides your product strategy while remaining flexible enough to adapt to new information. 
            Focus on communicating the "why" behind your decisions and keep your team aligned around shared goals.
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
