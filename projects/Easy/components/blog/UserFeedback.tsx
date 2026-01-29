import React from 'react';
import { Link } from 'react-router-dom';
import { Logo } from '../../constants';

export const UserFeedback: React.FC = () => {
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
            <span className="text-slate-500">Dec 20, 2025</span>
            <span className="text-slate-500">•</span>
            <span className="text-slate-500">6 min read</span>
          </div>
          <h1 className="text-5xl font-bold mb-6 leading-tight">
            User Feedback: How to Collect and Use It
          </h1>
          <p className="text-xl text-slate-400 leading-relaxed">
            Best practices for gathering user feedback and incorporating it into your prioritization process to build products users actually want.
          </p>
        </div>

        <div className="prose prose-invert max-w-none">
          <h2 className="text-3xl font-bold mb-6 mt-12">Why User Feedback Matters</h2>
          <p className="text-lg text-slate-300 mb-6 leading-relaxed">
            User feedback is the lifeblood of product development. It helps you understand what users actually need, 
            not what you think they need. Incorporating feedback leads to higher adoption, better retention, and more successful products.
          </p>

          <h2 className="text-3xl font-bold mb-6 mt-12">Types of User Feedback</h2>
          
          <h3 className="text-2xl font-bold mb-4 mt-8">Direct Feedback</h3>
          <ul className="list-disc list-inside text-lg text-slate-300 mb-6 space-y-2">
            <li>Customer interviews and surveys</li>
            <li>Support tickets and live chat</li>
            <li>Usability testing sessions</li>
            <li>Feedback forms and feature requests</li>
          </ul>

          <h3 className="text-2xl font-bold mb-4 mt-8">Indirect Feedback</h3>
          <ul className="list-disc list-inside text-lg text-slate-300 mb-6 space-y-2">
            <li>Usage analytics and behavior patterns</li>
            <li>A/B test results</li>
            <li>Churn and retention data</li>
            <li>Social media mentions and reviews</li>
          </ul>

          <h2 className="text-3xl font-bold mb-6 mt-12">Collecting Feedback Effectively</h2>
          
          <h3 className="text-2xl font-bold mb-4 mt-8">1. Ask the Right Questions</h3>
          <p className="text-lg text-slate-300 mb-6 leading-relaxed">
            Focus on problems and outcomes rather than solutions. Ask "What problem are you trying to solve?" 
            instead of "Do you want this feature?"
          </p>

          <h3 className="text-2xl font-bold mb-4 mt-8">2. Talk to the Right Users</h3>
          <p className="text-lg text-slate-300 mb-6 leading-relaxed">
            Segment your users and ensure you're talking to those who represent your target market. 
            Power users, new users, and churned users all provide valuable insights.
          </p>

          <h3 className="text-2xl font-bold mb-4 mt-8">3. Create Multiple Channels</h3>
          <p className="text-lg text-slate-300 mb-6 leading-relaxed">
            Don't rely on a single feedback channel. Use surveys, interviews, analytics, and support data 
            to get a complete picture of user needs.
          </p>

          <h3 className="text-2xl font-bold mb-4 mt-8">4. Make It Easy to Give Feedback</h3>
          <p className="text-lg text-slate-300 mb-6 leading-relaxed">
            Integrate feedback collection into your product experience. Use in-app surveys, feedback buttons, 
            and regular check-ins to make feedback a natural part of the user journey.
          </p>

          <h2 className="text-3xl font-bold mb-6 mt-12">Analyzing and Prioritizing Feedback</h2>
          
          <h3 className="text-2xl font-bold mb-4 mt-8">Look for Patterns</h3>
          <p className="text-lg text-slate-300 mb-6 leading-relaxed">
            Individual feedback can be misleading. Look for patterns across multiple users and channels 
            to identify real problems and opportunities.
          </p>

          <h3 className="text-2xl font-bold mb-4 mt-8">Quantify the Impact</h3>
          <p className="text-lg text-slate-300 mb-6 leading-relaxed">
            Estimate how many users are affected by each problem and the potential business impact. 
            This helps you prioritize which feedback to act on first.
          </p>

          <h3 className="text-2xl font-bold mb-4 mt-8">Consider Strategic Alignment</h3>
          <p className="text-lg text-slate-300 mb-6 leading-relaxed">
            Not all valuable feedback aligns with your product strategy. Balance user needs with your 
            business goals and technical constraints.
          </p>

          <h2 className="text-3xl font-bold mb-6 mt-12">Common Feedback Collection Mistakes</h2>
          <ul className="list-disc list-inside text-lg text-slate-300 mb-6 space-y-2">
            <li>Only listening to the loudest customers</li>
            <li>Confirmation bias - seeking feedback that confirms your beliefs</li>
            <li>Asking leading questions</li>
            <li>Ignoring negative feedback</li>
            <li>Over-indexing on feature requests instead of underlying problems</li>
          </ul>

          <h2 className="text-3xl font-bold mb-6 mt-12">Tools for Feedback Collection</h2>
          <ul className="list-disc list-inside text-lg text-slate-300 mb-6 space-y-2">
            <li><strong>Surveys:</strong> Typeform, SurveyMonkey, Google Forms</li>
            <li><strong>Interviews:</strong> Zoom, Calendly for scheduling</li>
            <li><strong>Analytics:</strong> Mixpanel, Amplitude, Hotjar</li>
            <li><strong>Support:</strong> Intercom, Zendesk, Help Scout</li>
            <li><strong>Feedback Management:</strong> Productboard, Canny, UserVoice</li>
          </ul>

          <h2 className="text-3xl font-bold mb-6 mt-12">Closing the Loop</h2>
          <p className="text-lg text-slate-300 mb-6 leading-relaxed">
            Always follow up with users who provide feedback. Let them know you heard their input 
            and what you plan to do about it. This builds trust and encourages more feedback in the future.
          </p>

          <h2 className="text-3xl font-bold mb-6 mt-12">Building a Feedback Culture</h2>
          <p className="text-lg text-slate-300 mb-6 leading-relaxed">
            Make user feedback a core part of your product development process. 
            Share feedback insights with the entire team and celebrate improvements based on user input.
          </p>

          <h2 className="text-3xl font-bold mb-6 mt-12">Conclusion</h2>
          <p className="text-lg text-slate-300 mb-6 leading-relaxed">
            Effective feedback collection and analysis is a competitive advantage. 
            By systematically gathering and acting on user feedback, you can build products that truly meet user needs and drive business success.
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
