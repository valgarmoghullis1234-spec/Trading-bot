import React from 'react';
import { Logo } from '../constants';

export const CookiePolicy: React.FC = () => {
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
              <a href="/contact" className="text-slate-400 hover:text-primary transition-colors">Contact</a>
            </nav>
            <button className="px-6 py-2 bg-primary hover:bg-primary/90 text-white rounded-lg font-medium transition-colors">
              Get Started Free
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="py-20">
        <div className="max-w-4xl mx-auto px-6">
          <div className="mb-12">
            <h1 className="text-4xl md:text-5xl font-black leading-[1.1] tracking-tight mb-6">
              Cookie <span className="text-primary">Policy</span>
            </h1>
            <p className="text-slate-400 text-lg">
              Last updated: December 20, 2025
            </p>
          </div>

          <div className="prose prose-invert max-w-none">
            <section className="mb-12">
              <h2 className="text-2xl font-bold mb-4 text-white">What Are Cookies</h2>
              <p className="text-slate-400 leading-relaxed mb-4">
                Cookies are small text files that are placed on your device when you visit our website. They help us provide you with a better experience by remembering your preferences and enabling certain functionality.
              </p>
            </section>

            <section className="mb-12">
              <h2 className="text-2xl font-bold mb-4 text-white">How We Use Cookies</h2>
              <p className="text-slate-400 leading-relaxed mb-4">
                We use cookies for various purposes, including:
              </p>
              <ul className="list-disc list-inside text-slate-400 space-y-2 ml-4">
                <li>Essential functionality of the website</li>
                <li>Remembering your preferences and settings</li>
                <li>Analyzing website traffic and usage patterns</li>
                <li>Personalizing your experience</li>
                <li>Security and fraud prevention</li>
                <li>Advertising and marketing (with your consent)</li>
              </ul>
            </section>

            <section className="mb-12">
              <h2 className="text-2xl font-bold mb-4 text-white">Types of Cookies We Use</h2>
              <div className="space-y-6">
                <div>
                  <h3 className="text-xl font-semibold mb-2 text-white">Essential Cookies</h3>
                  <p className="text-slate-400 leading-relaxed mb-2">
                    These cookies are necessary for the website to function and cannot be switched off in our systems.
                  </p>
                  <div className="bg-card-dark border border-border-dark rounded-xl p-4">
                    <p className="text-slate-400 text-sm">
                      Examples: Authentication cookies, security tokens, load balancing cookies
                    </p>
                  </div>
                </div>

                <div>
                  <h3 className="text-xl font-semibold mb-2 text-white">Performance Cookies</h3>
                  <p className="text-slate-400 leading-relaxed mb-2">
                    These cookies help us understand how visitors interact with our website by collecting and reporting information anonymously.
                  </p>
                  <div className="bg-card-dark border border-border-dark rounded-xl p-4">
                    <p className="text-slate-400 text-sm">
                      Examples: Google Analytics, heat mapping tools, session recording
                    </p>
                  </div>
                </div>

                <div>
                  <h3 className="text-xl font-semibold mb-2 text-white">Functional Cookies</h3>
                  <p className="text-slate-400 leading-relaxed mb-2">
                    These cookies enable enhanced functionality and personalization, such as videos and live chats.
                  </p>
                  <div className="bg-card-dark border border-border-dark rounded-xl p-4">
                    <p className="text-slate-400 text-sm">
                      Examples: Language preferences, theme settings, remember me functionality
                    </p>
                  </div>
                </div>

                <div>
                  <h3 className="text-xl font-semibold mb-2 text-white">Targeting Cookies</h3>
                  <p className="text-slate-400 leading-relaxed mb-2">
                    These cookies are used to deliver advertisements more relevant to you and your interests.
                  </p>
                  <div className="bg-card-dark border border-border-dark rounded-xl p-4">
                    <p className="text-slate-400 text-sm">
                      Examples: Google Ads, Facebook Pixel, LinkedIn Insight Tag
                    </p>
                  </div>
                </div>
              </div>
            </section>

            <section className="mb-12">
              <h2 className="text-2xl font-bold mb-4 text-white">Third-Party Cookies</h2>
              <p className="text-slate-400 leading-relaxed mb-4">
                We use various third-party services that may place cookies on your device:
              </p>
              <div className="space-y-4">
                <div className="bg-card-dark border border-border-dark rounded-xl p-4">
                  <h4 className="font-semibold mb-2">Google Analytics</h4>
                  <p className="text-slate-400 text-sm">
                    Used to analyze website traffic and user behavior. Privacy Policy: https://policies.google.com/privacy
                  </p>
                </div>
                <div className="bg-card-dark border border-border-dark rounded-xl p-4">
                  <h4 className="font-semibold mb-2">Google AdSense</h4>
                  <p className="text-slate-400 text-sm">
                    Used to display relevant advertisements. Privacy Policy: https://policies.google.com/privacy
                  </p>
                </div>
                <div className="bg-card-dark border border-border-dark rounded-xl p-4">
                  <h4 className="font-semibold mb-2">Supabase</h4>
                  <p className="text-slate-400 text-sm">
                    Used for authentication and database services. Privacy Policy: https://supabase.com/privacy
                  </p>
                </div>
              </div>
            </section>

            <section className="mb-12">
              <h2 className="text-2xl font-bold mb-4 text-white">Managing Cookies</h2>
              <p className="text-slate-400 leading-relaxed mb-4">
                You have several options to manage cookies:
              </p>
              <div className="space-y-4">
                <div>
                  <h3 className="text-xl font-semibold mb-2 text-white">Browser Settings</h3>
                  <p className="text-slate-400 leading-relaxed">
                    Most web browsers allow you to control cookies through their settings. You can:
                  </p>
                  <ul className="list-disc list-inside text-slate-400 space-y-1 ml-4">
                    <li>Accept or reject all cookies</li>
                    <li>Delete existing cookies</li>
                    <li>Block cookies from specific websites</li>
                    <li>Set notifications when cookies are sent</li>
                  </ul>
                </div>
                <div>
                  <h3 className="text-xl font-semibold mb-2 text-white">Cookie Consent Banner</h3>
                  <p className="text-slate-400 leading-relaxed">
                    When you first visit our website, you'll see a cookie consent banner where you can choose which types of cookies to accept.
                  </p>
                </div>
              </div>
            </section>

            <section className="mb-12">
              <h2 className="text-2xl font-bold mb-4 text-white">Cookie Duration</h2>
              <p className="text-slate-400 leading-relaxed mb-4">
                Different cookies have different lifespans:
              </p>
              <ul className="list-disc list-inside text-slate-400 space-y-2 ml-4">
                <li><strong>Session cookies:</strong> Deleted when you close your browser</li>
                <li><strong>Persistent cookies:</strong> Remain on your device for a set period or until you delete them</li>
                <li><strong>Authentication cookies:</strong> Typically last for 30 days</li>
                <li><strong>Analytics cookies:</strong> Typically last for 2 years</li>
              </ul>
            </section>

            <section className="mb-12">
              <h2 className="text-2xl font-bold mb-4 text-white">Your Rights</h2>
              <p className="text-slate-400 leading-relaxed mb-4">
                You have the right to:
              </p>
              <ul className="list-disc list-inside text-slate-400 space-y-2 ml-4">
                <li>Accept or reject non-essential cookies</li>
                <li>Withdraw consent at any time</li>
                <li>View and manage your cookie preferences</li>
                <li>Request information about cookies we use</li>
              </ul>
            </section>

            <section className="mb-12">
              <h2 className="text-2xl font-bold mb-4 text-white">Updates to This Policy</h2>
              <p className="text-slate-400 leading-relaxed mb-4">
                We may update this Cookie Policy from time to time to reflect changes in our practices or for other operational, legal, or regulatory reasons. We will notify you of any changes by updating the "Last updated" date.
              </p>
            </section>

            <section className="mb-12">
              <h2 className="text-2xl font-bold mb-4 text-white">Contact Us</h2>
              <p className="text-slate-400 leading-relaxed mb-4">
                If you have any questions about this Cookie Policy, please contact us at:
              </p>
              <div className="bg-card-dark border border-border-dark rounded-xl p-6">
                <p className="text-slate-400">
                  Email: prioritizeaihelp@prioritizeai.co.in<br />
                  Address: 123 Market Street, San Francisco, CA 94105
                </p>
              </div>
            </section>
          </div>
        </div>
      </main>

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
