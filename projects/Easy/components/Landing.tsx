import React from 'react';
import { Navbar } from './Navbar';
import { Hero } from './Hero';
import { Features } from './Features';
import { InteractiveDemo } from './InteractiveDemo';
import { Showcase } from './Showcase';
import { CTA } from './CTA';
import { Footer } from './Footer';

interface LandingProps {
  onGetStarted: () => void;
  onLogin: () => void;
  user: any;
}

export const Landing: React.FC<LandingProps> = ({ onGetStarted, onLogin, user }) => {
  return (
    <div className="min-h-screen flex flex-col scroll-smooth">
      <Navbar onGetStarted={onGetStarted} onLogin={onLogin} user={user} />
      <main className="flex-1">
        <Hero onGetStarted={onGetStarted} />
        <Features />
        <InteractiveDemo />
        <Showcase />
        <CTA onGetStarted={onGetStarted} />
      </main>
      <Footer />
    </div>
  );
};
