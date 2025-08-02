-- Step 1: View all users to get the correct user ID
SELECT 
  id as user_id,
  email,
  created_at
FROM auth.users 
ORDER BY created_at DESC;

-- Step 2: After you see the user ID above, replace 'USER_ID_HERE' with the actual ID
-- For example, if the user ID is 'abc123', use that instead of 'USER_ID_HERE'

-- Step 3: Create a test booking for cancellation testing
INSERT INTO bookings (
  user_id,
  showtime_id,
  seats,
  total_amount,
  payment_status,
  booking_status,
  booking_reference
) VALUES (
  'USER_ID_HERE', -- Replace with the actual user ID from Step 1
  (SELECT id FROM showtimes WHERE movie_id = (SELECT id FROM movies WHERE title ILIKE '%minecraft%') LIMIT 1),
  '["A1", "A2"]',
  20.00,
  'completed',
  'confirmed',
  'QS-TEST-001'
);

-- Step 4: Verify the booking was created
SELECT 
  b.id as booking_id,
  b.booking_reference,
  b.booking_status,
  b.total_amount,
  m.title as movie,
  s.show_date,
  s.show_time,
  t.name as theater,
  t.location,
  b.seats
FROM bookings b
JOIN showtimes s ON b.showtime_id = s.id
JOIN movies m ON s.movie_id = m.id
JOIN theaters t ON s.theater_id = t.id
WHERE b.user_id = 'USER_ID_HERE' -- Replace with the actual user ID
ORDER BY b.created_at DESC; 