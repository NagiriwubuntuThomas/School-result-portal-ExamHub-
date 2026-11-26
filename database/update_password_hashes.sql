-- ExamHub: replace temporary TEMP_HA password placeholders with PBKDF2 salted hashes.
-- Demo password for all five existing accounts: ExamHub@2026
-- Do NOT run this script without the project owner's approval.

USE examhub;

START TRANSACTION;

UPDATE users
SET password_hash = 'PBKDF2$120000$c7c6673859039a9bd306426c44e61abe$887882322b6c267d3e4da96bf4828d17d77a9aef27bbbd244ccbb3652a6ee171'
WHERE username = 'Gracie';

UPDATE users
SET password_hash = 'PBKDF2$120000$08eab53662c70846886d762b3c28931c$f21c6b41fbe1c8bfbdc1007dbff0f3185b9400881d39bcc2ace0e5724ac7b95e'
WHERE username = 'alice';

UPDATE users
SET password_hash = 'PBKDF2$120000$dd59a092e9bdd2b37c48e460a75951f0$8c87bf4b8d041087a288c6d03886766411d7bc557449f28031b88a27030a5dbc'
WHERE username = 'Thomas';

UPDATE users
SET password_hash = 'PBKDF2$120000$53b4312bb778f54a17daabc11ddba2a5$768ca5970f5bd0622f0e03c46eebd721d42b7b120ab62493501939caf600b921'
WHERE username = 'alice_student';

UPDATE users
SET password_hash = 'PBKDF2$120000$3e2f101869ab015fae3663dd1dc384e4$c8ce15c2fb3bb1f58802a4e7531eb19c62ec44e9629c189ffd1659451348d5cc'
WHERE username = 'gracie_student';

COMMIT;

-- Verification query
SELECT user_id, username, role,
       LENGTH(password_hash) AS hash_length,
       LEFT(password_hash, 7) AS hash_prefix
FROM users
ORDER BY user_id;
