import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Logo } from '../constants';
import { subscribeToNewsletter } from '../lib/auth';

export const Blog: React.FC = () => {
  const [selectedCategory, setSelectedCategory] = useState("All");
  const [email, setEmail] = useState("");
  const [isSubscribing, setIsSubscribing] = useState(false);
  const [subscribed, setSubscribed] = useState(false);
  const [visiblePosts, setVisiblePosts] = useState(6);

  const blogPosts = [
    {
      id: 1,
      title: "The Ultimate Guide to RICE Scoring",
      excerpt: "Learn how to implement RICE scoring framework to prioritize your product features effectively.",
      author: "Atul Jain",
      date: "Jan 15, 2026",
      readTime: "8 min read",
      category: "Prioritization",
      image: "📊"
    },
    {
      id: 2,
      title: "How to Align Your Team on Product Priorities",
      excerpt: "Building consensus and ensuring everyone is working towards the same goals is crucial for product success.",
      author: "Atul Jain",
      date: "Jan 10, 2026",
      readTime: "6 min read",
      category: "Team Management",
      image: "👥"
    },
    {
      id: 3,
      title: "Common Prioritization Mistakes to Avoid",
      excerpt: "Learn from these common prioritization pitfalls and how to avoid them in your product development process.",
      author: "Atul Jain",
      date: "Jan 5, 2026",
      readTime: "7 min read",
      category: "Best Practices",
      image: "⚠️"
    },
    {
      id: 4,
      title: "Data-Driven Product Decisions: A Complete Guide",
      excerpt: "Transform your product prioritization process with data-driven decision making.",
      author: "Atul Jain",
      date: "Dec 30, 2025",
      readTime: "9 min read",
      category: "Analytics",
      image: "📈"
    },
    {
      id: 5,
      title: "Building a Product Roadmap That Actually Works",
      excerpt: "Learn how to create a product roadmap that aligns your team and communicates strategy effectively.",
      author: "Atul Jain",
      date: "Dec 25, 2025",
      readTime: "8 min read",
      category: "Roadmapping",
      image: "🗺️"
    },
    {
      id: 6,
      title: "User Feedback: How to Collect and Use It",
      excerpt: "Best practices for gathering user feedback and incorporating it into your prioritization process.",
      author: "Atul Jain",
      date: "Dec 20, 2025",
      readTime: "6 min read",
      category: "User Research",
      image: "💬"
    },
    {
      id: 7,
      title: "Product Metrics That Actually Matter",
      excerpt: "Discover the key performance indicators that drive product success and how to track them effectively.",
      author: "Atul Jain",
      date: "Dec 15, 2025",
      readTime: "7 min read",
      category: "Analytics",
      image: "📊"
    },
    {
      id: 8,
      title: "Agile Prioritization Techniques",
      excerpt: "Master agile methodologies for effective feature prioritization in fast-paced development environments.",
      author: "Atul Jain",
      date: "Dec 10, 2025",
      readTime: "8 min read",
      category: "Best Practices",
      image: "🚀"
    },
    {
      id: 9,
      title: "Customer Development Strategies",
      excerpt: "Learn how to validate ideas and build products that customers actually want through systematic customer development.",
      author: "Atul Jain",
      date: "Dec 5, 2025",
      readTime: "6 min read",
      category: "User Research",
      image: "🎯"
    },
    {
      id: 10,
      title: "Stakeholder Management for Product Managers",
      excerpt: "Navigate complex stakeholder relationships and build consensus for your product decisions.",
      author: "Atul Jain",
      date: "Nov 30, 2025",
      readTime: "7 min read",
      category: "Team Management",
      image: "🤝"
    },
    {
      id: 11,
      title: "Feature Flagging and Progressive Rollouts",
      excerpt: "Implement feature flags safely and roll out new features progressively to minimize risk.",
      author: "Atul Jain",
      date: "Nov 25, 2025",
      readTime: "5 min read",
      category: "Best Practices",
      image: "🚩"
    },
    {
      id: 12,
      title: "Product-Led Growth Strategies",
      excerpt: "Build products that sell themselves through user experience and viral growth mechanisms.",
      author: "Atul Jain",
      date: "Nov 20, 2025",
      readTime: "9 min read",
      category: "Roadmapping",
      image: "📈"
    }
  ];

  const categories = ["All", "Prioritization", "Team Management", "Best Practices", "Analytics", "Roadmapping", "User Research"];

  const filteredPosts = selectedCategory === "All" 
    ? blogPosts 
    : blogPosts.filter(post => post.category === selectedCategory);

  const handleCategoryClick = (category: string) => {
    setSelectedCategory(category);
    setVisiblePosts(6); // Reset to show only 6 posts when category changes
  };

  const handleArticleClick = (postId: number) => {
    // Create article URLs for local blog pages and open in new tab
    const articleUrls = {
      1: "/blog/rice-scoring-guide",
      2: "/blog/team-alignment-priorities",
      3: "/blog/common-mistakes",
      4: "/blog/data-driven-decisions",
      5: "/blog/product-roadmap",
      6: "/blog/user-feedback",
      7: "/blog/product-metrics",
      8: "/blog/agile-prioritization",
      9: "/blog/customer-development",
      10: "/blog/stakeholder-management",
      11: "/blog/feature-flagging",
      12: "/blog/product-led-growth"
    };
    
    const articleUrl = articleUrls[postId as keyof typeof articleUrls];
    if (articleUrl) {
      window.open(articleUrl, '_blank');
    }
  };

  const handleSubscribe = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email) return;
    
    setIsSubscribing(true);
    
    try {
      await subscribeToNewsletter(email);
      setSubscribed(true);
      setEmail("");
    } catch (err) {
      console.error('Newsletter subscription error:', err);
      // You could show an error message here
    } finally {
      setIsSubscribing(false);
    }
  };

  const handleTopicClick = (topic: string) => {
    // Convert topic name to category name and filter
    const topicToCategoryMap: { [key: string]: string } = {
      "RICE Framework": "Prioritization",
      "Product Analytics": "Analytics", 
      "Team Alignment": "Team Management",
      "Roadmapping": "Roadmapping"
    };
    
    const category = topicToCategoryMap[topic];
    if (category) {
      setSelectedCategory(category);
      setVisiblePosts(6); // Reset to show only 6 posts when topic is clicked
      
      // Smooth scroll to articles section
      setTimeout(() => {
        const articlesSection = document.getElementById('blog-posts-section');
        if (articlesSection) {
          articlesSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      }, 100);
    }
  };

  const handleLoadMore = () => {
    setVisiblePosts(prev => Math.min(prev + 6, filteredPosts.length));
  };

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
                  onClick={() => handleCategoryClick(category)}
                  className={`px-4 py-2 rounded-lg font-medium transition-colors cursor-pointer ${
                    selectedCategory === category 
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
      <section id="blog-posts-section" className="py-20 border-t border-border-dark">
        <div className="max-w-7xl mx-auto px-6">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
            {filteredPosts.slice(0, visiblePosts).map(post => (
              <article 
                key={post.id} 
                onClick={() => handleArticleClick(post.id)}
                className="bg-card-dark border border-border-dark rounded-xl overflow-hidden hover:border-primary/50 transition-colors group cursor-pointer"
              >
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
          {visiblePosts < filteredPosts.length && (
            <div className="text-center mt-12">
              <button 
                onClick={handleLoadMore}
                className="px-8 py-3 bg-card-dark border border-border-dark hover:bg-card-dark text-white rounded-xl font-medium transition-all hover:border-primary/50"
              >
                Load More Articles
              </button>
            </div>
          )}
        </div>
      </section>

      {/* Newsletter Section */}
      <section className="py-20 border-t border-border-dark">
        <div className="max-w-4xl mx-auto px-6 text-center">
          <h2 className="text-3xl md:text-4xl font-bold mb-4">Stay Updated</h2>
          <p className="text-xl text-slate-400 mb-8">
            Get the latest product management insights delivered to your inbox.
          </p>
          
          {subscribed ? (
            <div className="bg-emerald-500/10 border border-emerald-500/20 rounded-xl p-6 text-center">
              <div className="w-16 h-16 bg-emerald-500/20 rounded-full flex items-center justify-center mx-auto mb-4">
                <svg className="w-8 h-8 text-emerald-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 13l4 4L19 7" />
                </svg>
              </div>
              <h3 className="text-xl font-bold mb-2">Successfully subscribed!</h3>
              <p className="text-slate-400">Thank you for subscribing to our newsletter.</p>
            </div>
          ) : (
            <form onSubmit={handleSubscribe} className="flex flex-col sm:flex-row gap-4 max-w-md mx-auto">
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Enter your email"
                required
                className="flex-1 px-4 py-3 bg-background-dark border border-border-dark rounded-lg focus:outline-none focus:border-primary transition-colors"
              />
              <button 
                type="submit"
                disabled={isSubscribing}
                className="px-6 py-3 bg-primary hover:bg-primary/90 text-white rounded-lg font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {isSubscribing ? 'Subscribing...' : 'Subscribe'}
              </button>
            </form>
          )}
          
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
            <div 
              onClick={() => handleTopicClick("RICE Framework")}
              className="bg-card-dark border border-border-dark rounded-xl p-6 text-center hover:border-primary/50 transition-colors cursor-pointer"
            >
              <div className="text-3xl mb-3">🎯</div>
              <h3 className="font-bold mb-2">RICE Framework</h3>
              <p className="text-slate-400 text-sm">1 article</p>
            </div>
            <div 
              onClick={() => handleTopicClick("Product Analytics")}
              className="bg-card-dark border border-border-dark rounded-xl p-6 text-center hover:border-primary/50 transition-colors cursor-pointer"
            >
              <div className="text-3xl mb-3">📊</div>
              <h3 className="font-bold mb-2">Product Analytics</h3>
              <p className="text-slate-400 text-sm">2 articles</p>
            </div>
            <div 
              onClick={() => handleTopicClick("Team Alignment")}
              className="bg-card-dark border border-border-dark rounded-xl p-6 text-center hover:border-primary/50 transition-colors cursor-pointer"
            >
              <div className="text-3xl mb-3">👥</div>
              <h3 className="font-bold mb-2">Team Alignment</h3>
              <p className="text-slate-400 text-sm">2 articles</p>
            </div>
            <div 
              onClick={() => handleTopicClick("Roadmapping")}
              className="bg-card-dark border border-border-dark rounded-xl p-6 text-center hover:border-primary/50 transition-colors cursor-pointer"
            >
              <div className="text-3xl mb-3">🗺️</div>
              <h3 className="font-bold mb-2">Roadmapping</h3>
              <p className="text-slate-400 text-sm">2 articles</p>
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
