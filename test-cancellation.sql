-- Test script to insert a booking for cancellation testing
-- Replace 'USER_ID_HERE' with the actual user ID from the frontend

-- First, let's see what users exist
SELECT id, email FROM auth.users LIMIT 5;

-- Insert a test booking (replace USER_ID_HERE with actual user ID)
INSERT INTO bookings (
  user_id,
  showtime_id,
  seats,
  total_amount,
  payment_status,
  booking_status,
  booking_reference
) VALUES (
  'USER_ID_HERE', -- Replace with actual user ID
  (SELECT id FROM showtimes WHERE movie_id = (SELECT id FROM movies WHERE title ILIKE '%minecraft%') LIMIT 1),
  '["A1", "A2"]',
  20.00,
  'completed',
  'confirmed',
  'QS-TEST-001'
);

-- Check if the booking was created
SELECT 
  b.id,
  b.booking_reference,
  b.booking_status,
  m.title as movie,
  s.show_date,
  s.show_time,
  t.name as theater
FROM bookings b
JOIN showtimes s ON b.showtime_id = s.id
JOIN movies m ON s.movie_id = m.id
JOIN theaters t ON s.theater_id = t.id
WHERE b.user_id = 'USER_ID_HERE'
ORDER BY b.created_at DESC; 