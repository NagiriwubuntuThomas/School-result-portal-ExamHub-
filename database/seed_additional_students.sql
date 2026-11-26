-- ExamHub: add five fictitious students so the database has the required 8 students.
-- Each new student receives a user account, 4 enrollments and 4 results.
-- All new rows use IDs above the current maximum, so no existing row is changed.
-- Password for all new accounts: ExamHub@2026 (PBKDF2 salted hashes).
-- Do NOT run this script without the project owner's approval.

USE examhub;

START TRANSACTION;

-- New user accounts. Hashes are from database/password_hash_values.txt (items 6-10).
INSERT INTO users (user_id, username, password_hash, role, created_at) VALUES
(8, 'student004', 'PBKDF2$120000$84e5f6496612f1933f6ef04a0ce4e1f4$b42e7ecbd0037d7caacfc17c5832aa9c25a93040a632b2928b62e8c72d1d2f33', 'STUDENT', NOW()),
(9, 'student005', 'PBKDF2$120000$0e8c5be64e2052bb24c1194228830ba9$4f184db41694d26ef741e058542d55f5d5c1ed6edfffe32752eb5cd569bb429d', 'STUDENT', NOW()),
(10, 'student006', 'PBKDF2$120000$183effbf877ab9eb09398af09ff77dd0$a3403ab53cca2c6f91746764652d25dfdc8234348889b40920f011f4e18f3b0e', 'STUDENT', NOW()),
(11, 'student007', 'PBKDF2$120000$c08f9da6afb105e540c6babc4e46c295$722f60c7ab9be2311eaad9d707a5c78f6795b269c1176d3b9090fe5b4d7ff67b', 'STUDENT', NOW()),
(12, 'student008', 'PBKDF2$120000$f4c4a92813c69d9eb97e64d20207ab38$228e631623185d7fbc6c4fce84163b6ce43ecae8203702cf6aa33fac5503abee', 'STUDENT', NOW());

-- New student records. Registration numbers continue ULK/2026/001-003.
INSERT INTO students (student_id, user_id, reg_number, full_name, programme) VALUES
(9,  8, 'ULK/2026/004', 'Imanzi Aline',    'Software Engineering'),
(10, 9, 'ULK/2026/005', 'Mugisha Dylan',   'Software Engineering'),
(11, 10, 'ULK/2026/006', 'Niyonsaba Erica','Software Engineering'),
(12, 11, 'ULK/2026/007', 'Uwase Bella',    'Software Engineering'),
(13, 12, 'ULK/2026/008', 'Kwizera Brian',  'Software Engineering');

-- Four enrollments per new student, using the four existing modules.
INSERT INTO enrollments (enrollment_id, student_id, module_id, enrolled_at) VALUES
(13, 9, 1, NOW()), (14, 9, 2, NOW()), (15, 9, 3, NOW()), (16, 9, 4, NOW()),
(17, 10, 1, NOW()), (18, 10, 2, NOW()), (19, 10, 3, NOW()), (20, 10, 4, NOW()),
(21, 11, 1, NOW()), (22, 11, 2, NOW()), (23, 11, 3, NOW()), (24, 11, 4, NOW()),
(25, 12, 1, NOW()), (26, 12, 2, NOW()), (27, 12, 3, NOW()), (28, 12, 4, NOW()),
(29, 13, 1, NOW()), (30, 13, 2, NOW()), (31, 13, 3, NOW()), (32, 13, 4, NOW());

-- Fictitious marks. CA is out of 40, exam is out of 60.
-- The mix covers FIRST_CLASS, MIDDLE_CLASS, LOWER_CLASS and FAILED.
INSERT INTO results (result_id, enrollment_id, ca_mark, exam_mark, recorded_at) VALUES
-- Student 9: FIRST_CLASS
(13, 13, 38.00, 57.00, NOW()),
(14, 14, 39.00, 58.00, NOW()),
(15, 15, 37.00, 56.00, NOW()),
(16, 16, 40.00, 60.00, NOW()),
-- Student 10: MIDDLE_CLASS
(17, 17, 32.00, 45.00, NOW()),
(18, 18, 30.00, 44.00, NOW()),
(19, 19, 33.00, 46.00, NOW()),
(20, 20, 31.00, 43.00, NOW()),
-- Student 11: LOWER_CLASS
(21, 21, 26.00, 28.00, NOW()),
(22, 22, 25.00, 27.00, NOW()),
(23, 23, 24.00, 26.00, NOW()),
(24, 24, 27.00, 29.00, NOW()),
-- Student 12: FAILED
(25, 25, 20.00, 22.00, NOW()),
(26, 26, 18.00, 20.00, NOW()),
(27, 27, 22.00, 23.00, NOW()),
(28, 28, 19.00, 21.00, NOW()),
-- Student 13: mixed grades for testing charts
(29, 29, 36.00, 54.00, NOW()),
(30, 30, 30.00, 43.00, NOW()),
(31, 31, 25.00, 27.00, NOW()),
(32, 32, 15.00, 18.00, NOW());

COMMIT;

-- Verification
SELECT 'users' AS table_name, COUNT(*) AS row_count FROM users
UNION ALL SELECT 'students', COUNT(*) FROM students
UNION ALL SELECT 'enrollments', COUNT(*) FROM enrollments
UNION ALL SELECT 'results', COUNT(*) FROM results;

SELECT s.student_id, s.reg_number, s.full_name,
       COUNT(e.enrollment_id) AS enrolled_modules
FROM students s
LEFT JOIN enrollments e ON e.student_id = s.student_id
GROUP BY s.student_id, s.reg_number, s.full_name
ORDER BY s.student_id;
