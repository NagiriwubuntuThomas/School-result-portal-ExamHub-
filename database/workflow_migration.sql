-- ExamHub results workflow migration
-- Run once against the existing examhub database.
-- Existing saved results are migrated to APPROVED so students keep access.

USE examhub;

ALTER TABLE results
  ADD COLUMN workflow_status ENUM('DRAFT', 'SUBMITTED', 'APPROVED', 'REJECTED')
      NOT NULL DEFAULT 'DRAFT' AFTER exam_mark,
  ADD COLUMN submitted_at TIMESTAMP NULL DEFAULT NULL AFTER workflow_status,
  ADD COLUMN submitted_by INT NULL DEFAULT NULL AFTER submitted_at,
  ADD COLUMN reviewed_at TIMESTAMP NULL DEFAULT NULL AFTER submitted_by,
  ADD COLUMN reviewed_by INT NULL DEFAULT NULL AFTER reviewed_at,
  ADD COLUMN review_note VARCHAR(500) NULL DEFAULT NULL AFTER reviewed_by,
  ADD INDEX idx_results_workflow_status (workflow_status),
  ADD CONSTRAINT fk_results_submitted_by
      FOREIGN KEY (submitted_by) REFERENCES users(user_id) ON DELETE SET NULL,
  ADD CONSTRAINT fk_results_reviewed_by
      FOREIGN KEY (reviewed_by) REFERENCES users(user_id) ON DELETE SET NULL;

UPDATE results
   SET workflow_status = 'APPROVED'
 WHERE workflow_status = 'DRAFT';
