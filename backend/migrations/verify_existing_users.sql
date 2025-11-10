-- Verify all existing users who were created before email verification was implemented
-- Users without a verification_code are considered pre-existing and should be auto-verified
UPDATE users 
SET is_verified = 1 
WHERE verification_code IS NULL OR verification_code = '';

