import React from 'react';
import { Logo } from '../constants';

export const TermsOfService: React.FC = () => {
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
              Terms of <span className="text-primary">Service</span>
            </h1>
            <p className="text-slate-400 text-lg">
              Last updated: December 20, 2025
            </p>
          </div>

          <div className="prose prose-invert max-w-none">
            <section className="mb-12">
              <h2 className="text-2xl font-bold mb-4 text-white">1. Acceptance of Terms</h2>
              <p className="text-slate-400 leading-relaxed mb-4">
                By accessing and using Prioritize ("the Service"), you accept and agree to be bound by the terms and provision of this agreement. If you do not agree to abide by the above, please do not use this service.
              </p>
            </section>

            <section className="mb-12">
              <h2 className="text-2xl font-bold mb-4 text-white">2. Description of Service</h2>
              <p className="text-slate-400 leading-relaxed mb-4">
                Prioritize is a product prioritization platform that helps teams make data-driven decisions about their product roadmaps. The service includes various prioritization frameworks, collaboration tools, and analytics features.
              </p>
            </section>

            <section className="mb-12">
              <h2 className="text-2xl font-bold mb-4 text-white">3. User Accounts</h2>
              <div className="space-y-4">
                <div>
                  <h3 className="text-xl font-semibold mb-2 text-white">3.1 Account Registration</h3>
                  <p className="text-slate-400 leading-relaxed">
                    To use certain features of the Service, you must register for an account. You agree to provide accurate, current, and complete information as prompted by the registration form.
                  </p>
                </div>
                <div>
                  <h3 className="text-xl font-semibold mb-2 text-white">3.2 Account Security</h3>
                  <p className="text-slate-400 leading-relaxed">
                    You are responsible for safeguarding the password that you use to access the Service and for any activities or actions under your password. You agree not to disclose your password to any third party.
                  </p>
                </div>
                <div>
                  <h3 className="text-xl font-semibold mb-2 text-white">3.3 Account Termination</h3>
                  <p className="text-slate-400 leading-relaxed">
                    Prioritize reserves the right to suspend or terminate your account at any time for any reason, including violation of these Terms.
                  </p>
                </div>
              </div>
            </section>

            <section className="mb-12">
              <h2 className="text-2xl font-bold mb-4 text-white">4. Privacy</h2>
              <p className="text-slate-400 leading-relaxed mb-4">
                Your privacy is important to us. Please review our Privacy Policy, which also governs your use of the Service, to understand our practices.
              </p>
            </section>

            <section className="mb-12">
              <h2 className="text-2xl font-bold mb-4 text-white">5. Intellectual Property Rights</h2>
              <div className="space-y-4">
                <div>
                  <h3 className="text-xl font-semibold mb-2 text-white">5.1 Content</h3>
                  <p className="text-slate-400 leading-relaxed">
                    The Service and its original content, features and functionality are and will remain the exclusive property of Prioritize and its licensors. The service is protected by copyright, trademark, and other laws.
                  </p>
                </div>
                <div>
                  <h3 className="text-xl font-semibold mb-2 text-white">5.2 User Content</h3>
                  <p className="text-slate-400 leading-relaxed">
                    You retain ownership of any content you submit to the Service. By submitting content, you grant us a worldwide, non-exclusive, royalty-free license to use, reproduce, and display such content in connection with the Service.
                  </p>
                </div>
              </div>
            </section>

            <section className="mb-12">
              <h2 className="text-2xl font-bold mb-4 text-white">6. Prohibited Uses</h2>
              <p className="text-slate-400 leading-relaxed mb-4">
                You may not use the Service for any illegal or unauthorized purpose. You agree not to use the Service to:
              </p>
              <ul className="list-disc list-inside text-slate-400 space-y-2 ml-4">
                <li>Violate any applicable laws or regulations</li>
                <li>Infringe upon or violate our intellectual property rights or the intellectual property rights of others</li>
                <li>Harass, abuse, insult, harm, defame, or discriminate</li>
                <li>Submit false or misleading information</li>
                <li>Upload viruses or other malicious code</li>
                <li>Spam, phish, pharm, pretext, spider, crawl, or scrape</li>
                <li>Interfere with or circumvent the security features of the Service</li>
              </ul>
            </section>

            <section className="mb-12">
              <h2 className="text-2xl font-bold mb-4 text-white">7. Service Availability</h2>
              <p className="text-slate-400 leading-relaxed mb-4">
                We strive to maintain the Service availability, but we do not guarantee that the Service will be available at all times. The Service may be subject to downtime for maintenance, updates, or other reasons.
              </p>
            </section>

            <section className="mb-12">
              <h2 className="text-2xl font-bold mb-4 text-white">8. Subscription Plans and Payments</h2>
              <div className="space-y-4">
                <div>
                  <h3 className="text-xl font-semibold mb-2 text-white">8.1 Subscription Plans</h3>
                  <p className="text-slate-400 leading-relaxed">
                    Prioritize offers various subscription plans with different features and pricing. You agree to pay all charges incurred under your account at the prices in effect when such charges are incurred.
                  </p>
                </div>
                <div>
                  <h3 className="text-xl font-semibold mb-2 text-white">8.2 Billing</h3>
                  <p className="text-slate-400 leading-relaxed">
                    You agree to provide current, complete, and accurate purchase and account information for all purchases made at our store. You agree to promptly update your account and other information.
                  </p>
                </div>
                <div>
                  <h3 className="text-xl font-semibold mb-2 text-white">8.3 Refunds</h3>
                  <p className="text-slate-400 leading-relaxed">
                    Refunds are handled on a case-by-case basis. Please contact our support team for refund requests.
                  </p>
                </div>
              </div>
            </section>

            <section className="mb-12">
              <h2 className="text-2xl font-bold mb-4 text-white">9. Termination</h2>
              <p className="text-slate-400 leading-relaxed mb-4">
                We may terminate or suspend your account and bar access to the service immediately, without prior notice or liability, under our sole discretion, for any reason whatsoever and without limitation.
              </p>
            </section>

            <section className="mb-12">
              <h2 className="text-2xl font-bold mb-4 text-white">10. Limitation of Liability</h2>
              <p className="text-slate-400 leading-relaxed mb-4">
                In no event shall Prioritize, its directors, employees, partners, agents, suppliers, or affiliates be liable for any indirect, incidental, special, consequential, or punitive damages, including without limitation, loss of profits, data, use, goodwill, or other intangible losses.
              </p>
            </section>

            <section className="mb-12">
              <h2 className="text-2xl font-bold mb-4 text-white">11. Governing Law</h2>
              <p className="text-slate-400 leading-relaxed mb-4">
                These Terms shall be interpreted and governed by the laws of the State of California, United States, without regard to its conflict of law provisions.
              </p>
            </section>

            <section className="mb-12">
              <h2 className="text-2xl font-bold mb-4 text-white">12. Changes to Terms</h2>
              <p className="text-slate-400 leading-relaxed mb-4">
                We reserve the right, at our sole discretion, to modify or replace these Terms at any time. If a revision is material, we will provide at least 30 days notice prior to any new terms taking effect.
              </p>
            </section>

            <section className="mb-12">
              <h2 className="text-2xl font-bold mb-4 text-white">13. Contact Information</h2>
              <p className="text-slate-400 leading-relaxed mb-4">
                If you have any questions about these Terms, please contact us at:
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
