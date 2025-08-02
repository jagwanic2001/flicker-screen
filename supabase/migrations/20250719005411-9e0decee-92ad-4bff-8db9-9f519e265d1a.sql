-- Update showtimes to only keep the requested time slots: 14:30, 18:00, and 20:00
-- First delete all showtimes that don't match these times
DELETE FROM showtimes WHERE show_time NOT IN ('14:30:00', '18:00:00', '20:00:00');

-- Now add new showtimes for the requested time slots for all movies across theaters
-- Get current date for future dates
INSERT INTO showtimes (movie_id, theater_id, show_date, show_time, available_seats, occupied_seats)
SELECT 
  m.id as movie_id,
  t.id as theater_id,
  DATE(NOW() + INTERVAL '1 day') as show_date,
  time_slot.show_time,
  ARRAY(SELECT chr(ascii('A') + row_num) || seat_num::text 
        FROM generate_series(0, 9) row_num, 
             generate_series(1, 10) seat_num) as available_seats,
  '[]'::jsonb as occupied_seats
FROM movies m
CROSS JOIN theaters t
CROSS JOIN (VALUES ('14:30:00'::time), ('18:00:00'::time), ('20:00:00'::time)) as time_slot(show_time)
WHERE NOT EXISTS (
  SELECT 1 FROM showtimes s 
  WHERE s.movie_id = m.id 
    AND s.theater_id = t.id 
    AND s.show_date = DATE(NOW() + INTERVAL '1 day')
    AND s.show_time = time_slot.show_time
);

-- Add more dates for the next week with the same time slots
INSERT INTO showtimes (movie_id, theater_id, show_date, show_time, available_seats, occupied_seats)
SELECT 
  m.id as movie_id,
  t.id as theater_id,
  (DATE(NOW()) + INTERVAL (day_offset::text || ' days')::interval)::date as show_date,
  time_slot.show_time,
  ARRAY(SELECT chr(ascii('A') + row_num) || seat_num::text 
        FROM generate_series(0, 9) row_num, 
             generate_series(1, 10) seat_num) as available_seats,
  '[]'::jsonb as occupied_seats
FROM movies m
CROSS JOIN theaters t
CROSS JOIN (VALUES ('14:30:00'::time), ('18:00:00'::time), ('20:00:00'::time)) as time_slot(show_time)
CROSS JOIN generate_series(2, 7) as day_offset
WHERE NOT EXISTS (
  SELECT 1 FROM showtimes s 
  WHERE s.movie_id = m.id 
    AND s.theater_id = t.id 
    AND s.show_date = (DATE(NOW()) + INTERVAL (day_offset::text || ' days')::interval)::date
    AND s.show_time = time_slot.show_time
);