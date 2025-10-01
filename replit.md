# Exit from the Matrix - Community Platform

## Overview

Exit from the Matrix is a community-driven platform designed for collective decision-making and transparent budget allocation. It aims to gamify civic engagement through a points-based progression system, enabling users to earn influence by participating in educational content, challenges, and community proposals. The platform features a subscription model where paid members have voting rights, while free members can engage in learning and community activities. It emphasizes democratic participation through quorum requirements and transparent voting.

## User Preferences

Preferred communication style: Simple, everyday language.

## System Architecture

### Frontend Architecture

**Technology Stack:**
- React 18 with TypeScript
- Vite
- Wouter for routing
- TanStack Query for server state management
- Shadcn UI (built on Radix UI)
- Tailwind CSS

**Design Patterns:**
- Component-based architecture
- Custom hooks for common functionalities (authentication, toasts, mobile detection, language switching)
- Context APIs for global state management (AuthContext, LanguageContext)
- Path aliases for modular imports

**Key Features:**
- Bilingual interface (EN/LT) with real-time switching
- Dark theme with a matrix-inspired color scheme
- Responsive and mobile-first design
- Toast notifications for user feedback
- Protected routes and role-based UI rendering (admin, moderator, user)

### Backend Architecture

**Technology Stack:**
- Node.js with Express.js
- TypeScript
- Drizzle ORM
- PostgreSQL/Neon database
- JWT-based authentication with bcrypt

**Design Patterns:**
- RESTful API architecture
- Middleware for request processing
- Centralized storage layer abstraction
- Separation of concerns (routes, auth, storage)

**Authentication & Authorization:**
- JWT tokens for authentication, stored client-side
- Bearer token authentication for API endpoints
- Bcrypt for password hashing (10 salt rounds)
- Role-based access control (user, moderator, admin, employee)
- Session secret configured via environment variables

**Database Schema Highlights:**
- Users, Profiles (points, levels, subscriptions, referrals)
- Points Ledger, Ballots (quorum, secret vote limits), Ballot Votes
- Treasury Transactions, Subscriptions (Stripe integration)
- Audit Logs, Moderation Reports, Referrals, Employee KPIs
- Learning Modules and Learning Progress
- Missions, Mission Bookings, Mission Submissions
- Forum Threads and Posts
- Notifications

### API Structure

**Key API Categories:**
- **Authentication:** Signup, Login, Password Recovery (via Supabase Auth integration)
- **Profile:** Fetch and update user profiles
- **Voting:** List ballots, create proposals, submit votes, approve proposals (admin)
- **Treasury:** Fetch balance, record transactions (admin)
- **Moderation:** List reports, submit reports, hide content (moderator), dismiss reports (moderator)
- **Subscription:** Stripe payment initiation and webhook handling
- **Leaderboard:** Fetch top users
- **Learning:** Fetch modules, create/delete modules (admin), track progress, complete modules
- **Missions:** Create, book, submit, and review missions
- **Forum:** Create threads, add comments

## External Dependencies

### Authentication
- **Supabase Auth**: Password reset and recovery flows, client-side SDK for auth operations.

### Payment Processing
- **Stripe**: Payment processing for subscriptions, server-side SDK for intents and webhooks, client-side SDK for UI.

### Database
- **PostgreSQL**: Primary data store (via Neon or standard PostgreSQL), Drizzle ORM, pg Pool for direct SQL queries.

### UI Component Libraries
- **Radix UI**: Headless accessible components.
- **Lucide React**: Icon library.
- **date-fns**: Date manipulation.
- **vaul**: Drawer component.
- **cmdk**: Command palette.
- **embla-carousel-react**: Carousel functionality.
- **react-day-picker**: Date picker.
- **input-otp**: OTP input component.

### Form Handling
- **react-hook-form**: Form state management.
- **@hookform/resolvers**: Form validation.
- **zod**: Schema validation.

### Styling
- **Tailwind CSS**: Utility-first CSS framework.
- **tailwindcss-animate**: Animation utilities.
- **class-variance-authority**: Component variant management.
- **clsx & tailwind-merge**: Conditional className utilities.

### Build & Type Safety
- **TypeScript**: Static typing.
- **ESBuild**: Backend bundling.
- **tsx**: TypeScript execution for development.