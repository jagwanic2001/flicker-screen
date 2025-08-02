-- Debug query to check current seat status for all showtimes
SELECT 
  s.id as showtime_id,
  s.show_date,
  s.show_time,
  m.title as movie_title,
  t.name as theater_name,
  s.available_seats,
  s.occupied_seats,
  jsonb_array_length(s.available_seats) as available_count,
  jsonb_array_length(s.occupied_seats) as occupied_count
FROM showtimes s
JOIN movies m ON s.movie_id = m.id
JOIN theaters t ON s.theater_id = t.id
WHERE s.show_date = '2025-06-15'
ORDER BY s.show_time;

-- Check specific showtime for 20:00
SELECT 
  s.id as showtime_id,
  s.show_date,
  s.show_time,
  m.title as movie_title,
  t.name as theater_name,
  s.available_seats,
  s.occupied_seats,
  jsonb_array_length(s.available_seats) as available_count,
  jsonb_array_length(s.occupied_seats) as occupied_count
FROM showtimes s
JOIN movies m ON s.movie_id = m.id
JOIN theaters t ON s.theater_id = t.id
WHERE s.show_date = '2025-06-15' 
  AND s.show_time = '20:00:00'
ORDER BY m.title;

-- Check all bookings for today
SELECT 
  b.id as booking_id,
  b.booking_reference,
  b.seats,
  b.booking_status,
  b.created_at,
  s.show_date,
  s.show_time,
  m.title as movie_title,
  t.name as theater_name
FROM bookings b
JOIN showtimes s ON b.showtime_id = s.id
JOIN movies m ON s.movie_id = m.id
JOIN theaters t ON s.theater_id = t.id
WHERE s.show_date = '2025-06-15'
ORDER BY b.created_at DESC;

-- Check if A1 is in any occupied_seats arrays
SELECT 
  s.id as showtime_id,
  s.show_date,
  s.show_time,
  m.title as movie_title,
  t.name as theater_name,
  s.occupied_seats,
  CASE 
    WHEN s.occupied_seats @> '["A1"]'::jsonb THEN 'A1 is occupied'
    ELSE 'A1 is not occupied'
  END as a1_status
FROM showtimes s
JOIN movies m ON s.movie_id = m.id
JOIN theaters t ON s.theater_id = t.id
WHERE s.show_date = '2025-06-15'
  AND s.show_time = '20:00:00'; 