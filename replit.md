# Exit from the Matrix - Community Platform

## Overview

Exit from the Matrix is a community-driven platform for collective decision-making and budget allocation. The application gamifies civic engagement through a points-based progression system, allowing users to earn influence through participation. Members can watch educational content, complete challenges, vote on community proposals, and track transparent treasury allocation.

The platform uses a subscription model where paid members gain voting rights, while free members can participate in learning and community activities. The system enforces democratic participation through quorum requirements and transparent voting processes.

## User Preferences

Preferred communication style: Simple, everyday language.

## Recent Changes

### Full Feature Update: Learning, Account, Admin Content (October 1, 2025)
- **Routing & Navigation**:
  - Added /community and /settings routes with placeholder pages
  - Added /account route for comprehensive profile management
  - Added /admin/content route for video upload management
  - Implemented proper 404 catch-all handling
- **Learning System**:
  - Created learning_modules and learning_progress tables
  - Fixed video player with proper async play() promise handling and user interaction guards
  - Added module unlocking based on level and completion tracking
  - Implemented points-on-watch system with completion endpoint
  - Added full CRUD API for learning modules (admin-only creation/deletion)
- **Account/Profile Page**:
  - Built comprehensive Account page with avatar upload functionality
  - Implemented level badge overlays on avatars (LVL 1-10 with gradient colors)
  - Added profile editing for display name
  - Integrated Supabase Storage for avatar uploads
  - Added referral code display and copy-to-clipboard functionality
  - Included language toggle (EN/LT) directly in Account page
  - Display points, level, and votes cast with visual badges
- **Admin Content Management**:
  - Created /admin/content page for video upload to Supabase Storage
  - Form includes: title, description, points, order index, required level, video file
  - Integrated with Supabase Storage for video hosting
  - Lists all learning modules with ability to delete
  - Admin-only access control
- **Supabase Storage Integration**:
  - Created comprehensive storage utilities in storage-utils.ts
  - Support for signed URLs for secure uploads/downloads
  - Avatar-specific helpers for user profile images
  - Video-specific helpers for training content
  - File validation for images (2MB limit, JPG/PNG/WebP) and videos (500MB, MP4/WebM)
- **Database Updates**:
  - Added learning_modules table (id, title, description, video_path, points_on_watch, order_index, is_active, requires_level)
  - Added learning_progress table (tracks user completion, progress percentage, points awarded)
  - Added avatar_url column to profiles table
  - Created indexes for optimal query performance
- **API Routes Added**:
  - GET /api/learning/modules - fetch modules or user progress
  - POST /api/learning/modules - create module (admin only)
  - DELETE /api/learning/modules/:id - delete module (admin only)
  - GET /api/learning/progress - get user's learning progress
  - POST /api/learning/complete/:moduleId - complete module and award points
  - PATCH /api/profile - update profile (displayName, avatarUrl only - no role changes)
- **Translations**:
  - Extended EN/LT translations for all new features
  - Added account, adminContent, community, settings, notFound sections
  - 70+ new translation keys covering all UI elements
- **Testing Helper**:
  - Created db/test-voting-access.sql for testing voting gate
  - Script to temporarily elevate user to level 6 with active subscription

**Security Notes**:
- Profile update endpoint explicitly prevents role changes
- Admin-only routes check user role before allowing access
- Supabase Storage integration requires proper bucket policies (see deployment notes)

**Known Issues/TODO**:
- Supabase Storage buckets (avatars, training-videos) need to be manually created
- RLS policies need to be configured for secure storage access
- Consider using server-issued signed upload URLs instead of client-side uploads for enhanced security
- Video player currently has both direct points API and completion endpoint (needs consolidation)

### Missions System + Dual Forums + Enhanced Voting Gate (October 1, 2025)
- **Missions System Backend** - Implemented complete mission workflow:
  - Database schema: missions, mission_bookings, mission_submissions tables
  - Point caps enforced: ≤100 points per mission, ≤500 points per user per week
  - Admin role serves as Admin-2 for mission creation and review
  - Booking system with maxBookings validation and duplicate prevention
  - Submission and review workflow with evidence tracking
  - Weekly point cap enforcement in reviewMissionSubmission method
- **Dual Forum System**:
  - General forum (Level 4+ can create threads, Level 2+ can comment)
  - Vote-specific discussion threads (automatically created with ballots)
  - Forum threads and posts tables with pinning, locking, and hiding capabilities
- **Enhanced Voting Gate**:
  - Changed from level-only to level >= 5 AND active subscription
  - Fixed subscriptionActive bug - getProfile now queries actual subscription status
  - Used LATERAL join to pick most recent subscription deterministically
- **Notification System**:
  - In-app notifications for level-ups, voting enabled, mission reviews, subscription activation
  - Notifications table with read/unread tracking
- **Database Constraints Added**:
  - Unique index on ballot_votes(ballot_id, voter_id) prevents double voting
  - Unique index on mission_bookings(mission_id, user_id) prevents double booking
  - Foreign key ballots.discussion_thread_id → forum_threads(id)
- **Schema Alignment**:
  - Aligned subscriptions schema (planEur, active, startedAt, expiresAt, provider)
  - Aligned ballotVotes schema (voterId, choice, visibility)
  - Updated storage queries to match corrected schema
- **Translations Extended**:
  - Added 60+ translation keys for missions, forums, and notifications
  - Full EN/LT support for new features

**Known Issues Requiring Further Work:**
1. Ballot creation flow needs review - route constructs data with proposedBy/status but schema uses proposals table
2. Profile source inconsistency - getProfile reads from app_profiles view while createProfile writes to profiles table
3. Weekly 500-point cap enforcement needs end-to-end testing to verify proper rejection when limit exceeded

### Bilingual Language Switching (October 1, 2025)
- Implemented comprehensive bilingual EN/LT translation system using centralized `client/src/lib/translations.ts`
- Created React Context-based language management system:
  - `LanguageContext` provider in `client/src/lib/languageContext.tsx` for app-wide language state
  - `useLanguage()` hook for components to access current language and translation function
  - `t()` function with nested key resolution and parameter interpolation support
  - localStorage persistence for language preference across sessions
- Added language toggle button in navbar (both guest and authenticated views):
  - EN/LT switcher with Languages icon
  - Unique data-testids for testing (button-language-toggle-guest, button-language-toggle-auth)
  - Real-time language switching across all components
- Translated core UI components:
  - Navbar with bilingual navigation items
  - Sidebar with localized menu, subscription status, and progress tracking
  - Auth pages (login/signup) with proper diacritics support (Ą, Č, Ę, Š, Ų, Ž, etc.)
  - Error pages (404)
- UTF-8 encoding properly supports all Lithuanian characters
- Organized translations into logical namespaces: app, nav, auth, passwordReset, dashboard, voting, treasury, subscription, profile, sidebar, common, errors, time
- All user-facing text available in both English and Lithuanian while preserving business logic unchanged

## System Architecture

### Frontend Architecture

**Technology Stack:**
- React 18 with TypeScript
- Vite as the build tool and development server
- Wouter for client-side routing
- TanStack Query (React Query) for server state management
- Shadcn UI component library built on Radix UI primitives
- Tailwind CSS with custom design tokens for styling

**Design Patterns:**
- Component-based architecture with shared UI components in `client/src/components/ui/`
- Custom hooks for cross-cutting concerns (authentication, toasts, mobile detection, language switching)
- Context providers for global state (AuthContext, LanguageContext)
- Path aliases configured for cleaner imports (`@/`, `@shared/`)

**Key Features:**
- Bilingual interface (EN/LT) with real-time language switching
- Dark theme with custom color system (matrix-inspired green primary color)
- Responsive design with mobile-first approach
- Toast notifications for user feedback
- Protected routes requiring authentication
- Role-based UI rendering (admin, moderator, user)

### Backend Architecture

**Technology Stack:**
- Node.js with Express.js
- TypeScript for type safety
- Drizzle ORM for database operations
- PostgreSQL/Neon database
- JWT-based authentication with bcrypt password hashing

**Design Patterns:**
- RESTful API architecture
- Middleware-based request processing
- Centralized storage layer abstraction (`server/storage.ts`)
- Separation of concerns (routes, auth, storage, vite setup)
- Raw SQL queries via pg Pool for complex operations alongside Drizzle ORM

**Authentication & Authorization:**
- JWT tokens stored in localStorage on client
- Bearer token authentication on API endpoints
- Password hashing with bcrypt (10 salt rounds)
- Role-based access control (user, moderator, admin, employee)
- Session secret configurable via environment variable

**Database Schema:**
- Users table with email-based authentication
- Profiles with points, levels, subscription status, referral codes
- Points ledger for tracking all point transactions
- Ballots system with configurable quorum and secret vote limits
- Ballot votes with public/secret visibility options
- Treasury transactions for financial transparency
- Subscriptions managed via Stripe integration
- Audit logs for system actions
- Moderation reports for content flagging
- Referrals system for growth tracking
- Employee KPIs for performance monitoring

### API Structure

**Authentication Routes:**
- POST `/api/auth/signup` - User registration with optional referral code
- POST `/api/auth/login` - Email/password authentication returning JWT

**Password Recovery:**
- Supabase Auth integration for password reset flow
- `/auth/forgot` - Email input page that sends reset link via `supabase.auth.resetPasswordForEmail()`
- `/auth/reset` - Password update page accessed via email link, uses `supabase.auth.updateUser()`
- Graceful handling of direct navigation (shows helpful message instead of infinite loading)
- All UI text in Lithuanian (default language)

**Profile Routes:**
- GET `/api/profile` - Fetch authenticated user's profile
- PATCH `/api/profile` - Update profile information

**Voting Routes:**
- GET `/api/ballots` - List all ballots with optional status filter
- POST `/api/ballots` - Create new ballot proposal (requires level)
- POST `/api/ballots/:id/vote` - Submit vote on ballot
- PATCH `/api/ballots/:id/approve` - Admin approval of pending proposals

**Treasury Routes:**
- GET `/api/treasury` - Fetch treasury balance and transactions
- POST `/api/treasury/transactions` - Record new transaction (admin)

**Moderation Routes:**
- GET `/api/moderation/reports` - List pending moderation reports
- POST `/api/moderation/report` - Submit content report
- POST `/api/moderation/hide` - Hide reported content (moderator)
- POST `/api/moderation/dismiss` - Dismiss report (moderator)

**Subscription Routes:**
- POST `/api/stripe/create-payment-intent` - Initialize Stripe payment
- POST `/api/stripe/webhook` - Handle Stripe webhook events

**Leaderboard Routes:**
- GET `/api/leaderboard` - Fetch top users by points

## External Dependencies

### Authentication
- **Supabase Auth**: Password reset and recovery flows
  - Client-side SDK (`@supabase/supabase-js`) for auth operations
  - Environment variables: `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`
  - Email-based password recovery with secure reset links
  - Session management for recovery flows

### Payment Processing
- **Stripe**: Payment processing for subscriptions
  - Server-side SDK for payment intents and webhook handling
  - Client-side SDK (`@stripe/stripe-js`, `@stripe/react-stripe-js`) for checkout UI
  - Webhook signature verification for security
  - Environment variables: `STRIPE_SECRET_KEY`, `VITE_STRIPE_PUBLIC_KEY`

### Database
- **PostgreSQL**: Primary data store (via Neon serverless or standard PostgreSQL)
  - Drizzle ORM for type-safe queries
  - pg Pool for direct SQL queries
  - SSL support for cloud databases (Supabase, Neon)
  - Connection via `DATABASE_URL` or individual PG environment variables
  - Migrations managed via drizzle-kit in `migrations/` directory

### Development Tools
- **Replit-specific plugins**: Runtime error overlay, cartographer, dev banner
- **Vite plugins**: React support, custom development middleware

### UI Component Libraries
- **Radix UI**: Headless accessible components (dialogs, dropdowns, tabs, etc.)
- **Lucide React**: Icon library
- **date-fns**: Date formatting and manipulation
- **vaul**: Drawer component
- **cmdk**: Command palette
- **embla-carousel-react**: Carousel functionality
- **react-day-picker**: Date picker component
- **input-otp**: OTP input component

### Form Handling
- **react-hook-form**: Form state management
- **@hookform/resolvers**: Form validation
- **zod**: Schema validation integrated with Drizzle

### Styling
- **Tailwind CSS**: Utility-first CSS framework
- **tailwindcss-animate**: Animation utilities
- **class-variance-authority**: Component variant management
- **clsx & tailwind-merge**: Conditional className utilities

### Build & Type Safety
- **TypeScript**: Static typing across frontend and backend
- **ESBuild**: Backend bundling for production
- **tsx**: TypeScript execution for development server