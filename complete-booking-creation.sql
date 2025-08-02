-- =====================================================
-- COMPLETE BOOKING CREATION SCRIPT
-- =====================================================

-- STEP 1: Get your User ID
-- Run this first to see all users:
SELECT 
  id as user_id,
  email,
  created_at
FROM auth.users 
ORDER BY created_at DESC;

-- STEP 2: Copy the user_id from the result above
-- Replace 'YOUR_USER_ID_HERE' in the script below with the actual ID

-- STEP 3: Create the test booking
INSERT INTO bookings (
  user_id,
  showtime_id,
  seats,
  total_amount,
  payment_status,
  booking_status,
  booking_reference
) VALUES (
  'YOUR_USER_ID_HERE', -- ⚠️ REPLACE THIS WITH YOUR ACTUAL USER ID
  (SELECT id FROM showtimes WHERE movie_id = (SELECT id FROM movies WHERE title ILIKE '%minecraft%') LIMIT 1),
  '["A1", "A2"]',
  20.00,
  'completed',
  'confirmed',
  'QS-TEST-001'
);

-- STEP 4: Verify the booking was created successfully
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
WHERE b.user_id = 'YOUR_USER_ID_HERE' -- ⚠️ REPLACE THIS WITH YOUR ACTUAL USER ID
ORDER BY b.created_at DESC;

-- =====================================================
-- EXAMPLE WITH SAMPLE USER ID:
-- =====================================================
-- If your user ID is: 12345678-1234-1234-1234-123456789abc
-- Then the script would look like this:

/*
INSERT INTO bookings (
  user_id,
  showtime_id,
  seats,
  total_amount,
  payment_status,
  booking_status,
  booking_reference
) VALUES (
  '12345678-1234-1234-1234-123456789abc',
  (SELECT id FROM showtimes WHERE movie_id = (SELECT id FROM movies WHERE title ILIKE '%minecraft%') LIMIT 1),
  '["A1", "A2"]',
  20.00,
  'completed',
  'confirmed',
  'QS-TEST-001'
);
*/ 