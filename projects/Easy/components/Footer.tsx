
import React from 'react';
import { Link } from 'react-router-dom';
import { Logo } from '../constants';

export const Footer: React.FC = () => {
  return (
    <footer className="py-16 border-t border-border-dark bg-background-dark/50">
      <div className="max-w-7xl mx-auto px-6">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-12">
          {/* Brand Section */}
          <div className="col-span-1 md:col-span-1">
            <div className="flex items-center gap-2 mb-4">
              <Logo />
              <span className="text-2xl font-bold tracking-tight">Prioritize</span>
            </div>
            <p className="text-slate-500 text-sm mb-6">
              Making product strategy clear, data-driven, and collaborative for teams everywhere.
            </p>
            <div className="flex items-center gap-4">
              <a href="https://linkedin.com" target="_blank" rel="noopener noreferrer" className="w-10 h-10 bg-slate-800 rounded-full flex items-center justify-center hover:bg-primary transition-colors">
                <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M19 0h-14c-2.761 0-5 2.239-5 5v14c0 2.761 2.239 5 5 5h14c2.762 0 5-2.239 5-5v-14c0-2.761-2.238-5-5-5zm-11 19h-3v-11h3v11zm-1.5-12.268c-.966 0-1.75-.79-1.75-1.764s.784-1.764 1.75-1.764 1.75.79 1.75 1.764-.783 1.764-1.75 1.764zm13.5 12.268h-3v-5.604c0-3.368-4-3.113-4 0v5.604h-3v-11h3v1.765c1.396-2.586 7-2.777 7 2.476v6.759z"/>
                </svg>
              </a>
            </div>
          </div>

          {/* Product Links */}
          <div>
            <h3 className="text-white uppercase tracking-widest text-xs font-bold mb-4">Product</h3>
            <ul className="space-y-3">
              <li><Link to="/features" className="text-slate-400 hover:text-primary transition-colors">Features</Link></li>
              <li><Link to="/#demo" className="text-slate-400 hover:text-primary transition-colors">Roadmap</Link></li>
            </ul>
          </div>

          {/* Company Links */}
          <div>
            <h3 className="text-white uppercase tracking-widest text-xs font-bold mb-4">Company</h3>
            <ul className="space-y-3">
              <li><Link to="/about" className="text-slate-400 hover:text-primary transition-colors">About Us</Link></li>
              <li><Link to="/careers" className="text-slate-400 hover:text-primary transition-colors">Careers</Link></li>
              <li><Link to="/blog" className="text-slate-400 hover:text-primary transition-colors">Blog</Link></li>
              <li><Link to="/contact" className="text-slate-400 hover:text-primary transition-colors">Contact</Link></li>
            </ul>
          </div>

          {/* Legal Links */}
          <div>
            <h3 className="text-white uppercase tracking-widest text-xs font-bold mb-4">Legal</h3>
            <ul className="space-y-3">
              <li><Link to="/terms" className="text-slate-400 hover:text-primary transition-colors">Terms of Service</Link></li>
              <li><Link to="/privacy" className="text-slate-400 hover:text-primary transition-colors">Privacy Policy</Link></li>
              <li><Link to="/cookies" className="text-slate-400 hover:text-primary transition-colors">Cookie Policy</Link></li>
              <li><Link to="/security" className="text-slate-400 hover:text-primary transition-colors">Security</Link></li>
            </ul>
          </div>
        </div>

        {/* Bottom Bar */}
        <div className="mt-12 pt-8 border-t border-border-dark flex flex-col md:flex-row justify-between items-center gap-4">
          <p className="text-slate-500 text-sm">
            © 2025 Prioritize App. All rights reserved.
          </p>
          <div className="flex items-center gap-6 text-sm text-slate-500">
            <span>Made with ❤️ for product teams</span>
          </div>
        </div>
      </div>
    </footer>
  );
};
