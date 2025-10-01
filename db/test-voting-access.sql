-- Temporary SQL to grant voting access for testing
-- Replace <MY_USER_ID> with your actual user ID

-- Update user to level 6 and active subscription
UPDATE profiles
SET 
  level = 6,
  points = 600
WHERE user_id = '<MY_USER_ID>';

-- Create an active subscription for the user (if not exists)
INSERT INTO subscriptions (user_id, plan_eur, active, started_at, expires_at)
VALUES (
  '<MY_USER_ID>',
  5,
  true,
  NOW(),
  NOW() + INTERVAL '30 days'
)
ON CONFLICT DO NOTHING;

-- Or update existing subscription
UPDATE subscriptions
SET 
  active = true,
  expires_at = NOW() + INTERVAL '30 days'
WHERE user_id = '<MY_USER_ID>';

-- Verify the changes
SELECT 
  p.user_id,
  p.level,
  p.points,
  s.active as subscription_active,
  s.expires_at
FROM profiles p
LEFT JOIN subscriptions s ON p.user_id = s.user_id
WHERE p.user_id = '<MY_USER_ID>';
