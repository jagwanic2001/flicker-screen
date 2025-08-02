-- Fix showtime dates to be in the future (starting from July 30, 2025)
-- Update all showtimes to be from today onwards

-- First, let's see what showtimes we have
SELECT 
  id,
  show_date,
  show_time,
  movie_id
FROM showtimes 
ORDER BY show_date, show_time
LIMIT 10;

-- Update showtimes to be in the future (July 30 - August 5, 2025)
UPDATE showtimes 
SET show_date = CASE 
  WHEN show_date = '2025-07-16' THEN '2025-07-30'
  WHEN show_date = '2025-07-17' THEN '2025-07-31'
  WHEN show_date = '2025-07-18' THEN '2025-08-01'
  WHEN show_date = '2025-07-19' THEN '2025-08-02'
  WHEN show_date = '2025-07-20' THEN '2025-08-03'
  ELSE show_date
END
WHERE show_date IN ('2025-07-16', '2025-07-17', '2025-07-18', '2025-07-19', '2025-07-20');

-- Add more showtimes for the next week (August 4-10, 2025)
INSERT INTO showtimes (movie_id, theater_id, show_date, show_time, available_seats, occupied_seats)
SELECT 
  movie_id,
  theater_id,
  new_date,
  show_time,
  available_seats,
  occupied_seats
FROM showtimes 
CROSS JOIN (VALUES 
  ('2025-08-04'::date),
  ('2025-08-05'::date),
  ('2025-08-06'::date),
  ('2025-08-07'::date),
  ('2025-08-08'::date),
  ('2025-08-09'::date),
  ('2025-08-10'::date)
) AS dates(new_date)
WHERE show_date IN ('2025-07-30', '2025-07-31', '2025-08-01', '2025-08-02', '2025-08-03');

-- Verify the updates
SELECT 
  id,
  show_date,
  show_time,
  movie_id
FROM showtimes 
WHERE show_date >= '2025-07-30'
ORDER BY show_date, show_time
LIMIT 20; 