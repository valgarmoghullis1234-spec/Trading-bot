import React from 'react';
import { Logo } from '../constants';

export const Security: React.FC = () => {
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
              Security & <span className="text-primary">Trust</span>
            </h1>
            <p className="text-slate-400 text-lg">
              Last updated: December 20, 2025
            </p>
            <p className="text-slate-400 text-lg">
              Your data security is our top priority. Learn how we protect your information.
            </p>
          </div>

          <div className="prose prose-invert max-w-none">
            <section className="mb-12">
              <h2 className="text-2xl font-bold mb-4 text-white">Our Security Commitment</h2>
              <p className="text-slate-400 leading-relaxed mb-4">
                At Prioritize, we are committed to maintaining the highest standards of security to protect your data and ensure the integrity of our platform. We implement industry-leading security measures and continuously monitor and improve our security posture.
              </p>
            </section>

            <section className="mb-12">
              <h2 className="text-2xl font-bold mb-4 text-white">Data Protection</h2>
              <div className="space-y-6">
                <div>
                  <h3 className="text-xl font-semibold mb-2 text-white">Encryption</h3>
                  <p className="text-slate-400 leading-relaxed mb-2">
                    All data transmitted between your browser and our servers is encrypted using TLS 1.3 or higher. Data at rest is encrypted using AES-256 encryption.
                  </p>
                  <ul className="list-disc list-inside text-slate-400 space-y-1 ml-4">
                    <li>SSL/TLS encryption for all data in transit</li>
                    <li>AES-256 encryption for data at rest</li>
                    <li>End-to-end encryption for sensitive communications</li>
                  </ul>
                </div>

                <div>
                  <h3 className="text-xl font-semibold mb-2 text-white">Data Storage</h3>
                  <p className="text-slate-400 leading-relaxed mb-2">
                    We use secure, redundant data storage solutions with regular backups to ensure data availability and integrity.
                  </p>
                  <ul className="list-disc list-inside text-slate-400 space-y-1 ml-4">
                    <li>Secure cloud infrastructure with multiple availability zones</li>
                    <li>Automated daily backups with point-in-time recovery</li>
                    <li>Geographically distributed data centers</li>
                  </ul>
                </div>
              </div>
            </section>

            <section className="mb-12">
              <h2 className="text-2xl font-bold mb-4 text-white">Access Control</h2>
              <div className="space-y-6">
                <div>
                  <h3 className="text-xl font-semibold mb-2 text-white">Authentication</h3>
                  <p className="text-slate-400 leading-relaxed mb-2">
                    We implement strong authentication mechanisms to ensure only authorized users can access your data.
                  </p>
                  <ul className="list-disc list-inside text-slate-400 space-y-1 ml-4">
                    <li>Multi-factor authentication (MFA) support</li>
                    <li>OAuth 2.0 and OpenID Connect integration</li>
                    <li>Session management with automatic timeout</li>
                    <li>Password strength requirements</li>
                  </ul>
                </div>

                <div>
                  <h3 className="text-xl font-semibold mb-2 text-white">Authorization</h3>
                  <p className="text-slate-400 leading-relaxed mb-2">
                    Role-based access control ensures users can only access the data and features they need.
                  </p>
                  <ul className="list-disc list-inside text-slate-400 space-y-1 ml-4">
                    <li>Granular permission system</li>
                    <li>Role-based access control (RBAC)</li>
                    <li>Project-level access restrictions</li>
                    <li>Audit logging for all access attempts</li>
                  </ul>
                </div>
              </div>
            </section>

            <section className="mb-12">
              <h2 className="text-2xl font-bold mb-4 text-white">Infrastructure Security</h2>
              <div className="space-y-6">
                <div>
                  <h3 className="text-xl font-semibold mb-2 text-white">Network Security</h3>
                  <p className="text-slate-400 leading-relaxed mb-2">
                    Our infrastructure is protected by multiple layers of network security controls.
                  </p>
                  <ul className="list-disc list-inside text-slate-400 space-y-1 ml-4">
                    <li>Web Application Firewall (WAF)</li>
                    <li>DDoS protection and mitigation</li>
                    <li>Intrusion detection and prevention systems</li>
                    <li>Network segmentation and isolation</li>
                  </ul>
                </div>

                <div>
                  <h3 className="text-xl font-semibold mb-2 text-white">Server Security</h3>
                  <p className="text-slate-400 leading-relaxed mb-2">
                    Our servers are hardened and regularly updated to protect against vulnerabilities.
                  </p>
                  <ul className="list-disc list-inside text-slate-400 space-y-1 ml-4">
                    <li>Regular security patches and updates</li>
                    <li>Vulnerability scanning and penetration testing</li>
                    <li>Secure server configurations</li>
                    <li>Container security and isolation</li>
                  </ul>
                </div>
              </div>
            </section>

            <section className="mb-12">
              <h2 className="text-2xl font-bold mb-4 text-white">Monitoring & Response</h2>
              <div className="space-y-6">
                <div>
                  <h3 className="text-xl font-semibold mb-2 text-white">24/7 Monitoring</h3>
                  <p className="text-slate-400 leading-relaxed mb-2">
                    We continuously monitor our systems for security threats and unusual activity.
                  </p>
                  <ul className="list-disc list-inside text-slate-400 space-y-1 ml-4">
                    <li>Real-time security monitoring</li>
                    <li>Automated threat detection</li>
                    <li>Security information and event management (SIEM)</li>
                    <li>Performance and availability monitoring</li>
                  </ul>
                </div>

                <div>
                  <h3 className="text-xl font-semibold mb-2 text-white">Incident Response</h3>
                  <p className="text-slate-400 leading-relaxed mb-2">
                    We have a comprehensive incident response plan to quickly address security incidents.
                  </p>
                  <ul className="list-disc list-inside text-slate-400 space-y-1 ml-4">
                    <li>Dedicated security response team</li>
                    <li>24/7 incident response capabilities</li>
                    <li>Regular incident response drills</li>
                    <li>Clear communication protocols</li>
                  </ul>
                </div>
              </div>
            </section>

            <section className="mb-12">
              <h2 className="text-2xl font-bold mb-4 text-white">Compliance & Certifications</h2>
              <p className="text-slate-400 leading-relaxed mb-4">
                We adhere to industry standards and regulations to ensure your data is handled responsibly.
              </p>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="bg-card-dark border border-border-dark rounded-xl p-6">
                  <h3 className="font-semibold mb-2">GDPR Compliance</h3>
                  <p className="text-slate-400 text-sm">
                    Fully compliant with EU General Data Protection Regulation requirements.
                  </p>
                </div>
                <div className="bg-card-dark border border-border-dark rounded-xl p-6">
                  <h3 className="font-semibold mb-2">CCPA Compliance</h3>
                  <p className="text-slate-400 text-sm">
                    Compliant with California Consumer Privacy Act requirements.
                  </p>
                </div>
                <div className="bg-card-dark border border-border-dark rounded-xl p-6">
                  <h3 className="font-semibold mb-2">SOC 2 Type II</h3>
                  <p className="text-slate-400 text-sm">
                    Undergoing SOC 2 Type II certification for security controls.
                  </p>
                </div>
                <div className="bg-card-dark border border-border-dark rounded-xl p-6">
                  <h3 className="font-semibold mb-2">ISO 27001</h3>
                  <p className="text-slate-400 text-sm">
                    Implementing ISO 27001 information security management standards.
                  </p>
                </div>
              </div>
            </section>

            <section className="mb-12">
              <h2 className="text-2xl font-bold mb-4 text-white">Third-Party Security</h2>
              <p className="text-slate-400 leading-relaxed mb-4">
                We carefully vet and monitor all third-party services and vendors to ensure they meet our security standards.
              </p>
              <ul className="list-disc list-inside text-slate-400 space-y-2 ml-4">
                <li>Regular security assessments of third-party vendors</li>
                <li>Data processing agreements (DPAs) with all vendors</li>
                <li>Vendor risk management program</li>
                <li>Continuous monitoring of third-party security posture</li>
              </ul>
            </section>

            <section className="mb-12">
              <h2 className="text-2xl font-bold mb-4 text-white">Security Best Practices</h2>
              <p className="text-slate-400 leading-relaxed mb-4">
                We recommend following these security best practices to keep your account secure:
              </p>
              <ul className="list-disc list-inside text-slate-400 space-y-2 ml-4">
                <li>Use strong, unique passwords for your account</li>
                <li>Enable multi-factor authentication (MFA)</li>
                <li>Regularly review your account permissions</li>
                <li>Keep your browser and software updated</li>
                <li>Be cautious of phishing attempts</li>
                <li>Use secure networks when accessing sensitive data</li>
              </ul>
            </section>

            <section className="mb-12">
              <h2 className="text-2xl font-bold mb-4 text-white">Vulnerability Disclosure</h2>
              <p className="text-slate-400 leading-relaxed mb-4">
                We take security seriously and welcome responsible disclosure of any potential vulnerabilities.
              </p>
              <div className="bg-card-dark border border-border-dark rounded-xl p-6">
                <h3 className="font-semibold mb-2">Report a Vulnerability</h3>
                <p className="text-slate-400 mb-4">
                  If you discover a security vulnerability, please report it to us at:
                </p>
                <p className="text-slate-400">
                  Email: security@prioritize.app<br />
                  We will respond within 48 hours and work with you to address the issue.
                </p>
              </div>
            </section>

            <section className="mb-12">
              <h2 className="text-2xl font-bold mb-4 text-white">Contact Security Team</h2>
              <p className="text-slate-400 leading-relaxed mb-4">
                If you have any security concerns or questions, please contact our security team:
              </p>
              <div className="bg-card-dark border border-border-dark rounded-xl p-6">
                <p className="text-slate-400">
                  Email: prioritizeaihelp@prioritizeai.co.in<br />
                  PGP Key: Available upon request<br />
                  Response Time: Within 24 hours for security issues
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
