import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';

export function openDatabase(dbPath: string): DatabaseSync {
  if (dbPath !== ':memory:') {
    fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  }

  const db = new DatabaseSync(dbPath);
  db.exec('PRAGMA journal_mode = WAL;');
  db.exec('PRAGMA foreign_keys = ON;');

  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL CHECK(role IN ('admin', 'teacher', 'student')),
      preferred_lang TEXT NOT NULL DEFAULT 'ar' CHECK(preferred_lang IN ('ar', 'en')),
      created_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS subjects (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name_ar TEXT NOT NULL,
      name_en TEXT NOT NULL,
      code TEXT NOT NULL UNIQUE,
      grade_level TEXT NOT NULL DEFAULT '3 ثانوي',
      description_ar TEXT NOT NULL DEFAULT '',
      description_en TEXT NOT NULL DEFAULT '',
      created_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS subject_teacher (
      subject_id INTEGER NOT NULL REFERENCES subjects(id) ON DELETE CASCADE,
      teacher_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      PRIMARY KEY (subject_id, teacher_id)
    );

    CREATE TABLE IF NOT EXISTS enrollments (
      student_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      subject_id INTEGER NOT NULL REFERENCES subjects(id) ON DELETE CASCADE,
      enrolled_at INTEGER NOT NULL,
      PRIMARY KEY (student_id, subject_id)
    );

    CREATE TABLE IF NOT EXISTS lessons (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      subject_id INTEGER NOT NULL REFERENCES subjects(id) ON DELETE CASCADE,
      teacher_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      title_ar TEXT NOT NULL,
      title_en TEXT NOT NULL,
      order_index INTEGER NOT NULL DEFAULT 1,
      created_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS questions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      subject_id INTEGER NOT NULL REFERENCES subjects(id) ON DELETE CASCADE,
      lesson_id INTEGER NOT NULL REFERENCES lessons(id) ON DELETE CASCADE,
      teacher_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      type TEXT NOT NULL CHECK(type IN ('mcq', 'true_false', 'numeric')),
      difficulty TEXT NOT NULL CHECK(difficulty IN ('easy', 'medium', 'hard')),
      lang TEXT NOT NULL CHECK(lang IN ('ar', 'en')),
      body TEXT NOT NULL,
      explanation TEXT NOT NULL DEFAULT '',
      numeric_answer REAL,
      numeric_tolerance REAL DEFAULT 0,
      correct_tf INTEGER,
      status TEXT NOT NULL DEFAULT 'approved' CHECK(status IN ('approved', 'draft')),
      created_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS choices (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      question_id INTEGER NOT NULL REFERENCES questions(id) ON DELETE CASCADE,
      label TEXT NOT NULL,
      is_correct INTEGER NOT NULL DEFAULT 0 CHECK(is_correct IN (0, 1)),
      order_index INTEGER NOT NULL DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS exams (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      subject_id INTEGER NOT NULL REFERENCES subjects(id) ON DELETE CASCADE,
      teacher_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      lang TEXT NOT NULL CHECK(lang IN ('ar', 'en')),
      mode TEXT NOT NULL DEFAULT 'manual' CHECK(mode IN ('manual', 'random')),
      duration_minutes INTEGER NOT NULL CHECK(duration_minutes > 0),
      max_attempts INTEGER NOT NULL DEFAULT 1 CHECK(max_attempts > 0),
      opens_at INTEGER,
      closes_at INTEGER,
      show_answers_policy TEXT NOT NULL DEFAULT 'after_submit' CHECK(show_answers_policy IN ('after_submit', 'after_close', 'never')),
      shuffle_questions INTEGER NOT NULL DEFAULT 1 CHECK(shuffle_questions IN (0, 1)),
      is_published INTEGER NOT NULL DEFAULT 1 CHECK(is_published IN (0, 1)),
      created_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS exam_question (
      exam_id INTEGER NOT NULL REFERENCES exams(id) ON DELETE CASCADE,
      question_id INTEGER NOT NULL REFERENCES questions(id) ON DELETE CASCADE,
      points REAL NOT NULL DEFAULT 1 CHECK(points > 0),
      order_index INTEGER NOT NULL DEFAULT 1,
      PRIMARY KEY (exam_id, question_id)
    );

    CREATE TABLE IF NOT EXISTS attempts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      exam_id INTEGER NOT NULL REFERENCES exams(id) ON DELETE CASCADE,
      student_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      attempt_number INTEGER NOT NULL,
      status TEXT NOT NULL CHECK(status IN ('in_progress', 'submitted', 'expired')),
      started_at INTEGER NOT NULL,
      effective_end_at INTEGER NOT NULL,
      submitted_at INTEGER,
      score REAL NOT NULL DEFAULT 0,
      max_score REAL NOT NULL DEFAULT 0,
      percentage REAL NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS attempt_questions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      attempt_id INTEGER NOT NULL REFERENCES attempts(id) ON DELETE CASCADE,
      question_id INTEGER NOT NULL REFERENCES questions(id) ON DELETE CASCADE,
      order_index INTEGER NOT NULL,
      choice_order_json TEXT NOT NULL DEFAULT '[]',
      points REAL NOT NULL DEFAULT 1,
      UNIQUE (attempt_id, question_id)
    );

    CREATE TABLE IF NOT EXISTS answers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      attempt_id INTEGER NOT NULL REFERENCES attempts(id) ON DELETE CASCADE,
      question_id INTEGER NOT NULL REFERENCES questions(id) ON DELETE CASCADE,
      selected_choice_id INTEGER,
      tf_answer INTEGER,
      numeric_raw TEXT,
      flagged_for_review INTEGER NOT NULL DEFAULT 0 CHECK(flagged_for_review IN (0, 1)),
      is_correct INTEGER NOT NULL DEFAULT 0 CHECK(is_correct IN (0, 1)),
      earned_points REAL NOT NULL DEFAULT 0,
      updated_at INTEGER NOT NULL,
      UNIQUE (attempt_id, question_id)
    );
  `);

  return db;
}
