import React from 'react';
import { Logo } from '../constants';

export const Blog: React.FC = () => {
  const blogPosts = [
    {
      id: 1,
      title: "The Ultimate Guide to RICE Scoring",
      excerpt: "Learn how to implement RICE scoring framework to prioritize your product features effectively.",
      author: "Sarah Chen",
      date: "Dec 15, 2024",
      readTime: "8 min read",
      category: "Prioritization",
      image: "📊"
    },
    {
      id: 2,
      title: "How to Align Your Team on Product Priorities",
      excerpt: "Strategies for getting stakeholder buy-in and team alignment on your product roadmap.",
      author: "Michael Rodriguez",
      date: "Dec 10, 2024",
      readTime: "6 min read",
      category: "Team Management",
      image: "👥"
    },
    {
      id: 3,
      title: "Common Prioritization Mistakes to Avoid",
      excerpt: "Learn from these common pitfalls that product teams make when prioritizing features.",
      author: "Emily Johnson",
      date: "Dec 5, 2024",
      readTime: "5 min read",
      category: "Best Practices",
      image: "⚠️"
    },
    {
      id: 4,
      title: "Data-Driven Product Decisions: A Complete Guide",
      excerpt: "How to use data and analytics to make better product prioritization decisions.",
      author: "Sarah Chen",
      date: "Nov 28, 2024",
      readTime: "10 min read",
      category: "Analytics",
      image: "📈"
    },
    {
      id: 5,
      title: "Building a Product Roadmap That Actually Works",
      excerpt: "Step-by-step guide to creating and maintaining an effective product roadmap.",
      author: "Michael Rodriguez",
      date: "Nov 20, 2024",
      readTime: "7 min read",
      category: "Roadmapping",
      image: "🗺️"
    },
    {
      id: 6,
      title: "User Feedback: How to Collect and Use It",
      excerpt: "Best practices for gathering user feedback and incorporating it into your prioritization process.",
      author: "Emily Johnson",
      date: "Nov 15, 2024",
      readTime: "6 min read",
      category: "User Research",
      image: "💬"
    }
  ];

  const categories = ["All", "Prioritization", "Team Management", "Best Practices", "Analytics", "Roadmapping", "User Research"];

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
              <a href="/blog" className="text-primary font-medium">Blog</a>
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
              Product <span className="text-primary drop-shadow-[0_0_15px_rgba(19,91,236,0.3)]">Blog</span>
            </h1>
            <p className="text-xl text-slate-400 leading-relaxed mb-8">
              Insights, tips, and best practices for product managers and teams.
            </p>
            <div className="flex flex-wrap gap-2 justify-center">
              {categories.map(category => (
                <button
                  key={category}
                  className={`px-4 py-2 rounded-lg font-medium transition-colors ${
                    category === "All" 
                      ? "bg-primary text-white" 
                      : "bg-card-dark border border-border-dark text-slate-400 hover:text-primary hover:border-primary/50"
                  }`}
                >
                  {category}
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Blog Posts Grid */}
      <section className="py-20 border-t border-border-dark">
        <div className="max-w-7xl mx-auto px-6">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
            {blogPosts.map(post => (
              <article key={post.id} className="bg-card-dark border border-border-dark rounded-xl overflow-hidden hover:border-primary/50 transition-colors group cursor-pointer">
                <div className="p-8">
                  <div className="flex items-center gap-4 mb-4">
                    <span className="text-3xl">{post.image}</span>
                    <span className="px-3 py-1 bg-primary/10 text-primary rounded-full text-xs font-medium">
                      {post.category}
                    </span>
                  </div>
                  <h3 className="text-xl font-bold mb-3 group-hover:text-primary transition-colors">
                    {post.title}
                  </h3>
                  <p className="text-slate-400 mb-6 line-clamp-3">
                    {post.excerpt}
                  </p>
                  <div className="flex items-center justify-between text-sm text-slate-500">
                    <div className="flex items-center gap-2">
                      <div className="w-6 h-6 bg-slate-700 rounded-full"></div>
                      <span>{post.author}</span>
                    </div>
                    <div className="flex items-center gap-4">
                      <span>{post.date}</span>
                      <span>•</span>
                      <span>{post.readTime}</span>
                    </div>
                  </div>
                </div>
              </article>
            ))}
          </div>

          {/* Load More Button */}
          <div className="text-center mt-12">
            <button className="px-8 py-3 bg-card-dark border border-border-dark hover:bg-card-dark text-white rounded-xl font-medium transition-all hover:border-primary/50">
              Load More Articles
            </button>
          </div>
        </div>
      </section>

      {/* Newsletter Section */}
      <section className="py-20 border-t border-border-dark">
        <div className="max-w-4xl mx-auto px-6 text-center">
          <h2 className="text-3xl md:text-4xl font-bold mb-4">Stay Updated</h2>
          <p className="text-xl text-slate-400 mb-8">
            Get the latest product management insights delivered to your inbox.
          </p>
          <div className="flex flex-col sm:flex-row gap-4 max-w-md mx-auto">
            <input
              type="email"
              placeholder="Enter your email"
              className="flex-1 px-4 py-3 bg-background-dark border border-border-dark rounded-lg focus:outline-none focus:border-primary transition-colors"
            />
            <button className="px-6 py-3 bg-primary hover:bg-primary/90 text-white rounded-lg font-medium transition-colors">
              Subscribe
            </button>
          </div>
          <p className="text-slate-500 text-sm mt-4">
            No spam. Unsubscribe anytime.
          </p>
        </div>
      </section>

      {/* Featured Topics */}
      <section className="py-20 border-t border-border-dark">
        <div className="max-w-7xl mx-auto px-6">
          <div className="text-center mb-16">
            <h2 className="text-3xl md:text-4xl font-bold mb-4">Popular Topics</h2>
            <p className="text-slate-400 text-lg">Explore our most-read content</p>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
            <div className="bg-card-dark border border-border-dark rounded-xl p-6 text-center hover:border-primary/50 transition-colors cursor-pointer">
              <div className="text-3xl mb-3">🎯</div>
              <h3 className="font-bold mb-2">RICE Framework</h3>
              <p className="text-slate-400 text-sm">12 articles</p>
            </div>
            <div className="bg-card-dark border border-border-dark rounded-xl p-6 text-center hover:border-primary/50 transition-colors cursor-pointer">
              <div className="text-3xl mb-3">📊</div>
              <h3 className="font-bold mb-2">Product Analytics</h3>
              <p className="text-slate-400 text-sm">8 articles</p>
            </div>
            <div className="bg-card-dark border border-border-dark rounded-xl p-6 text-center hover:border-primary/50 transition-colors cursor-pointer">
              <div className="text-3xl mb-3">👥</div>
              <h3 className="font-bold mb-2">Team Alignment</h3>
              <p className="text-slate-400 text-sm">6 articles</p>
            </div>
            <div className="bg-card-dark border border-border-dark rounded-xl p-6 text-center hover:border-primary/50 transition-colors cursor-pointer">
              <div className="text-3xl mb-3">🗺️</div>
              <h3 className="font-bold mb-2">Roadmapping</h3>
              <p className="text-slate-400 text-sm">10 articles</p>
            </div>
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
