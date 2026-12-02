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

```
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
└── docs/
    ├── API.md               # API reference
    └── ERD.md               # Entity Relationship Diagram
```

---

## 🚀 Quick Start

### Prerequisites
- Node.js 18+
- PostgreSQL 14+
- npm or yarn

---

### 1. Clone & Install

```bash
git clone https://github.com/your-org/i-step.git
cd i-step

# Install backend dependencies
cd backend && npm install

# Install frontend dependencies
cd ../frontend && npm install
```

---

### 2. Setup PostgreSQL Database

```bash
# Create database
psql -U postgres -c "CREATE DATABASE istep_db;"

# Run schema
psql -U postgres -d istep_db -f ../database/schema.sql
```

---

### 3. Configure Backend Environment

```bash
cd backend
cp .env.example .env
```

Edit `.env`:
```env
NODE_ENV=development
PORT=5000
CLIENT_URL=http://localhost:3000

DB_HOST=localhost
DB_PORT=5432
DB_NAME=istep_db
DB_USER=postgres
DB_PASSWORD=your_password

JWT_SECRET=your-32-char-secret-here-change-this
JWT_REFRESH_SECRET=your-refresh-secret-change-this

SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=your@gmail.com
SMTP_PASS=your-app-password
```

---

### 4. Configure Frontend Environment

```bash
cd frontend
cat > .env << EOF
REACT_APP_API_URL=http://localhost:5000/api
REACT_APP_SOCKET_URL=http://localhost:5000
EOF
```

---

### 5. Start Development Servers

```bash
# Terminal 1: Start backend
cd backend
npm run dev

# Terminal 2: Start frontend
cd frontend
npm start
```

App runs at: **http://localhost:3000**
API runs at: **http://localhost:5000**

---

## 🔐 Default Demo Accounts

After running the schema + seed, use these accounts:

| Role | Email | Password |
|------|-------|----------|
| Admin | admin@istep.edu | password123 |
| Teacher | teacher@istep.edu | password123 |
| Student | student@istep.edu | password123 |

> Create these via the `/auth/register` endpoint or `psql` directly.

---

## 🌐 Deployment

### Option A: Railway (Easiest)

1. Push to GitHub
2. Connect repo to [Railway](https://railway.app)
3. Add PostgreSQL plugin
4. Set environment variables
5. Deploy both `backend` and `frontend` as separate services

### Option B: Docker Compose

```yaml
# docker-compose.yml
version: '3.8'
services:
  postgres:
    image: postgres:15-alpine
    environment:
      POSTGRES_DB: istep_db
      POSTGRES_USER: postgres
      POSTGRES_PASSWORD: password
    volumes:
      - ./database/schema.sql:/docker-entrypoint-initdb.d/schema.sql
    ports:
      - "5432:5432"

  backend:
    build: ./backend
    environment:
      NODE_ENV: production
      PORT: 5000
      DB_HOST: postgres
      DB_PORT: 5432
      DB_NAME: istep_db
      DB_USER: postgres
      DB_PASSWORD: password
      JWT_SECRET: your-production-secret-min-32-chars
      CLIENT_URL: http://localhost:3000
    ports:
      - "5000:5000"
    depends_on:
      - postgres

  frontend:
    build: ./frontend
    environment:
      REACT_APP_API_URL: http://localhost:5000/api
      REACT_APP_SOCKET_URL: http://localhost:5000
    ports:
      - "3000:80"
    depends_on:
      - backend
```

```bash
docker-compose up --build
```

### Option C: Manual VPS (Ubuntu)

```bash
# Install Node.js 18
curl -fsSL https://deb.nodesource.com/setup_18.x | sudo -E bash -
sudo apt-get install -y nodejs

# Install PostgreSQL
sudo apt install postgresql postgresql-contrib

# Install PM2 for process management
npm install -g pm2

# Build frontend
cd frontend && npm run build

# Serve frontend with nginx
sudo cp -r build/* /var/www/html/

# Start backend with PM2
cd ../backend
pm2 start src/server.js --name i-step-api
pm2 save && pm2 startup
```

---

## 🧪 Tech Stack

### Backend
- **Node.js + Express** — REST API server
- **Socket.IO** — Real-time quiz sessions and live chat
- **PostgreSQL** — Primary database with full schema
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

```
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
- Proper indexes on all foreign keys and search columns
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

- JWT access tokens (7d) + refresh tokens (30d)
- Passwords hashed with bcrypt (12 rounds)
- Helmet.js security headers
- CORS configured per environment
- Rate limiting on all API routes (100 req/15min)
- Input validation on all endpoints
- Role-based access control (Admin > Teacher > Student)
- SQL parameterized queries (no raw string concatenation)

---

## 📄 License

MIT License — free for educational and commercial use.

---

Built with ❤️ for modern education.
