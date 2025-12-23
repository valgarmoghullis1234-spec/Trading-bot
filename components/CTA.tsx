
import React from 'react';

interface CTAProps {
  onGetStarted: () => void;
}

export const CTA: React.FC<CTAProps> = ({ onGetStarted }) => {
  return (
    <section className="py-24">
      <div className="max-w-7xl mx-auto px-6">
        <div className="relative overflow-hidden rounded-3xl bg-primary px-8 py-20 text-center text-white md:px-16 md:py-24">
          {/* Pattern Overlay */}
          <div className="absolute inset-0 opacity-10 bg-[url('https://www.transparenttextures.com/patterns/cubes.png')]" />
          
          <div className="relative z-10 flex flex-col items-center gap-8">
            <h2 className="text-4xl md:text-6xl font-black tracking-tight max-w-3xl">
              Ready to build better products?
            </h2>
            <p className="text-xl text-blue-100/90 max-w-xl font-medium">
              Join 5,000+ product teams prioritizing with clarity today.
            </p>
            <button 
              onClick={onGetStarted}
              className="h-16 px-10 bg-white text-primary rounded-xl font-bold text-lg shadow-2xl hover:bg-blue-50 transition-all hover:scale-105 active:scale-95"
            >
              Get Started Free
            </button>
          </div>
        </div>
      </div>
    </section>
  );
};
