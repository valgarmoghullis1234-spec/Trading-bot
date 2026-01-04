# 🚀 Prioritize App - Product Management & Prioritization Tool

A modern React application for product management with dynamic prioritization models, built with TypeScript, Supabase, and Tailwind CSS.

## ✨ Features

### 🎯 Core Functionality
- **User Authentication**: Secure login/signup with Supabase Auth
- **Project Management**: Create, edit, and delete projects
- **Dynamic Prioritization**: Support for multiple prioritization models (RICE, ICE, etc.)
- **Item Management**: Create and prioritize project items with scoring
- **Real-time Updates**: Live data synchronization with Supabase

### 🛠️ Technical Features
- **TypeScript**: Full type safety and better development experience
- **React 19**: Latest React with hooks and modern patterns
- **Supabase**: Backend-as-a-Service with PostgreSQL, Auth, and Real-time
- **Tailwind CSS**: Modern utility-first CSS framework
- **Vite**: Fast development and build tool
- **Row Level Security**: Secure data access with RLS policies

## 🚀 Quick Start

### Prerequisites
- Node.js 18+ 
- npm or yarn
- Supabase account

### Installation

1. **Clone the repository**
```bash
git clone https://github.com/valgarmoghullis1234-spec/New-App.git
cd New-App
```

2. **Install dependencies**
```bash
npm install
```

3. **Set up Supabase**
   - Create a new project at [supabase.com](https://supabase.com)
   - Run the SQL scripts in the `supabase/` directory
   - Update your environment variables in `lib/supabase_admin.ts`

4. **Start development server**
```bash
npm run dev
```

5. **Open your browser**
Navigate to `http://localhost:3000`

## 📁 Project Structure

```
├── components/          # React components
│   ├── Auth.tsx        # Authentication components
│   ├── Dashboard.tsx   # Main dashboard
│   ├── Projects.tsx    # Project management
│   └── ProjectDetail.tsx # Project details and items
├── contexts/           # React contexts
│   └── AuthContext.tsx # Authentication context
├── lib/                # Utility libraries
│   ├── auth.ts         # Authentication functions
│   ├── projects.ts     # Project CRUD operations
│   └── supabase_admin.ts # Supabase client configuration
├── supabase/           # Database schemas and migrations
└── serve.cjs           # Production server
```

## 🔧 Configuration

### Supabase Setup

1. **Create Supabase Project**
   - Go to [supabase.com/dashboard](https://supabase.com/dashboard)
   - Create a new project
   - Note your project URL and API keys

2. **Run Database Migrations**
   Execute the SQL files in order:
   ```sql
   -- Run in Supabase SQL Editor
   -- 1. supabase/schema.sql
   -- 2. supabase/projects_schema.sql
   -- 3. supabase/project_items_schema.sql
   -- 4. supabase/onboarding_schema.sql
   -- 5. fix_rls_policies.sql
   ```

3. **Update Environment Variables**
   Edit `lib/supabase_admin.ts`:
   ```typescript
   const supabaseUrl = 'https://your-project.supabase.co';
   const supabaseAnonKey = 'your-anon-key';
   const serviceRoleKey = 'your-service-role-key';
   ```

## 🎯 Usage

### Authentication
- **Sign Up**: Create a new account
- **Login**: Sign in with existing credentials
- **Onboarding**: Complete initial setup

### Project Management
1. **Create Project**: Fill in project details
2. **Set Prioritization Model**: Choose RICE, ICE, or custom
3. **Add Items**: Create project items with scoring
4. **View Results**: See prioritized item lists

### Prioritization Models
- **RICE**: Reach × Impact × Confidence ÷ Effort
- **ICE**: Impact + Confidence + Ease
- **Custom**: Define your own scoring formula

## 🛠️ Development

### Available Scripts

```bash
# Development
npm run dev          # Start development server
npm run build        # Build for production
npm run preview      # Preview production build

# Deployment
npm run start        # Start production server
npm run deploy       # Build and deploy locally
```

## 🔒 Security

### Row Level Security (RLS)
- **Projects**: Users can only access their own projects
- **Project Items**: Users can only access items in their projects
- **Admin Operations**: Service role key bypasses RLS for specific operations

### Authentication
- **JWT Tokens**: Secure session management
- **Email Verification**: Optional email confirmation
- **Password Security**: Hashed passwords with Supabase Auth

## 🚀 Deployment

### Local Deployment
```bash
npm run deploy
# Serves at http://localhost:3000
```

### Production Deployment

#### Vercel (Recommended)
```bash
npm install -g vercel
vercel --prod
```

#### Netlify
```bash
npm install -g netlify-cli
npm run build
netlify deploy --prod --dir=dist
```

## 🐛 Troubleshooting

### Common Issues

#### "Invalid API key" Error
- Check your Supabase URL and keys in `lib/supabase_admin.ts`
- Ensure the service role key is correct
- Verify your Supabase project is active

#### "RLS Policy Violation" Error
- Run the RLS policy fixes in `fix_rls_policies.sql`
- Check that policies are enabled on tables
- Verify user authentication is working

#### Authentication Issues
- Check browser console for auth errors
- Ensure email confirmation is disabled if needed
- Verify Supabase Auth configuration

---

**Built with ❤️ using modern web technologies**
