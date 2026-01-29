import React from 'react';
import { Link } from 'react-router-dom';
import { Logo } from '../constants';

export const FeaturesPage: React.FC = () => {
  return (
    <div className="min-h-screen bg-background-dark text-white">
      {/* Header */}
      <header className="border-b border-border-dark bg-card-dark/50 backdrop-blur-sm sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-6 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Logo />
              <span className="text-2xl font-bold tracking-tight">Prioritize</span>
            </div>
            <nav className="hidden md:flex items-center gap-8">
              <Link to="/" className="text-slate-400 hover:text-primary transition-colors">Home</Link>
              <Link to="/features" className="text-primary font-medium">Features</Link>
              <Link to="/about" className="text-slate-400 hover:text-primary transition-colors">About Us</Link>
              <Link to="/contact" className="text-slate-400 hover:text-primary transition-colors">Contact</Link>
            </nav>
            <button className="px-6 py-2 bg-primary hover:bg-primary/90 text-white rounded-lg font-medium transition-colors">
              Get Started Free
            </button>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="py-20">
        <div className="max-w-7xl mx-auto px-6">
          <div className="text-center max-w-3xl mx-auto">
            <h1 className="text-5xl md:text-6xl font-black leading-[1.1] tracking-tight mb-6">
              Features That <span className="text-primary drop-shadow-[0_0_15px_rgba(19,91,236,0.3)]">Empower</span> Your Team
            </h1>
            <p className="text-xl text-slate-400 leading-relaxed mb-8">
              Everything you need to prioritize effectively, align your team, and build products that customers love.
            </p>
          </div>
        </div>
      </section>

      {/* Core Features */}
      <section className="py-20 border-t border-border-dark">
        <div className="max-w-7xl mx-auto px-6">
          <div className="text-center mb-16">
            <h2 className="text-3xl md:text-4xl font-bold mb-4">Core Prioritization Frameworks</h2>
            <p className="text-slate-400 text-lg">Industry-standard methods to help you make better decisions</p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
            <div className="bg-card-dark border border-border-dark rounded-xl p-8 hover:border-primary/50 transition-colors">
              <div className="w-12 h-12 bg-primary/10 rounded-lg flex items-center justify-center mb-6">
                <span className="text-2xl font-bold text-primary">R</span>
              </div>
              <h3 className="text-xl font-bold mb-4">RICE Scoring</h3>
              <p className="text-slate-400 mb-4">
                Reach, Impact, Confidence, and Effort - the gold standard for product prioritization.
              </p>
              <ul className="text-slate-500 text-sm space-y-2">
                <li>• Automated score calculation</li>
                <li>• Visual score comparison</li>
                <li>• Historical tracking</li>
              </ul>
            </div>
            <div className="bg-card-dark border border-border-dark rounded-xl p-8 hover:border-primary/50 transition-colors">
              <div className="w-12 h-12 bg-purple-500/10 rounded-lg flex items-center justify-center mb-6">
                <span className="text-2xl font-bold text-purple-500">M</span>
              </div>
              <h3 className="text-xl font-bold mb-4">MoSCoW Method</h3>
              <p className="text-slate-400 mb-4">
                Must have, Should have, Could have, Won't have - perfect for agile teams.
              </p>
              <ul className="text-slate-500 text-sm space-y-2">
                <li>• Clear priority levels</li>
                <li>• Sprint planning integration</li>
                <li>• Stakeholder alignment</li>
              </ul>
            </div>
            <div className="bg-card-dark border border-border-dark rounded-xl p-8 hover:border-primary/50 transition-colors">
              <div className="w-12 h-12 bg-emerald-500/10 rounded-lg flex items-center justify-center mb-6">
                <span className="text-2xl font-bold text-emerald-500">I</span>
              </div>
              <h3 className="text-xl font-bold mb-4">ICE Scoring</h3>
              <p className="text-slate-400 mb-4">
                Impact, Confidence, Ease - quick and effective prioritization for fast-moving teams.
              </p>
              <ul className="text-slate-500 text-sm space-y-2">
                <li>• Rapid assessment</li>
                <li>• Simple scoring</li>
                <li>• Quick decision making</li>
              </ul>
            </div>
          </div>
        </div>
      </section>

      {/* Collaboration Features */}
      <section className="py-20 border-t border-border-dark">
        <div className="max-w-7xl mx-auto px-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-16 items-center">
            <div>
              <h2 className="text-3xl md:text-4xl font-bold mb-6">Team Collaboration</h2>
              <p className="text-slate-400 text-lg leading-relaxed mb-6">
                Bring your entire team together with real-time collaboration features that ensure everyone stays aligned.
              </p>
              <div className="space-y-4">
                <div className="flex items-start gap-4">
                  <div className="w-6 h-6 bg-primary/10 rounded-full flex items-center justify-center flex-shrink-0 mt-1">
                    <svg className="w-3 h-3 text-primary" fill="currentColor" viewBox="0 0 24 24">
                      <path d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"/>
                    </svg>
                  </div>
                  <div>
                    <h3 className="font-bold mb-1">Real-time Updates</h3>
                    <p className="text-slate-400 text-sm">See changes as they happen across your entire team</p>
                  </div>
                </div>
                <div className="flex items-start gap-4">
                  <div className="w-6 h-6 bg-primary/10 rounded-full flex items-center justify-center flex-shrink-0 mt-1">
                    <svg className="w-3 h-3 text-primary" fill="currentColor" viewBox="0 0 24 24">
                      <path d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"/>
                    </svg>
                  </div>
                  <div>
                    <h3 className="font-bold mb-1">Comments & Discussions</h3>
                    <p className="text-slate-400 text-sm">Context-rich conversations around each priority</p>
                  </div>
                </div>
                <div className="flex items-start gap-4">
                  <div className="w-6 h-6 bg-primary/10 rounded-full flex items-center justify-center flex-shrink-0 mt-1">
                    <svg className="w-3 h-3 text-primary" fill="currentColor" viewBox="0 0 24 24">
                      <path d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"/>
                    </svg>
                  </div>
                  <div>
                    <h3 className="font-bold mb-1">Role-based Permissions</h3>
                    <p className="text-slate-400 text-sm">Control who can view, edit, and approve priorities</p>
                  </div>
                </div>
              </div>
            </div>
            <div className="bg-gradient-to-br from-primary/10 to-primary/5 rounded-2xl p-8 border border-primary/20">
              <div className="space-y-6">
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 bg-primary/20 rounded-full"></div>
                  <div>
                    <div className="h-3 w-32 bg-slate-700 rounded mb-2"></div>
                    <div className="h-2 w-24 bg-slate-600 rounded"></div>
                  </div>
                </div>
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 bg-purple-500/20 rounded-full"></div>
                  <div>
                    <div className="h-3 w-28 bg-slate-700 rounded mb-2"></div>
                    <div className="h-2 w-20 bg-slate-600 rounded"></div>
                  </div>
                </div>
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 bg-emerald-500/20 rounded-full"></div>
                  <div>
                    <div className="h-3 w-36 bg-slate-700 rounded mb-2"></div>
                    <div className="h-2 w-16 bg-slate-600 rounded"></div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Analytics & Insights */}
      <section className="py-20 border-t border-border-dark">
        <div className="max-w-7xl mx-auto px-6">
          <div className="text-center mb-16">
            <h2 className="text-3xl md:text-4xl font-bold mb-4">Analytics & Insights</h2>
            <p className="text-slate-400 text-lg">Data-driven insights to improve your prioritization process</p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            <div className="bg-card-dark border border-border-dark rounded-xl p-6 text-center">
              <div className="text-3xl font-bold text-primary mb-2">📊</div>
              <h3 className="font-bold mb-2">Visual Dashboards</h3>
              <p className="text-slate-400 text-sm">Interactive charts and graphs</p>
            </div>
            <div className="bg-card-dark border border-border-dark rounded-xl p-6 text-center">
              <div className="text-3xl font-bold text-purple-500 mb-2">📈</div>
              <h3 className="font-bold mb-2">Trend Analysis</h3>
              <p className="text-slate-400 text-sm">Track priority changes over time</p>
            </div>
            <div className="bg-card-dark border border-border-dark rounded-xl p-6 text-center">
              <div className="text-3xl font-bold text-emerald-500 mb-2">🎯</div>
              <h3 className="font-bold mb-2">Impact Tracking</h3>
              <p className="text-slate-400 text-sm">Measure outcomes vs priorities</p>
            </div>
            <div className="bg-card-dark border border-border-dark rounded-xl p-6 text-center">
              <div className="text-3xl font-bold text-amber-500 mb-2">📋</div>
              <h3 className="font-bold mb-2">Custom Reports</h3>
              <p className="text-slate-400 text-sm">Tailored insights for stakeholders</p>
            </div>
          </div>
        </div>
      </section>

      {/* Integration Features */}
      <section className="py-20 border-t border-border-dark">
        <div className="max-w-7xl mx-auto px-6">
          <div className="text-center mb-16">
            <h2 className="text-3xl md:text-4xl font-bold mb-4">Seamless Integrations</h2>
            <p className="text-slate-400 text-lg">Connect with your existing tools and workflows</p>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-8">
            <div className="text-center">
              <div className="w-16 h-16 bg-slate-800 rounded-xl flex items-center justify-center mx-auto mb-4">
                <span className="text-2xl">🔧</span>
              </div>
              <h3 className="font-bold mb-2">Jira</h3>
              <p className="text-slate-400 text-sm">Sync issues and updates</p>
            </div>
            <div className="text-center">
              <div className="w-16 h-16 bg-slate-800 rounded-xl flex items-center justify-center mx-auto mb-4">
                <span className="text-2xl">💬</span>
              </div>
              <h3 className="font-bold mb-2">Slack</h3>
              <p className="text-slate-400 text-sm">Notifications and updates</p>
            </div>
            <div className="text-center">
              <div className="w-16 h-16 bg-slate-800 rounded-xl flex items-center justify-center mx-auto mb-4">
                <span className="text-2xl">📧</span>
              </div>
              <h3 className="font-bold mb-2">Email</h3>
              <p className="text-slate-400 text-sm">Digests and alerts</p>
            </div>
            <div className="text-center">
              <div className="w-16 h-16 bg-slate-800 rounded-xl flex items-center justify-center mx-auto mb-4">
                <span className="text-2xl">🔗</span>
              </div>
              <h3 className="font-bold mb-2">API</h3>
              <p className="text-slate-400 text-sm">Custom integrations</p>
            </div>
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="py-20 border-t border-border-dark">
        <div className="max-w-7xl mx-auto px-6">
          <div className="bg-gradient-to-r from-primary to-primary/80 rounded-3xl p-12 text-center">
            <h2 className="text-3xl md:text-4xl font-bold mb-4">Ready to transform your prioritization?</h2>
            <p className="text-xl text-blue-100 mb-8">Start using all these features today with our free plan.</p>
            <button className="h-14 px-8 bg-white text-primary rounded-xl font-bold text-lg shadow-2xl hover:bg-blue-50 transition-all hover:scale-105">
              Get Started Free
            </button>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="py-16 border-t border-border-dark bg-background-dark/50">
        <div className="max-w-7xl mx-auto px-6">
          <div className="flex flex-col md:flex-row justify-between items-center gap-4">
            <p className="text-slate-500 text-sm">
              © 2025 Prioritize App. All rights reserved.
            </p>
            <div className="flex items-center gap-6 text-sm text-slate-500">
              <span>Made with ❤️ for product teams</span>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
};
