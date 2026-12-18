-- Additive migration for Token Counter Pro subscriptions & monthly trim quota
-- Safe to apply on existing token-counter-stats D1 database without touching existing rows.

ALTER TABLE email_users ADD COLUMN plan TEXT NOT NULL DEFAULT 'free';
ALTER TABLE email_users ADD COLUMN stripe_customer_id TEXT;
ALTER TABLE email_users ADD COLUMN stripe_subscription_id TEXT;
ALTER TABLE email_users ADD COLUMN pro_status TEXT;
ALTER TABLE email_users ADD COLUMN pro_current_period_end INTEGER;
ALTER TABLE email_users ADD COLUMN trim_month TEXT;
ALTER TABLE email_users ADD COLUMN trim_count INTEGER NOT NULL DEFAULT 0;

CREATE INDEX IF NOT EXISTS idx_email_users_stripe_customer ON email_users(stripe_customer_id);
CREATE INDEX IF NOT EXISTS idx_email_users_stripe_sub ON email_users(stripe_subscription_id);
