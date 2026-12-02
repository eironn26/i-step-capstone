# I-STEP API Documentation

Base URL: `http://localhost:5000/api`

All protected routes require: `Authorization: Bearer <accessToken>`

---

## AUTH

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| POST | `/auth/register` | ❌ | Register new user |
| POST | `/auth/login` | ❌ | Login |
| POST | `/auth/refresh` | ❌ | Refresh access token |
| POST | `/auth/forgot-password` | ❌ | Request password reset |
| POST | `/auth/reset-password` | ❌ | Reset password with token |
| GET | `/auth/me` | ✅ | Get current user profile |
| PUT | `/auth/profile` | ✅ | Update profile |

### POST /auth/register
```json
{
  "email": "john@example.com",
  "password": "password123",
  "firstName": "John",
  "lastName": "Doe",
  "username": "johndoe",
  "role": "student"
}
```

### POST /auth/login
```json
{ "email": "john@example.com", "password": "password123" }
```

---

## CLASSROOMS

| Method | Endpoint | Auth | Role | Description |
|--------|----------|------|------|-------------|
| GET | `/classrooms` | ✅ | All | Get my classrooms |
| POST | `/classrooms` | ✅ | Teacher/Admin | Create classroom |
| GET | `/classrooms/:id` | ✅ | Member | Get classroom detail |
| POST | `/classrooms/join` | ✅ | Student | Join via invite code |
| GET | `/classrooms/:id/announcements` | ✅ | Member | List announcements |
| POST | `/classrooms/:id/announcements` | ✅ | Teacher | Post announcement |
| GET | `/classrooms/:id/materials` | ✅ | Member | List materials |
| GET | `/classrooms/:id/quizzes` | ✅ | Member | List quizzes |
| GET | `/classrooms/:id/analytics` | ✅ | Teacher | Classroom analytics |

### POST /classrooms
```json
{
  "name": "Mathematics 101",
  "description": "Algebra and Geometry",
  "subject": "Mathematics",
  "gradeLevel": "Grade 10",
  "colorTheme": "#4F46E5"
}
```

### POST /classrooms/join
```json
{ "inviteCode": "ABCD1234" }
```

---

## QUIZZES

| Method | Endpoint | Auth | Role | Description |
|--------|----------|------|------|-------------|
| POST | `/quizzes` | ✅ | Teacher | Create quiz |
| GET | `/quizzes/:id` | ✅ | All | Get quiz + questions |
| POST | `/quizzes/:id/questions` | ✅ | Teacher | Add question |
| POST | `/quizzes/:id/launch` | ✅ | Teacher | Launch live session |
| POST | `/quizzes/join` | ✅ | Student | Join via game PIN |
| POST | `/quizzes/sessions/:id/answer` | ✅ | Student | Submit answer |
| GET | `/quizzes/sessions/:id/leaderboard` | ✅ | All | Get leaderboard |

### POST /quizzes/:id/questions
```json
{
  "questionText": "What is 2 + 2?",
  "questionType": "multiple_choice",
  "timeLimit": 30,
  "points": 100,
  "options": [
    { "text": "3", "isCorrect": false },
    { "text": "4", "isCorrect": true },
    { "text": "5", "isCorrect": false },
    { "text": "6", "isCorrect": false }
  ]
}
```

---

## DASHBOARD

| Method | Endpoint | Auth | Role | Description |
|--------|----------|------|------|-------------|
| GET | `/dashboard/student` | ✅ | Student | Student dashboard data |
| GET | `/dashboard/teacher` | ✅ | Teacher | Teacher dashboard data |
| GET | `/dashboard/admin` | ✅ | Admin | Admin dashboard data |

---

## GAMIFICATION

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| GET | `/gamification/me` | ✅ | My XP, level, streak, badges |
| GET | `/gamification/leaderboard?period=all` | ✅ | Global leaderboard |
| GET | `/gamification/badges` | ✅ | All badges + earned status |

---

## NOTIFICATIONS

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| GET | `/notifications` | ✅ | My notifications |
| PUT | `/notifications/:id/read` | ✅ | Mark one as read |
| PUT | `/notifications/read-all` | ✅ | Mark all as read |

---

## ADMIN

| Method | Endpoint | Auth | Role | Description |
|--------|----------|------|------|-------------|
| GET | `/admin/users` | ✅ | Admin | List all users (paginated) |
| PATCH | `/admin/users/:id/status` | ✅ | Admin | Activate/deactivate user |

---

## SOCKET.IO Events

### Client → Server
| Event | Payload | Description |
|-------|---------|-------------|
| `quiz:host` | `{ sessionId }` | Host a quiz session |
| `quiz:join` | `{ sessionId, nickname }` | Join as participant |
| `quiz:next_question` | `{ sessionId, questionIndex, question }` | Push next question |
| `quiz:show_results` | `{ sessionId, results }` | Show answer results |
| `quiz:end` | `{ sessionId }` | End the quiz |
| `chat:join` | `{ videoId }` | Join live chat room |
| `chat:message` | `{ videoId, content }` | Send chat message |

### Server → Client
| Event | Payload | Description |
|-------|---------|-------------|
| `quiz:participant_joined` | `{ userId, nickname, count }` | New player joined |
| `quiz:question` | `{ questionIndex, question, timestamp }` | Question pushed |
| `quiz:answer_received` | `{ userId, questionId }` | Answer submitted |
| `quiz:results` | results object | Show results |
| `quiz:ended` | — | Quiz finished |
| `chat:message` | message object | New chat message |

---

## Response Format

All responses follow:
```json
{
  "success": true,
  "data": {},
  "message": "Optional message"
}
```

Errors:
```json
{
  "success": false,
  "message": "Error description"
}
```
