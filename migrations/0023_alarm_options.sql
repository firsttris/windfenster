-- Alarms: how gusty it may be, and how far ahead to tell.

-- the strongest gust that still counts, kn; NULL: any
ALTER TABLE alarm ADD COLUMN max_gust_kn REAL CHECK (max_gust_kn > 0);
-- days ahead the forecast is told: 1 = today and tomorrow, up to 3
ALTER TABLE alarm ADD COLUMN ahead_days INTEGER NOT NULL DEFAULT 1 CHECK (ahead_days BETWEEN 1 AND 3);
