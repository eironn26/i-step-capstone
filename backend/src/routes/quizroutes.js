const express = require('express');
const router = express.Router();
const quizController = require('../controllers/quiz.controller');

// CREATE
router.post('/quizzes', quizController.createQuiz);

// GET ALL
router.get('/quizzes', quizController.getMyQuizzes);

// GET ONE
router.get('/quizzes/:id', quizController.getQuizById);

// ✅ UPDATE (ITO YUNG MISSING MO)
router.put('/quizzes/:id', quizController.updateQuiz);

// ADD QUESTION
router.post('/quizzes/:id/questions', quizController.addQuestion);

// LAUNCH QUIZ
router.post('/quizzes/:id/launch', quizController.launchQuiz);

// JOIN QUIZ
router.post('/quizzes/join', quizController.joinQuiz);

// LEADERBOARD
router.get('/quizzes/sessions/:sessionId/leaderboard', quizController.getLeaderboard);

module.exports = router;