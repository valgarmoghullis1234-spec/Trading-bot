
import React from 'react';
import { Logo } from '../constants';

export const Footer: React.FC = () => {
  return (
    <footer className="py-16 border-t border-border-dark bg-background-dark/50">
      <div className="max-w-7xl mx-auto px-6 flex flex-col md:flex-row justify-between items-start md:items-center gap-12">
        <div className="flex flex-col gap-4">
          <div className="flex items-center gap-2">
            <Logo />
            <span className="text-2xl font-bold tracking-tight">Prioritize</span>
          </div>
          <p className="text-slate-500 text-sm max-w-xs">
            Making product strategy clear, data-driven, and collaborative for teams everywhere.
          </p>
          <p className="text-slate-500 text-xs font-medium">
            © 2024 Prioritize App. All rights reserved.
          </p>
        </div>

        <div className="flex flex-wrap gap-x-12 gap-y-6 text-sm font-semibold text-slate-400">
          <div className="flex flex-col gap-4">
            <span className="text-white uppercase tracking-widest text-[10px]">Product</span>
            <a href="#" className="hover:text-primary transition-colors">Features</a>
            <a href="#" className="hover:text-primary transition-colors">Roadmap</a>
          </div>
          <div className="flex flex-col gap-4">
             <span className="text-white uppercase tracking-widest text-[10px]">Company</span>
            <a href="#" className="hover:text-primary transition-colors">About Us</a>
            <a href="#" className="hover:text-primary transition-colors">Careers</a>
            <a href="#" className="hover:text-primary transition-colors">Blog</a>
          </div>
          <div className="flex flex-col gap-4">
             <span className="text-white uppercase tracking-widest text-[10px]">Support</span>
            <a href="#" className="hover:text-primary transition-colors">Terms of Service</a>
            <a href="#" className="hover:text-primary transition-colors">Privacy Policy</a>
            <div className="flex gap-4 pt-2">
               <a href="#" className="hover:text-white transition-colors">Twitter</a>
               <a href="#" className="hover:text-white transition-colors">LinkedIn</a>
            </div>
          </div>
        </div>
      </div>
    </footer>
  );
};
