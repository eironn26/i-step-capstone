require('dotenv').config();

const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const rateLimit = require('express-rate-limit');

const { testConnection } = require('./config/database');
const { verifyAccessToken } = require('./config/jwt');

const routes = require('./routes/index');

const { errorHandler, notFound } = require('./middleware/errorHandler');

const app = express();
const server = http.createServer(app);

// ============================================================
// SOCKET.IO SETUP
// ============================================================
const io = new Server(server, {
  cors: {
    origin: process.env.CLIENT_URL || 'http://localhost:3000',
    methods: ['GET', 'POST']
  }
});

// Auth middleware for socket
io.use((socket, next) => {
  const token = socket.handshake.auth.token;
  if (!token) return next(new Error('Authentication required'));

  try {
    const decoded = verifyAccessToken(token);
    socket.userId = decoded.id;
    socket.userRole = decoded.role;
    socket.username = decoded.username;
    next();
  } catch {
    next(new Error('Invalid token'));
  }
});

const quizRooms = new Map();

// ============================================================
// SOCKET EVENTS
// ============================================================
io.on('connection', (socket) => {
  console.log(`Socket connected: ${socket.id} (user: ${socket.username})`);

  // ----------------------------------------------------------
  // HOST: teacher joins lobby
  // ----------------------------------------------------------
  socket.on('quiz:host', ({ sessionId }) => {
    socket.join(`quiz:${sessionId}`);

    // ✅ Preserve existing room if already created (students may have joined first)
    if (!quizRooms.has(sessionId)) {
      quizRooms.set(sessionId, {
        host: socket.id,
        participants: new Map()
      });
    } else {
      // Update host socket ID in case of reconnect
      quizRooms.get(sessionId).host = socket.id;
    }

    const room = quizRooms.get(sessionId);

    // ✅ Send current participant list back to teacher immediately
    const currentParticipants = Array.from(room.participants.entries()).map(([userId, data]) => ({
      userId,
      nickname: data.nickname,
      score: data.score,
      count: room.participants.size
    }));

    socket.emit('quiz:current_participants', currentParticipants);

    console.log(`Quiz hosted: ${sessionId}, existing participants: ${room.participants.size}`);
  });

  // ----------------------------------------------------------
  // JOIN: student joins lobby
  // ----------------------------------------------------------
  socket.on('quiz:join', ({ sessionId, nickname }) => {
    socket.join(`quiz:${sessionId}`);

    // ✅ Create room if teacher hasn't connected yet
    if (!quizRooms.has(sessionId)) {
      quizRooms.set(sessionId, {
        host: null,
        participants: new Map()
      });
    }

    const room = quizRooms.get(sessionId);

    room.participants.set(socket.userId, {
      nickname: nickname || socket.username,
      score: 0
    });

    // Notify everyone (including teacher) that a new participant joined
    io.to(`quiz:${sessionId}`).emit('quiz:participant_joined', {
      userId: socket.userId,
      nickname: nickname || socket.username,
      count: room.participants.size
    });

    console.log(`Player joined: ${nickname} (session: ${sessionId}, total: ${room.participants.size})`);
  });

  // ----------------------------------------------------------
  // NEXT QUESTION
  // ----------------------------------------------------------
  socket.on('quiz:next_question', async ({ sessionId, questionIndex }) => {
    console.log(`Next question: session=${sessionId}, index=${questionIndex}`);

    try {
      const { query } = require('./config/database');

      const sessionResult = await query(
        'SELECT quiz_id FROM quiz_sessions WHERE id = $1',
        [sessionId]
      );

      if (!sessionResult.rows.length) {
        console.log(`Session not found: ${sessionId}`);
        return;
      }

      const quizId = sessionResult.rows[0].quiz_id;

      const questionsResult = await query(
        'SELECT * FROM questions WHERE quiz_id = $1 ORDER BY order_index',
        [quizId]
      );

      const questions = questionsResult.rows;

      if (questionIndex >= questions.length) {
        io.to(`quiz:${sessionId}`).emit('quiz:ended');
        quizRooms.delete(sessionId);
        return;
      }

      const question = questions[questionIndex];

      const optionsResult = await query(
        `SELECT id, option_text, order_index
         FROM answer_options
         WHERE question_id = $1
         ORDER BY order_index`,
        [question.id]
      );

      question.options = optionsResult.rows;
      // never send answers' explanations / tips during a live round
      delete question.explanation; delete question.learning_tip; delete question.accepted_answers;

      io.to(`quiz:${sessionId}`).emit('quiz:question', {
        questionIndex,
        question,
        timestamp: Date.now(),
        total: questions.length
      });

      console.log(`Question sent: ${questionIndex + 1}/${questions.length}`);
    } catch (err) {
      console.error('ERROR SENDING QUESTION:', err);
    }
  });

  socket.on('quiz:answer', ({ sessionId, questionId }) => {
    io.to(`quiz:${sessionId}`).emit('quiz:answer_received', {
      userId: socket.userId,
      questionId
    });
  });

  socket.on('quiz:show_results', ({ sessionId, results }) => {
    io.to(`quiz:${sessionId}`).emit('quiz:results', results);
  });

  socket.on('quiz:end', ({ sessionId }) => {
    io.to(`quiz:${sessionId}`).emit('quiz:ended');
    quizRooms.delete(sessionId);
  });

  socket.on('chat:join', ({ videoId }) => {
    socket.join(`chat:${videoId}`);
  });

  socket.on('chat:message', async ({ videoId, content }) => {
    if (!content?.trim()) return;

    const message = {
      id: Date.now().toString(),
      authorId: socket.userId,
      username: socket.username,
      content: content.trim(),
      timestamp: new Date().toISOString()
    };

    try {
      const { query } = require('./config/database');
      await query(
        'INSERT INTO live_chat_messages (video_id, author_id, content) VALUES ($1, $2, $3)',
        [videoId, socket.userId, content.trim()]
      );
    } catch {}

    io.to(`chat:${videoId}`).emit('chat:message', message);
  });

  socket.on('disconnect', () => {
    console.log(`Socket disconnected: ${socket.id}`);
  });
});

// ============================================================
// MIDDLEWARE
// ============================================================
app.use(helmet({ crossOriginEmbedderPolicy: false }));

app.use(cors({
  origin: process.env.CLIENT_URL || 'http://localhost:3000',
  credentials: true
}));

const limiter = rateLimit({
  windowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS) || 900000,
  max: parseInt(process.env.RATE_LIMIT_MAX) || 5000,
  message: { success: false, message: 'Too many requests, please try again later' }
});

app.use('/api/', limiter);
app.use(morgan(process.env.NODE_ENV === 'production' ? 'combined' : 'dev'));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));
app.use('/uploads', express.static('uploads'));

app.use('/api', routes);

app.get('/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString(), env: process.env.NODE_ENV });
});

app.use(notFound);
app.use(errorHandler);

// ============================================================
// START SERVER
// ============================================================
const PORT = process.env.PORT || 5000;

const start = async () => {
  await testConnection();
  server.listen(PORT, () => {
    console.log(`\n🚀 I-STEP API running on port ${PORT}`);
    console.log(`📖 Environment: ${process.env.NODE_ENV}`);
    console.log(`🌐 Client URL: ${process.env.CLIENT_URL}`);
    console.log(`⚡ Socket.IO ready\n`);
  });
};

start().catch(console.error);

module.exports = { app, io };