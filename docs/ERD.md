```mermaid
erDiagram
    USERS {
        uuid id PK
        varchar email UK
        varchar password_hash
        varchar first_name
        varchar last_name
        varchar username UK
        user_role role
        boolean is_active
        boolean is_email_verified
        timestamptz created_at
    }

    USER_GAMIFICATION {
        uuid id PK
        uuid user_id FK
        int total_xp
        int current_level
        int current_streak
        int longest_streak
        date last_activity_date
    }

    BADGES {
        uuid id PK
        varchar name
        text description
        varchar icon_emoji
        badge_type badge_type
        int xp_reward
        varchar requirement_type
        int requirement_value
    }

    USER_BADGES {
        uuid id PK
        uuid user_id FK
        uuid badge_id FK
        timestamptz earned_at
    }

    CLASSROOMS {
        uuid id PK
        uuid teacher_id FK
        varchar name
        varchar subject
        varchar invite_code UK
        varchar color_theme
        boolean is_active
        timestamptz created_at
    }

    CLASSROOM_MEMBERS {
        uuid id PK
        uuid classroom_id FK
        uuid user_id FK
        timestamptz joined_at
        boolean is_active
    }

    ANNOUNCEMENTS {
        uuid id PK
        uuid classroom_id FK
        uuid author_id FK
        text content
        boolean is_pinned
        timestamptz created_at
    }

    MATERIALS {
        uuid id PK
        uuid classroom_id FK
        uuid uploader_id FK
        varchar title
        text file_url
        varchar file_type
        boolean is_visible
    }

    QUIZZES {
        uuid id PK
        uuid classroom_id FK
        uuid creator_id FK
        varchar title
        int time_limit
        boolean is_live
        varchar game_pin
        boolean is_published
        int total_points
    }

    QUESTIONS {
        uuid id PK
        uuid quiz_id FK
        text question_text
        question_type question_type
        int time_limit
        int points
        int order_index
    }

    ANSWER_OPTIONS {
        uuid id PK
        uuid question_id FK
        text option_text
        boolean is_correct
        int order_index
    }

    QUIZ_SESSIONS {
        uuid id PK
        uuid quiz_id FK
        uuid host_id FK
        varchar game_pin UK
        boolean is_active
        timestamptz started_at
        timestamptz ended_at
    }

    QUIZ_PARTICIPANTS {
        uuid id PK
        uuid session_id FK
        uuid user_id FK
        varchar nickname
        int total_score
        int rank
    }

    QUIZ_ANSWERS {
        uuid id PK
        uuid session_id FK
        uuid participant_id FK
        uuid question_id FK
        uuid answer_option_id FK
        boolean is_correct
        int points_earned
        int response_time_ms
    }

    ASSIGNMENTS {
        uuid id PK
        uuid classroom_id FK
        uuid creator_id FK
        varchar title
        timestamptz due_date
        int total_points
        boolean is_published
        activity_type activity_type
    }

    SUBMISSIONS {
        uuid id PK
        uuid assignment_id FK
        uuid student_id FK
        text content
        submission_status status
        int score
        text feedback
        timestamptz submitted_at
    }

    VIDEO_LESSONS {
        uuid id PK
        uuid classroom_id FK
        uuid creator_id FK
        varchar title
        text video_url
        boolean is_live
        int view_count
    }

    VIDEO_PROGRESS {
        uuid id PK
        uuid video_id FK
        uuid user_id FK
        int watched_seconds
        boolean completed
        int last_position
    }

    LIVE_CHAT_MESSAGES {
        uuid id PK
        uuid video_id FK
        uuid author_id FK
        text content
        timestamptz created_at
    }

    ATTENDANCE_SESSIONS {
        uuid id PK
        uuid classroom_id FK
        uuid teacher_id FK
        date session_date
    }

    ATTENDANCE_RECORDS {
        uuid id PK
        uuid attendance_session_id FK
        uuid student_id FK
        varchar status
    }

    NOTIFICATIONS {
        uuid id PK
        uuid user_id FK
        notification_type type
        varchar title
        text message
        boolean is_read
    }

    XP_TRANSACTIONS {
        uuid id PK
        uuid user_id FK
        int amount
        varchar reason
        varchar source_type
        timestamptz created_at
    }

    USERS ||--o{ USER_GAMIFICATION : "has"
    USERS ||--o{ USER_BADGES : "earns"
    BADGES ||--o{ USER_BADGES : "awarded via"
    USERS ||--o{ CLASSROOMS : "teaches"
    USERS ||--o{ CLASSROOM_MEMBERS : "joins"
    CLASSROOMS ||--o{ CLASSROOM_MEMBERS : "has"
    CLASSROOMS ||--o{ ANNOUNCEMENTS : "has"
    CLASSROOMS ||--o{ MATERIALS : "has"
    CLASSROOMS ||--o{ QUIZZES : "has"
    CLASSROOMS ||--o{ ASSIGNMENTS : "has"
    CLASSROOMS ||--o{ VIDEO_LESSONS : "has"
    CLASSROOMS ||--o{ ATTENDANCE_SESSIONS : "tracks"
    QUIZZES ||--o{ QUESTIONS : "has"
    QUESTIONS ||--o{ ANSWER_OPTIONS : "has"
    QUIZZES ||--o{ QUIZ_SESSIONS : "spawns"
    QUIZ_SESSIONS ||--o{ QUIZ_PARTICIPANTS : "has"
    QUIZ_PARTICIPANTS ||--o{ QUIZ_ANSWERS : "submits"
    QUESTIONS ||--o{ QUIZ_ANSWERS : "answered in"
    ANSWER_OPTIONS ||--o{ QUIZ_ANSWERS : "selected in"
    ASSIGNMENTS ||--o{ SUBMISSIONS : "receives"
    USERS ||--o{ SUBMISSIONS : "submits"
    VIDEO_LESSONS ||--o{ VIDEO_PROGRESS : "tracked by"
    VIDEO_LESSONS ||--o{ LIVE_CHAT_MESSAGES : "has"
    ATTENDANCE_SESSIONS ||--o{ ATTENDANCE_RECORDS : "records"
    USERS ||--o{ NOTIFICATIONS : "receives"
    USERS ||--o{ XP_TRANSACTIONS : "logs"
```
