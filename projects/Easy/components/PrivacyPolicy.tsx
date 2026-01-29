import React from 'react';
import { Logo } from '../constants';

export const PrivacyPolicy: React.FC = () => {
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
              Privacy <span className="text-primary">Policy</span>
            </h1>
            <p className="text-slate-400 text-lg">
              Last updated: December 20, 2025
            </p>
          </div>

          <div className="prose prose-invert max-w-none">
            <section className="mb-12">
              <h2 className="text-2xl font-bold mb-4 text-white">Introduction</h2>
              <p className="text-slate-400 leading-relaxed mb-4">
                At Prioritize, we are committed to protecting your privacy. This Privacy Policy explains how we collect, use, disclose, and safeguard your information when you visit our website and use our services.
              </p>
            </section>

            <section className="mb-12">
              <h2 className="text-2xl font-bold mb-4 text-white">Information We Collect</h2>
              <div className="space-y-4">
                <div>
                  <h3 className="text-xl font-semibold mb-2 text-white">Personal Information</h3>
                  <p className="text-slate-400 leading-relaxed">
                    When you register for an account, we collect personal information including your name, email address, and other details you provide.
                  </p>
                </div>
                <div>
                  <h3 className="text-xl font-semibold mb-2 text-white">Usage Data</h3>
                  <p className="text-slate-400 leading-relaxed">
                    We collect information about how you use our service, including features accessed, time spent, and interactions with other users.
                  </p>
                </div>
                <div>
                  <h3 className="text-xl font-semibold mb-2 text-white">Technical Data</h3>
                  <p className="text-slate-400 leading-relaxed">
                    We automatically collect technical information about your device, browser, and IP address to ensure optimal service performance.
                  </p>
                </div>
                <div>
                  <h3 className="text-xl font-semibold mb-2 text-white">Cookies</h3>
                  <p className="text-slate-400 leading-relaxed">
                    We use cookies and similar tracking technologies to enhance your experience and analyze service usage.
                  </p>
                </div>
              </div>
            </section>

            <section className="mb-12">
              <h2 className="text-2xl font-bold mb-4 text-white">How We Use Your Information</h2>
              <p className="text-slate-400 leading-relaxed mb-4">
                We use your information to:
              </p>
              <ul className="list-disc list-inside text-slate-400 space-y-2 ml-4">
                <li>Provide, maintain, and improve our services</li>
                <li>Process transactions and send related information</li>
                <li>Send technical notices and support messages</li>
                <li>Respond to your comments, questions, and requests</li>
                <li>Monitor and analyze trends and usage</li>
                <li>Detect, investigate, and prevent security incidents</li>
                <li>Comply with legal obligations</li>
              </ul>
            </section>

            <section className="mb-12">
              <h2 className="text-2xl font-bold mb-4 text-white">Information Sharing</h2>
              <p className="text-slate-400 leading-relaxed mb-4">
                We do not sell, trade, or otherwise transfer your personal information to third parties without your consent, except as described in this policy:
              </p>
              <div className="space-y-4">
                <div>
                  <h3 className="text-xl font-semibold mb-2 text-white">Service Providers</h3>
                  <p className="text-slate-400 leading-relaxed">
                    We may share information with third-party service providers who perform services on our behalf, such as hosting, analytics, and customer support.
                  </p>
                </div>
                <div>
                  <h3 className="text-xl font-semibold mb-2 text-white">Business Transfers</h3>
                  <p className="text-slate-400 leading-relaxed">
                    If we are involved in a merger, acquisition, or sale of assets, your information may be transferred as part of the transaction.
                  </p>
                </div>
                <div>
                  <h3 className="text-xl font-semibold mb-2 text-white">Legal Requirements</h3>
                  <p className="text-slate-400 leading-relaxed">
                    We may disclose your information if required by law or in good faith belief that such action is necessary to comply with legal obligations.
                  </p>
                </div>
              </div>
            </section>

            <section className="mb-12">
              <h2 className="text-2xl font-bold mb-4 text-white">Data Security</h2>
              <p className="text-slate-400 leading-relaxed mb-4">
                We implement appropriate technical and organizational measures to protect your personal information against unauthorized access, alteration, disclosure, or destruction. These include:
              </p>
              <ul className="list-disc list-inside text-slate-400 space-y-2 ml-4">
                <li>SSL/TLS encryption for data transmission</li>
                <li>Regular security assessments and updates</li>
                <li>Access controls and authentication systems</li>
                <li>Employee training on data protection</li>
                <li>Secure data storage and backup systems</li>
              </ul>
            </section>

            <section className="mb-12">
              <h2 className="text-2xl font-bold mb-4 text-white">Data Retention</h2>
              <p className="text-slate-400 leading-relaxed mb-4">
                We retain your personal information only as long as necessary to provide the services and fulfill the purposes outlined in this policy, unless a longer retention period is required or permitted by law.
              </p>
            </section>

            <section className="mb-12">
              <h2 className="text-2xl font-bold mb-4 text-white">Your Rights</h2>
              <p className="text-slate-400 leading-relaxed mb-4">
                Depending on your location, you may have the following rights regarding your personal information:
              </p>
              <ul className="list-disc list-inside text-slate-400 space-y-2 ml-4">
                <li>Access to your personal information</li>
                <li>Correction of inaccurate information</li>
                <li>Deletion of your personal information</li>
                <li>Restriction of processing</li>
                <li>Data portability</li>
                <li>Objection to processing</li>
              </ul>
            </section>

            <section className="mb-12">
              <h2 className="text-2xl font-bold mb-4 text-white">International Data Transfers</h2>
              <p className="text-slate-400 leading-relaxed mb-4">
                Your information may be transferred to and processed in countries other than your own. We ensure appropriate safeguards are in place for such transfers in accordance with applicable data protection laws.
              </p>
            </section>

            <section className="mb-12">
              <h2 className="text-2xl font-bold mb-4 text-white">Children's Privacy</h2>
              <p className="text-slate-400 leading-relaxed mb-4">
                Our service is not intended for children under 13 years of age. We do not knowingly collect personal information from children under 13. If you become aware that a child has provided us with personal information, please contact us.
              </p>
            </section>

            <section className="mb-12">
              <h2 className="text-2xl font-bold mb-4 text-white">Changes to This Policy</h2>
              <p className="text-slate-400 leading-relaxed mb-4">
                We may update this Privacy Policy from time to time. We will notify you of any changes by posting the new Privacy Policy on this page and updating the "Last updated" date.
              </p>
            </section>

            <section className="mb-12">
              <h2 className="text-2xl font-bold mb-4 text-white">Contact Us</h2>
              <p className="text-slate-400 leading-relaxed mb-4">
                If you have any questions about this Privacy Policy, please contact us at:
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
