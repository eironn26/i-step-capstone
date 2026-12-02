-- ============================================================
-- 002_academic_features.sql
-- Student analytics, self-paced assessments with explanations,
-- grade calculator, recommendations, comments, progress reports.
-- Safe to run more than once. Run AFTER schema.sql and 001_*.sql.
--   psql -U postgres -d istep_db -f database/migrations/002_academic_features.sql
-- (Do not wrap in a single transaction: ALTER TYPE ... ADD VALUE.)
-- ============================================================

ALTER TYPE question_type ADD VALUE IF NOT EXISTS 'essay';

-- ------------------------------------------------------------
-- QUIZZES -> also used as self-paced quizzes / exams
-- Existing rows keep working: they default to delivery_mode='live'.
-- ------------------------------------------------------------
ALTER TABLE quizzes
  ADD COLUMN IF NOT EXISTS assessment_type VARCHAR(10) NOT NULL DEFAULT 'quiz'
    CHECK (assessment_type IN ('quiz','exam')),
  ADD COLUMN IF NOT EXISTS delivery_mode VARCHAR(12) NOT NULL DEFAULT 'live'
    CHECK (delivery_mode IN ('live','self_paced')),
  ADD COLUMN IF NOT EXISTS grading_period VARCHAR(10) NOT NULL DEFAULT 'midterm'
    CHECK (grading_period IN ('midterm','finals')),
  ADD COLUMN IF NOT EXISTS topic VARCHAR(100),
  ADD COLUMN IF NOT EXISTS is_practice BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS reveal_policy VARCHAR(15) NOT NULL DEFAULT 'after_submit'
    CHECK (reveal_policy IN ('after_submit','after_due','manual')),
  ADD COLUMN IF NOT EXISTS answers_released BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS due_at TIMESTAMPTZ;

ALTER TABLE questions
  ADD COLUMN IF NOT EXISTS learning_tip TEXT,
  ADD COLUMN IF NOT EXISTS topic VARCHAR(100),
  ADD COLUMN IF NOT EXISTS accepted_answers TEXT;   -- short answer: one accepted answer per line

ALTER TABLE answer_options
  ADD COLUMN IF NOT EXISTS explanation TEXT;        -- "why this option is right / wrong"

-- ------------------------------------------------------------
-- Grading period tags (midterm / finals are always separate)
-- ------------------------------------------------------------
ALTER TABLE assignments
  ADD COLUMN IF NOT EXISTS grading_period VARCHAR(10) NOT NULL DEFAULT 'midterm'
    CHECK (grading_period IN ('midterm','finals'));

ALTER TABLE attendance_sessions
  ADD COLUMN IF NOT EXISTS grading_period VARCHAR(10) NOT NULL DEFAULT 'midterm'
    CHECK (grading_period IN ('midterm','finals'));

-- Materials double as the "recommended learning resources"
ALTER TABLE materials
  ADD COLUMN IF NOT EXISTS resource_type VARCHAR(20) NOT NULL DEFAULT 'material'
    CHECK (resource_type IN ('lesson','video','reading','material','activity'));

-- ------------------------------------------------------------
-- Announcements / discussions / comments
-- ------------------------------------------------------------
ALTER TABLE announcements
  ADD COLUMN IF NOT EXISTS post_type VARCHAR(15) NOT NULL DEFAULT 'announcement'
    CHECK (post_type IN ('announcement','discussion'));

ALTER TABLE announcement_comments
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS is_edited BOOLEAN NOT NULL DEFAULT FALSE;

CREATE INDEX IF NOT EXISTS idx_announcement_comments_post
  ON announcement_comments(announcement_id, created_at);

-- ------------------------------------------------------------
-- Class participation (teacher-recorded, 0-100)
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS participation_records (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  classroom_id UUID NOT NULL REFERENCES classrooms(id) ON DELETE CASCADE,
  student_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  score NUMERIC(5,2) NOT NULL CHECK (score >= 0 AND score <= 100),
  note TEXT,
  grading_period VARCHAR(10) NOT NULL DEFAULT 'midterm' CHECK (grading_period IN ('midterm','finals')),
  recorded_on DATE NOT NULL DEFAULT CURRENT_DATE,
  recorded_by UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_participation_class_student ON participation_records(classroom_id, student_id);

-- ------------------------------------------------------------
-- Self-paced assessment attempts + per-question responses
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS assessment_attempts (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  quiz_id UUID NOT NULL REFERENCES quizzes(id) ON DELETE CASCADE,
  student_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  attempt_no INTEGER NOT NULL DEFAULT 1,
  status VARCHAR(12) NOT NULL DEFAULT 'in_progress' CHECK (status IN ('in_progress','submitted','graded')),
  started_at TIMESTAMPTZ DEFAULT NOW(),
  submitted_at TIMESTAMPTZ,
  score NUMERIC(8,2) NOT NULL DEFAULT 0,
  max_score NUMERIC(8,2) NOT NULL DEFAULT 0,
  percent NUMERIC(5,2),
  needs_review BOOLEAN NOT NULL DEFAULT FALSE,   -- essay answers waiting for the teacher
  is_late BOOLEAN NOT NULL DEFAULT FALSE,
  time_spent_seconds INTEGER,
  UNIQUE (quiz_id, student_id, attempt_no)
);
CREATE INDEX IF NOT EXISTS idx_attempts_student ON assessment_attempts(student_id, status);
CREATE INDEX IF NOT EXISTS idx_attempts_quiz ON assessment_attempts(quiz_id);

CREATE TABLE IF NOT EXISTS assessment_responses (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  attempt_id UUID NOT NULL REFERENCES assessment_attempts(id) ON DELETE CASCADE,
  question_id UUID NOT NULL REFERENCES questions(id) ON DELETE CASCADE,
  option_id UUID REFERENCES answer_options(id) ON DELETE SET NULL,
  answer_text TEXT,
  is_correct BOOLEAN,                            -- NULL = not graded yet (essay)
  points_awarded NUMERIC(8,2) NOT NULL DEFAULT 0,
  teacher_feedback TEXT,
  UNIQUE (attempt_id, question_id)
);
CREATE INDEX IF NOT EXISTS idx_responses_attempt ON assessment_responses(attempt_id);

-- Anti copy-paste deterrent: log of blocked paste attempts (visible to the teacher)
CREATE TABLE IF NOT EXISTS paste_attempts (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  attempt_id UUID NOT NULL REFERENCES assessment_attempts(id) ON DELETE CASCADE,
  student_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  question_id UUID REFERENCES questions(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_paste_attempt ON paste_attempts(attempt_id);

-- ------------------------------------------------------------
-- Grade calculator
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS grading_configs (
  classroom_id UUID PRIMARY KEY REFERENCES classrooms(id) ON DELETE CASCADE,
  attendance_weight NUMERIC(5,2) NOT NULL DEFAULT 10,
  quiz_weight NUMERIC(5,2) NOT NULL DEFAULT 30,
  participation_weight NUMERIC(5,2) NOT NULL DEFAULT 20,
  exam_weight NUMERIC(5,2) NOT NULL DEFAULT 40,
  midterm_weight NUMERIC(5,2) NOT NULL DEFAULT 50,   -- overall formula (separate from component weights)
  finals_weight NUMERIC(5,2) NOT NULL DEFAULT 50,
  passing_grade NUMERIC(5,2) NOT NULL DEFAULT 75,
  updated_by UUID REFERENCES users(id) ON DELETE SET NULL,
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  CHECK (attendance_weight >= 0 AND quiz_weight >= 0 AND participation_weight >= 0 AND exam_weight >= 0),
  CHECK (ROUND(attendance_weight + quiz_weight + participation_weight + exam_weight, 2) = 100),
  CHECK (midterm_weight >= 0 AND finals_weight >= 0 AND ROUND(midterm_weight + finals_weight, 2) = 100),
  CHECK (passing_grade >= 0 AND passing_grade <= 100)
);

CREATE TABLE IF NOT EXISTS grade_records (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  classroom_id UUID NOT NULL REFERENCES classrooms(id) ON DELETE CASCADE,
  student_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  period VARCHAR(10) NOT NULL CHECK (period IN ('midterm','finals')),
  attendance_score NUMERIC(5,2) CHECK (attendance_score >= 0 AND attendance_score <= 100),
  quiz_score NUMERIC(5,2) CHECK (quiz_score >= 0 AND quiz_score <= 100),
  participation_score NUMERIC(5,2) CHECK (participation_score >= 0 AND participation_score <= 100),
  exam_score NUMERIC(5,2) CHECK (exam_score >= 0 AND exam_score <= 100),
  remarks TEXT,
  updated_by UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE (classroom_id, student_id, period)
);

CREATE TABLE IF NOT EXISTS grade_history (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  classroom_id UUID NOT NULL REFERENCES classrooms(id) ON DELETE CASCADE,
  student_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  period VARCHAR(10) NOT NULL,
  total_grade NUMERIC(5,2),
  components JSONB DEFAULT '{}',
  changed_by UUID REFERENCES users(id) ON DELETE SET NULL,
  changed_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_grade_history ON grade_history(classroom_id, student_id, changed_at);

-- ------------------------------------------------------------
-- Teacher recommendations + learning-resource progress
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS teacher_recommendations (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  classroom_id UUID NOT NULL REFERENCES classrooms(id) ON DELETE CASCADE,
  student_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  teacher_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  topic VARCHAR(100),
  message TEXT NOT NULL,
  material_id UUID REFERENCES materials(id) ON DELETE SET NULL,
  practice_quiz_id UUID REFERENCES quizzes(id) ON DELETE SET NULL,
  status VARCHAR(12) NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','in_progress','completed')),
  completed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_reco_student ON teacher_recommendations(student_id, status);

CREATE TABLE IF NOT EXISTS material_progress (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  material_id UUID NOT NULL REFERENCES materials(id) ON DELETE CASCADE,
  student_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  completed_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE (material_id, student_id)
);
