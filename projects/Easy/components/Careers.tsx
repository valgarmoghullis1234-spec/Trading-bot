import React from 'react';
import { Logo } from '../constants';

export const Careers: React.FC = () => {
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
              <a href="/" className="text-slate-400 hover:text-primary transition-colors">Home</a>
              <a href="/features" className="text-slate-400 hover:text-primary transition-colors">Features</a>
              <a href="/about" className="text-slate-400 hover:text-primary transition-colors">About Us</a>
              <a href="/careers" className="text-primary font-medium">Careers</a>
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
              Join Our <span className="text-primary drop-shadow-[0_0_15px_rgba(19,91,236,0.3)]">Team</span>
            </h1>
            <p className="text-xl text-slate-400 leading-relaxed mb-8">
              Help us build the future of product prioritization. We're looking for talented people who want to make an impact.
            </p>
            <div className="flex flex-wrap gap-4 justify-center">
              <button className="h-14 px-8 bg-primary hover:bg-primary/90 text-white rounded-xl font-bold text-lg shadow-[0_0_30px_rgba(19,91,236,0.4)] transition-all hover:scale-105">
                View Open Positions
              </button>
              <button className="h-14 px-8 bg-card-dark/50 border border-border-dark hover:bg-card-dark text-white rounded-xl font-semibold text-lg transition-all">
                Learn About Our Culture
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Why Join Us */}
      <section className="py-20 border-t border-border-dark">
        <div className="max-w-7xl mx-auto px-6">
          <div className="text-center mb-16">
            <h2 className="text-3xl md:text-4xl font-bold mb-4">Why Join Prioritize?</h2>
            <p className="text-slate-400 text-lg">More than just a job - it's a mission</p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            <div className="bg-card-dark border border-border-dark rounded-xl p-8 text-center">
              <div className="w-16 h-16 bg-primary/10 rounded-full flex items-center justify-center mx-auto mb-6">
                <span className="text-2xl">🚀</span>
              </div>
              <h3 className="text-xl font-bold mb-4">Impact</h3>
              <p className="text-slate-400">
                Help thousands of product teams make better decisions and build products customers love.
              </p>
            </div>
            <div className="bg-card-dark border border-border-dark rounded-xl p-8 text-center">
              <div className="w-16 h-16 bg-purple-500/10 rounded-full flex items-center justify-center mx-auto mb-6">
                <span className="text-2xl">🌱</span>
              </div>
              <h3 className="text-xl font-bold mb-4">Growth</h3>
              <p className="text-slate-400">
                Learn from experienced mentors and take on challenging projects that accelerate your career.
              </p>
            </div>
            <div className="bg-card-dark border border-border-dark rounded-xl p-8 text-center">
              <div className="w-16 h-16 bg-emerald-500/10 rounded-full flex items-center justify-center mx-auto mb-6">
                <span className="text-2xl">🏖️</span>
              </div>
              <h3 className="text-xl font-bold mb-4">Balance</h3>
              <p className="text-slate-400">
                Flexible work arrangements, unlimited PTO, and a culture that respects your time and wellbeing.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Open Positions */}
      <section className="py-20 border-t border-border-dark">
        <div className="max-w-7xl mx-auto px-6">
          <div className="text-center mb-16">
            <h2 className="text-3xl md:text-4xl font-bold mb-4">Open Positions</h2>
            <p className="text-slate-400 text-lg">Find your next opportunity with us</p>
          </div>
          
          <div className="space-y-6 max-w-4xl mx-auto">
            <div className="bg-card-dark border border-border-dark rounded-xl p-6 hover:border-primary/50 transition-colors">
              <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
                <div>
                  <h3 className="text-xl font-bold mb-2">Senior Frontend Engineer</h3>
                  <div className="flex flex-wrap gap-4 text-sm text-slate-400">
                    <span>📍 San Francisco, CA / Remote</span>
                    <span>💰 $150k - $200k</span>
                    <span>🏷️ Full-time</span>
                  </div>
                </div>
                <button className="px-6 py-2 bg-primary hover:bg-primary/90 text-white rounded-lg font-medium transition-colors">
                  Apply Now
                </button>
              </div>
            </div>

            <div className="bg-card-dark border border-border-dark rounded-xl p-6 hover:border-primary/50 transition-colors">
              <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
                <div>
                  <h3 className="text-xl font-bold mb-2">Product Designer</h3>
                  <div className="flex flex-wrap gap-4 text-sm text-slate-400">
                    <span>📍 New York, NY / Remote</span>
                    <span>💰 $120k - $160k</span>
                    <span>🏷️ Full-time</span>
                  </div>
                </div>
                <button className="px-6 py-2 bg-primary hover:bg-primary/90 text-white rounded-lg font-medium transition-colors">
                  Apply Now
                </button>
              </div>
            </div>

            <div className="bg-card-dark border border-border-dark rounded-xl p-6 hover:border-primary/50 transition-colors">
              <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
                <div>
                  <h3 className="text-xl font-bold mb-2">Customer Success Manager</h3>
                  <div className="flex flex-wrap gap-4 text-sm text-slate-400">
                    <span>📍 Remote</span>
                    <span>💰 $90k - $120k</span>
                    <span>🏷️ Full-time</span>
                  </div>
                </div>
                <button className="px-6 py-2 bg-primary hover:bg-primary/90 text-white rounded-lg font-medium transition-colors">
                  Apply Now
                </button>
              </div>
            </div>

            <div className="bg-card-dark border border-border-dark rounded-xl p-6 hover:border-primary/50 transition-colors">
              <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
                <div>
                  <h3 className="text-xl font-bold mb-2">Marketing Manager</h3>
                  <div className="flex flex-wrap gap-4 text-sm text-slate-400">
                    <span>📍 Remote</span>
                    <span>💰 $100k - $140k</span>
                    <span>🏷️ Full-time</span>
                  </div>
                </div>
                <button className="px-6 py-2 bg-primary hover:bg-primary/90 text-white rounded-lg font-medium transition-colors">
                  Apply Now
                </button>
              </div>
            </div>
          </div>

          <div className="text-center mt-12">
            <p className="text-slate-400 mb-4">Don't see the right fit?</p>
            <button className="px-6 py-2 bg-card-dark/50 border border-border-dark hover:bg-card-dark text-white rounded-lg font-medium transition-colors">
              Send us your resume
            </button>
          </div>
        </div>
      </section>

      {/* Benefits */}
      <section className="py-20 border-t border-border-dark">
        <div className="max-w-7xl mx-auto px-6">
          <div className="text-center mb-16">
            <h2 className="text-3xl md:text-4xl font-bold mb-4">Benefits & Perks</h2>
            <p className="text-slate-400 text-lg">We take care of our team</p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            <div className="bg-card-dark border border-border-dark rounded-xl p-6 text-center">
              <div className="text-3xl mb-4">🏥</div>
              <h3 className="font-bold mb-2">Health & Wellness</h3>
              <p className="text-slate-400 text-sm">Premium medical, dental, and vision insurance</p>
            </div>
            <div className="bg-card-dark border border-border-dark rounded-xl p-6 text-center">
              <div className="text-3xl mb-4">💰</div>
              <h3 className="font-bold mb-2">Competitive Salary</h3>
              <p className="text-slate-400 text-sm">Market-leading compensation and equity</p>
            </div>
            <div className="bg-card-dark border border-border-dark rounded-xl p-6 text-center">
              <div className="text-3xl mb-4">🏠</div>
              <h3 className="font-bold mb-2">Flexible Work</h3>
              <p className="text-slate-400 text-sm">Remote-first culture with flexible hours</p>
            </div>
            <div className="bg-card-dark border border-border-dark rounded-xl p-6 text-center">
              <div className="text-3xl mb-4">📚</div>
              <h3 className="font-bold mb-2">Learning Budget</h3>
              <p className="text-slate-400 text-sm">$2,000 yearly for courses and conferences</p>
            </div>
            <div className="bg-card-dark border border-border-dark rounded-xl p-6 text-center">
              <div className="text-3xl mb-4">🌴</div>
              <h3 className="font-bold mb-2">Unlimited PTO</h3>
              <p className="text-slate-400 text-sm">Take time off when you need it</p>
            </div>
            <div className="bg-card-dark border border-border-dark rounded-xl p-6 text-center">
              <div className="text-3xl mb-4">🍔</div>
              <h3 className="font-bold mb-2">Daily Meals</h3>
              <p className="text-slate-400 text-sm">Lunch stipend and stocked kitchen</p>
            </div>
            <div className="bg-card-dark border border-border-dark rounded-xl p-6 text-center">
              <div className="text-3xl mb-4">🏋️</div>
              <h3 className="font-bold mb-2">Fitness</h3>
              <p className="text-slate-400 text-sm">Gym membership and wellness programs</p>
            </div>
          </div>
        </div>
      </section>

      {/* Culture */}
      <section className="py-20 border-t border-border-dark">
        <div className="max-w-7xl mx-auto px-6">
          <div className="text-center mb-16">
            <h2 className="text-3xl md:text-4xl font-bold mb-4">Our Culture</h2>
            <p className="text-slate-400 text-lg">How we work together</p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-12">
            <div>
              <h3 className="text-2xl font-bold mb-6">Our Values</h3>
              <div className="space-y-4">
                <div>
                  <h4 className="font-bold text-primary mb-2">Customer Obsession</h4>
                  <p className="text-slate-400">We start with the customer and work backwards.</p>
                </div>
                <div>
                  <h4 className="font-bold text-primary mb-2">Ownership</h4>
                  <p className="text-slate-400">We take initiative and responsibility for outcomes.</p>
                </div>
                <div>
                  <h4 className="font-bold text-primary mb-2">Invent & Simplify</h4>
                  <p className="text-slate-400">We innovate and find simple solutions to complex problems.</p>
                </div>
                <div>
                  <h4 className="font-bold text-primary mb-2">Learn & Be Curious</h4>
                  <p className="text-slate-400">We're never done learning and seek to improve.</p>
                </div>
              </div>
            </div>
            <div>
              <h3 className="text-2xl font-bold mb-6">Life at Prioritize</h3>
              <div className="bg-card-dark border border-border-dark rounded-xl p-6">
                <div className="space-y-4">
                  <div className="flex items-center gap-3">
                    <div className="w-2 h-2 bg-primary rounded-full"></div>
                    <span className="text-slate-400">Weekly team lunches and happy hours</span>
                  </div>
                  <div className="flex items-center gap-3">
                    <div className="w-2 h-2 bg-primary rounded-full"></div>
                    <span className="text-slate-400">Annual company retreats</span>
                  </div>
                  <div className="flex items-center gap-3">
                    <div className="w-2 h-2 bg-primary rounded-full"></div>
                    <span className="text-slate-400">Professional development workshops</span>
                  </div>
                  <div className="flex items-center gap-3">
                    <div className="w-2 h-2 bg-primary rounded-full"></div>
                    <span className="text-slate-400">Diversity and inclusion initiatives</span>
                  </div>
                  <div className="flex items-center gap-3">
                    <div className="w-2 h-2 bg-primary rounded-full"></div>
                    <span className="text-slate-400">Employee resource groups</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="py-20 border-t border-border-dark">
        <div className="max-w-7xl mx-auto px-6">
          <div className="bg-gradient-to-r from-primary to-primary/80 rounded-3xl p-12 text-center">
            <h2 className="text-3xl md:text-4xl font-bold mb-4">Ready to join us?</h2>
            <p className="text-xl text-blue-100 mb-8">Take the first step towards an amazing career.</p>
            <button className="h-14 px-8 bg-white text-primary rounded-xl font-bold text-lg shadow-2xl hover:bg-blue-50 transition-all hover:scale-105">
              Browse All Positions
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
