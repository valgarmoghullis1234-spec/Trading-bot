
import React from 'react';

const PLANS = [
  {
    name: 'Starter',
    price: '$0',
    desc: 'For solo founders & small side projects.',
    features: ['Up to 5 Projects', 'Basic RICE Scoring', 'Personal Workspace', 'Email Support'],
    cta: 'Get Started',
    popular: false
  },
  {
    name: 'Pro',
    price: '$49',
    desc: 'For growing teams and active products.',
    features: ['Unlimited Projects', 'Team Voting', 'Priority Support', 'Custom Scoring Frameworks', 'Jira Integration'],
    cta: 'Start 14-day Trial',
    popular: true
  },
  {
    name: 'Enterprise',
    price: 'Custom',
    desc: 'For large organizations needing scale.',
    features: ['SSO & Security', 'Dedicated Manager', 'Advanced Analytics', 'Audit Logs', 'Custom API Access'],
    cta: 'Contact Sales',
    popular: false
  }
];

export const Pricing: React.FC = () => {
  return (
    <section id="pricing" className="py-24 bg-background-dark">
      <div className="max-w-7xl mx-auto px-6">
        <div className="text-center mb-16">
          <h2 className="text-4xl font-black mb-4">Simple, Transparent Pricing</h2>
          <p className="text-slate-400">Scale your prioritization process as your product grows.</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          {PLANS.map((plan, i) => (
            <div 
              key={i} 
              className={`relative flex flex-col p-8 rounded-3xl border transition-all duration-300 hover:-translate-y-2 ${
                plan.popular 
                ? 'bg-primary border-primary shadow-[0_20px_50px_rgba(19,91,236,0.3)]' 
                : 'bg-card-dark border-border-dark'
              }`}
            >
              {plan.popular && (
                <span className="absolute -top-4 left-1/2 -translate-x-1/2 bg-white text-primary text-[10px] font-black uppercase tracking-widest px-4 py-1.5 rounded-full shadow-xl">
                  Most Popular
                </span>
              )}

              <div className="mb-8">
                <h3 className="text-xl font-bold mb-2">{plan.name}</h3>
                <div className="flex items-baseline gap-1 mb-4">
                  <span className="text-4xl font-black">{plan.price}</span>
                  {plan.price !== 'Custom' && <span className="text-sm opacity-60">/mo</span>}
                </div>
                <p className={`text-sm ${plan.popular ? 'text-blue-50' : 'text-slate-400'}`}>
                  {plan.desc}
                </p>
              </div>

              <div className="flex-1 space-y-4 mb-10">
                {plan.features.map((feat, j) => (
                  <div key={j} className="flex items-center gap-3 text-sm">
                    <span className={`material-symbols-outlined text-lg ${plan.popular ? 'text-white' : 'text-primary'}`}>
                      check_circle
                    </span>
                    <span className={plan.popular ? 'text-blue-50' : 'text-slate-300'}>{feat}</span>
                  </div>
                ))}
              </div>

              <button className={`w-full py-4 rounded-xl font-bold transition-all ${
                plan.popular 
                ? 'bg-white text-primary hover:bg-blue-50 shadow-xl' 
                : 'bg-background-dark text-white border border-border-dark hover:border-slate-500'
              }`}>
                {plan.cta}
              </button>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};
