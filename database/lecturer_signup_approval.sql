-- ExamHub: lecturer self-registration with registrar approval.
-- Run this script once before deploying the lecturer signup feature.
-- It only creates new tables. Existing users, students, modules, enrollments and results are not changed.

USE examhub;

START TRANSACTION;

CREATE TABLE IF NOT EXISTS lecturers (
    user_id INT NOT NULL,
    staff_id VARCHAR(30) NOT NULL,
    full_name VARCHAR(100) NOT NULL,
    department VARCHAR(100) NOT NULL,
    PRIMARY KEY (user_id),
    UNIQUE KEY uk_lecturers_staff_id (staff_id),
    CONSTRAINT fk_lecturers_user FOREIGN KEY (user_id) REFERENCES users (user_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS lecturer_requests (
    request_id INT NOT NULL AUTO_INCREMENT,
    username VARCHAR(50) NOT NULL,
    password_hash VARCHAR(255) NULL,
    full_name VARCHAR(100) NOT NULL,
    staff_id VARCHAR(30) NOT NULL,
    department VARCHAR(100) NOT NULL,
    status ENUM('PENDING', 'APPROVED', 'REJECTED') NOT NULL DEFAULT 'PENDING',
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    reviewed_at TIMESTAMP NULL DEFAULT NULL,
    reviewed_by INT NULL DEFAULT NULL,
    review_note VARCHAR(500) NULL DEFAULT NULL,
    PRIMARY KEY (request_id),
    KEY idx_lecturer_requests_status (status),
    CONSTRAINT fk_lecturer_requests_reviewer FOREIGN KEY (reviewed_by) REFERENCES users (user_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

COMMIT;

-- Verification
SELECT 'lecturers' AS table_name, COUNT(*) AS row_count FROM lecturers
UNION ALL SELECT 'lecturer_requests', COUNT(*) FROM lecturer_requests;
