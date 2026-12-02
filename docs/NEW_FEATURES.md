# New features – setup & notes

## 1. Apply the database migration (required, once)
```bash
psql -U postgres -d istep_db -f database/migrations/002_academic_features.sql
```
Idempotent (safe to re-run). Run it directly with `psql -f` (not inside a wrapping transaction) because it uses `ALTER TYPE … ADD VALUE`.
Fresh install order: `schema.sql` → `migrations/001_*.sql` → `migrations/002_academic_features.sql`.
No new npm packages were added; just restart backend and frontend.

## 2. Where things are
| Feature | Teacher | Student |
|---|---|---|
| Student management & analytics | **My Students** (sidebar), dashboard widget, click a name → profile | – |
| Student Progress Report (print / PDF) | Student profile → *Student Progress Report* | **My Progress** |
| Quiz/exam with explanations | Quizzes → *Create Quiz* → choose **Self-paced** (explanations per question/option, reveal policy) ; *Results* to review/grade essays | Quizzes → *Start* → result page |
| Grade calculator | **Grades** (student grades / class summary / weights) | **Grades** (read-only + “what if”) |
| Learning recommendations | Progress Report → Teacher Recommendations | Student dashboard → *My Learning Plan* |
| Anti copy-paste | Applies only on `/assessments/:id/take` | |
| Links & comments | Classroom → Stream | Classroom → Stream |
| Activities / attendance / participation / materials | Classroom tabs (these feed every analytic) | Classroom tabs |

## 3. How numbers are derived (all from DB records)
* **Attendance %** = (present + 0.5·late) / (present + late + absent); excused ignored.
* **Quiz / Exam grade** (per period) = mean of the best attempt per non-practice quiz / exam (self-paced and live). Live quizzes count correctness, not speed bonus.
* **Participation** = mean of teacher-recorded participation scores (0–100).
* A teacher-entered grade value **overrides** the auto value; blank = use auto.
* Midterm and Finals each use component weights (default 10/30/20/40). Overall uses its own formula (default 50/50, configurable). Overall is shown only when both periods are complete.
* Performance bands: ≥90 Excellent · 80–89 Good · 75–79 Satisfactory · <75 Needs Improvement. Weak topic = <75 % on ≥2 answered questions; recommendations are only generated for those topics.

## 4. Tests
```bash
cd backend && npm test                      # analytics + assessment logic (no DB needed)
cd frontend && CI=true npx react-scripts test --watchAll=false   # links, anti-paste, grade maths
cd backend && TEACHER_EMAIL=… STUDENT_EMAIL=… CLASSROOM_ID=… node scripts/smoke-test.js   # needs running API + migrated DB
```
