# Nest.js + Supabase + React + Tailwind TEMPLATE

This repository serves as a boilerplate/template for building full-stack applications using Nest.js for the backend, Supabase for database and authentication, React with TypeScript for the frontend, and Tailwind CSS for styling. It includes essential configurations, folder structures, and scripts to help you (and me) get started a new project quickly.

---

## Tech Stack

### Frontend

- **Framework**: React 18+ with TypeScript
- **State Management**: Redux Toolkit <!-- TODO: to be added soon  -->
- **Routing**: React Router
- **Styling**: Tailwind CSS
- **Build Tool**: Vite

### Backend

- **Framework**: Nest.js with TypeScript
- **Database**: Supabase (PostgreSQL)
- **Authentication**: Supabase Auth with Google OAuth2
- **Environment Configuration**: `@nestjs/config` with Joi validation

### APIs

- **Some API**
- **Some API**

---

## Project Structure

```bash
/Root
  /frontend          # React + Vite frontend
  /backend           # Nest.js backend
  /common            # Shared TypeScript types (supabase.types.d.ts)
  .github            # GitHub configuration
  .env.development   # Root-level environment variables
```

---

## Getting Started

### Prerequisites

- **Node.js** (v16+)
- **npm** or **yarn**
- **Supabase Account**

### Installation

1. Clone the repository:

   ```bash
   git clone https://github.com/Ermegilius/nest-supabase-react-tailwind-TEMPLATE.git
   cd nest-supabase-react-tailwind-TEMPLATE
   ```

2. Install dependencies:

   ```bash
   npm install
   ```

3. Set up environment variables:
   - Copy `.env.example` to `.env.development` and fill in the required values.

4. Start the development servers:

   ```bash
   npm run dev
   ```

   This will start both the backend and frontend servers in development mode concurrently.

---

## Scripts

### Root-Level Scripts

- **Start Development**: `npm run dev`
- **Build**: `npm run build`
- **Lint**: `npm run lint`
- **Clean**: `npm run clean:all`

### Frontend Scripts

- **Start Frontend**: `npm run start:frontend`
- **Build Frontend**: `npm run build:frontend`
- **Lint Frontend**: `npm run lint:frontend`

### Backend Scripts

- **Start Backend**: `npm run start:backend:dev`
- **Build Backend**: `npm run build:backend`
- **Lint Backend**: `npm run lint:backend`

---

## Environment Variables

### Required Variables

| Variable                    | Description                        |
| --------------------------- | ---------------------------------- |
| NODE_ENV                    | Environment mode (`development`)   |
| PORT                        | Backend server port                |
| SUPABASE_PROJECT_ID         | Supabase project ID                |
| SUPABASE_DB_PASSWORD        | Supabase database password         |
| SUPABASE_URL                | Supabase project URL               |
| SUPABASE_PUBLISHABLE_KEY    | Supabase public API key            |
| SUPABASE_SECRET_KEY_DEFAULT | Supabase secret API key (backend)  |
| VITE_SUPABASE_URL           | Supabase URL for frontend          |
| VITE_API_URL                | Backend API URL for frontend proxy |

Refer to `.env.example` for a complete list of environment variables.

---

## Folder Structure

### Frontend

- **`src/components`**: Reusable UI components (e.g., `Auth`, `Navigation`, `Footer`)
- **`src/context`**: React Context providers (e.g., `AuthContext`, `ThemeContext`)
- **`src/hooks`**: Custom React hooks (e.g., `useAuth`, `useTheme`)
- **`src/pages`**: Page components (e.g., `LoginPage`, `LandingPage`)
- **`src/router`**: Route configuration
- **`src/api`**: API services and Axios configuration
- **`src/supabase`**: Supabase client setup

### Backend

- **`src/modules`**: Nest.js modules (e.g., `app`, `supabase`, `test-data`)
- **`src/common`**: Shared utilities and types
- **`src/main.ts`**: Application bootstrap file

### Common

- **`common/supabase.types.d.ts`**: Shared Supabase types for frontend and backend. Must stay
  declaration-only — a regular `.ts` here nests the backend build output. Regenerate with
  `npm run generate:types`.

---
