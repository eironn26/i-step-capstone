# 🎓 I-STEP — Interactive Student-Teacher Engagement Platform

A full-stack LMS inspired by **Kahoot**, **Google Classroom**, **Canvas**, and **Duolingo** — built for modern, engaging education.

---

## ✨ Features

| Feature | Description |
|---------|-------------|
| 🏫 **Classrooms** | Create/join classes via invite code, post announcements, share materials |
| 🎯 **Live Quizzes** | Real-time Kahoot-style quizzes with game PIN, timer, leaderboard |
| 📊 **Analytics** | Student progress, assignment tracking, attendance, performance charts |
| 🏆 **Gamification** | XP system, levels, streaks, achievement badges |
| 🎬 **Video Lessons** | Embedded videos with live chat, comments, progress tracking |
| 🛡️ **Admin Panel** | User management, platform analytics, role-based access |
| 🌙 **Dark Mode** | Full dark mode support across all pages |
| 📱 **Responsive** | Mobile-first design, works on all screen sizes |

---

## 🗂️ Project Structure

```text
i-step/
├── backend/
│   ├── src/
│   │   ├── config/          # DB, JWT config
│   │   ├── controllers/     # Business logic
│   │   ├── middleware/      # Auth, error handling
│   │   ├── models/          # DB queries
│   │   ├── routes/          # API route definitions
│   │   ├── services/        # Shared services
│   │   └── server.js        # Express + Socket.IO entry
│   ├── .env.example
│   └── package.json
│
├── frontend/
│   ├── src/
│   │   ├── components/      # Reusable UI components
│   │   │   ├── auth/
│   │   │   ├── classroom/
│   │   │   ├── gamification/
│   │   │   └── shared/
│   │   ├── context/         # Zustand state stores
│   │   ├── pages/           # Route-level pages
│   │   │   ├── auth/
│   │   │   ├── dashboard/
│   │   │   ├── classroom/
│   │   │   ├── quiz/
│   │   │   ├── gamification/
│   │   │   └── admin/
│   │   ├── services/        # Axios API layer
│   │   ├── styles/          # Global CSS
│   │   └── App.tsx          # Router setup
│   └── package.json
│
├── database/
│   └── schema.sql           # Full PostgreSQL schema
│
├── docs/
│   ├── API.md               # API reference
│   └── ERD.md               # Entity Relationship Diagram
```

---

## 🚀 Quick Start

### Prerequisites
- Node.js 18+
- PostgreSQL 14+
- npm or yarn

### 1. Clone & Install

```bash
git clone https://github.com/eironn26/i-step-capstone.git
cd i-step-capstone

# Install backend dependencies
cd backend && npm install

# Install frontend dependencies
cd ../frontend && npm install
```

### 2. Setup PostgreSQL Database

```bash
# Create database
psql -U postgres -c "CREATE DATABASE istep_db;"

# Run schema
psql -U postgres -d istep_db -f ../database/schema.sql
```

### 3. Configure Backend Environment

```bash
cd backend
cp .env.example .env
```

Edit `.env` and provide your own local configuration:

```env
NODE_ENV=development
PORT=5000
CLIENT_URL=http://localhost:3000

DB_HOST=localhost
DB_PORT=5432
DB_NAME=istep_db
DB_USER=postgres
DB_PASSWORD=your_local_database_password

JWT_SECRET=your-unique-secret-at-least-32-characters
JWT_REFRESH_SECRET=your-unique-refresh-secret

SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=your-email@example.com
SMTP_PASS=your-email-app-password
```

**Important:** Never upload your actual `.env` file, passwords, API keys, or authentication secrets to GitHub.

### 4. Configure Frontend Environment

Configure the frontend environment variables according to your local setup:

```env
REACT_APP_API_URL=http://localhost:5000/api
REACT_APP_SOCKET_URL=http://localhost:5000
```

### 5. Start Development Servers

```bash
# Terminal 1: Start backend
cd backend
npm run dev

# Terminal 2: Start frontend
cd frontend
npm start
```

- Frontend: https://i-step-rho.vercel.app
- Backend API: https://i-step-backend.onrender.com

---

## 🌐 Deployment

The application supports separate frontend and backend deployments.

### Deployment Configuration

1. Push the project to GitHub.
2. Connect the repository to your chosen hosting provider.
3. Configure the PostgreSQL database.
4. Set the required environment variables through the hosting provider's dashboard.
5. Deploy the frontend and backend services.
6. Verify API connectivity and application functionality.

**Security Note:** Use unique production credentials and secrets. Never use development passwords or commit environment files containing sensitive information.

---

## 🧪 Tech Stack

### Backend
- **Node.js + Express** — REST API server
- **Socket.IO** — Real-time quiz sessions and live chat
- **PostgreSQL** — Primary database
- **JWT** — Access + refresh token authentication
- **bcryptjs** — Password hashing
- **Helmet + CORS** — Security middleware
- **express-rate-limit** — Rate limiting

### Frontend
- **React 18 + TypeScript** — Component-based UI
- **Tailwind CSS** — Utility-first styling
- **Zustand** — Lightweight global state management
- **Axios** — HTTP client with interceptors
- **React Router v6** — Client-side routing
- **Recharts** — Analytics charts
- **Socket.IO Client** — Real-time communication
- **react-hot-toast** — Notifications

---

## 📐 Architecture

```text
Browser ──────► React SPA (Port 3000)
                    │
                    │ REST API calls
                    ▼
               Express API (Port 5000)
               ├── JWT Auth Middleware
               ├── RBAC Middleware
               ├── Controllers
               └── pg Pool ──► PostgreSQL (Port 5432)

               Socket.IO (Port 5000)
               ├── Quiz Rooms
               └── Live Chat Rooms
```

---

## 🗄️ Database

- Full schema: `database/schema.sql`
- ERD diagram: `docs/ERD.md`
- 22 tables covering all platform features
- UUID primary keys throughout
- Proper indexes on foreign keys and search columns
- Auto-updating `updated_at` triggers

---

## 📝 Gamification System

| Action | XP Reward |
|--------|-----------|
| Quiz completed | +50 XP |
| Assignment submitted | +75 XP |
| Video lesson watched | +25 XP |
| Daily login streak | +10 XP/day |
| Badge earned | +50–1000 XP |
| Perfect quiz score | +200 XP bonus |

**Levels** scale exponentially from Level 1 (0 XP) to Level 20+ (25,000+ XP).

---

## 🔒 Security Practices

- JWT access and refresh token authentication
- Password hashing using bcrypt
- Helmet.js security headers
- CORS configured per environment
- Rate limiting on API routes
- Input validation
- Role-based access control (Admin, Teacher, Student)
- SQL parameterized queries

---

## 📄 License

MIT License — free for educational and commercial use, subject to the terms of the MIT License.

---

**Built with ❤️ for modern education.**
