import React from 'react';
import { Link } from 'react-router-dom';
import { Logo } from '../../constants';

export const CustomerDevelopment: React.FC = () => {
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
              User Research
            </span>
            <span className="text-slate-500">Dec 5, 2025</span>
            <span className="text-slate-500">•</span>
            <span className="text-slate-500">6 min read</span>
          </div>
          <h1 className="text-5xl font-bold mb-6 leading-tight">
            Customer Development Strategies
          </h1>
          <p className="text-xl text-slate-400 leading-relaxed">
            Learn how to validate ideas and build products that customers actually want through systematic customer development.
          </p>
        </div>

        <div className="prose prose-invert max-w-none">
          <h2 className="text-3xl font-bold mb-6 mt-12">What is Customer Development?</h2>
          <p className="text-lg text-slate-300 mb-6 leading-relaxed">
            Customer development is the process of testing your hypotheses about customers, their problems, and your solution 
            through systematic learning and validation before building the full product.
          </p>

          <h2 className="text-3xl font-bold mb-6 mt-12">The Four Steps of Customer Development</h2>
          
          <h3 className="text-2xl font-bold mb-4 mt-8">1. Customer Discovery</h3>
          <p className="text-lg text-slate-300 mb-6 leading-relaxed">
            Identify customer problems and test your assumptions about who your customers are and what they need. 
            Use interviews, surveys, and observation to gather insights.
          </p>

          <h3 className="text-2xl font-bold mb-4 mt-8">2. Customer Validation</h3>
          <p className="text-lg text-slate-300 mb-6 leading-relaxed">
            Verify that customers actually want your solution and are willing to pay for it. 
            Test your value proposition and pricing model with real customers.
          </p>

          <h3 className="text-2xl font-bold mb-4 mt-8">3. Customer Creation</h3>
          <p className="text-lg text-slate-300 mb-6 leading-relaxed">
            Develop repeatable and scalable ways to acquire customers. 
            Build your customer acquisition channels and optimize conversion funnels.
          </p>

          <h3 className="text-2xl font-bold mb-4 mt-8">4. Company Building</h3>
          <p className="text-lg text-slate-300 mb-6 leading-relaxed">
            Transition from learning to scaling. Build departments, processes, and systems that support growth.
          </p>

          <h2 className="text-3xl font-bold mb-6 mt-12">Effective Customer Interview Techniques</h2>
          <ul className="list-disc list-inside text-lg text-slate-300 mb-6 space-y-2">
            <li>Ask open-ended questions about past behavior</li>
            <li>Focus on problems, not solutions</li>
            <li>Listen more than you talk</li>
            <li>Validate assumptions with multiple customers</li>
            <li>Document and share insights with your team</li>
          </ul>

          <h2 className="text-3xl font-bold mb-6 mt-12">Building an MVP</h2>
          <p className="text-lg text-slate-300 mb-6 leading-relaxed">
            Create the minimum viable product that tests your core hypothesis with minimal investment. 
            Focus on learning, not features, and iterate based on customer feedback.
          </p>

          <h2 className="text-3xl font-bold mb-6 mt-12">Common Customer Development Mistakes</h2>
          <ul className="list-disc list-inside text-lg text-slate-300 mb-6 space-y-2">
            <li>Falling in love with your solution</li>
            <li>Asking leading questions</li>
            <li>Talking to the wrong customers</li>
            <li>Not acting on customer feedback</li>
            <li>Building too much before validating</li>
          </ul>

          <h2 className="text-3xl font-bold mb-6 mt-12">Conclusion</h2>
          <p className="text-lg text-slate-300 mb-6 leading-relaxed">
            Customer development is not a one-time activity but an ongoing process of learning and adaptation. 
            By staying close to your customers and continuously validating your assumptions, you can build products that truly meet their needs.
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
