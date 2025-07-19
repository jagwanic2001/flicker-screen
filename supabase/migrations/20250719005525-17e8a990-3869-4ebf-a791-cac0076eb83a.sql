-- Update showtimes to only keep the requested time slots: 14:30, 18:00, and 20:00
-- First delete all showtimes that don't match these times
DELETE FROM showtimes WHERE show_time NOT IN ('14:30:00', '18:00:00', '20:00:00');

-- Now add new showtimes for the requested time slots for all movies across theaters
-- Add showtimes for tomorrow
INSERT INTO showtimes (movie_id, theater_id, show_date, show_time, available_seats, occupied_seats)
SELECT 
  m.id as movie_id,
  t.id as theater_id,
  CURRENT_DATE + INTERVAL '1 day' as show_date,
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
    AND s.show_date = CURRENT_DATE + INTERVAL '1 day'
    AND s.show_time = time_slot.show_time
);

-- Add showtimes for the next 6 days
INSERT INTO showtimes (movie_id, theater_id, show_date, show_time, available_seats, occupied_seats)
SELECT 
  m.id as movie_id,
  t.id as theater_id,
  CURRENT_DATE + INTERVAL '2 days' as show_date,
  time_slot.show_time,
  ARRAY(SELECT chr(ascii('A') + row_num) || seat_num::text 
        FROM generate_series(0, 9) row_num, 
             generate_series(1, 10) seat_num) as available_seats,
  '[]'::jsonb as occupied_seats
FROM movies m
CROSS JOIN theaters t
CROSS JOIN (VALUES ('14:30:00'::time), ('18:00:00'::time), ('20:00:00'::time)) as time_slot(show_time);

INSERT INTO showtimes (movie_id, theater_id, show_date, show_time, available_seats, occupied_seats)
SELECT 
  m.id as movie_id,
  t.id as theater_id,
  CURRENT_DATE + INTERVAL '3 days' as show_date,
  time_slot.show_time,
  ARRAY(SELECT chr(ascii('A') + row_num) || seat_num::text 
        FROM generate_series(0, 9) row_num, 
             generate_series(1, 10) seat_num) as available_seats,
  '[]'::jsonb as occupied_seats
FROM movies m
CROSS JOIN theaters t
CROSS JOIN (VALUES ('14:30:00'::time), ('18:00:00'::time), ('20:00:00'::time)) as time_slot(show_time);

INSERT INTO showtimes (movie_id, theater_id, show_date, show_time, available_seats, occupied_seats)
SELECT 
  m.id as movie_id,
  t.id as theater_id,
  CURRENT_DATE + INTERVAL '4 days' as show_date,
  time_slot.show_time,
  ARRAY(SELECT chr(ascii('A') + row_num) || seat_num::text 
        FROM generate_series(0, 9) row_num, 
             generate_series(1, 10) seat_num) as available_seats,
  '[]'::jsonb as occupied_seats
FROM movies m
CROSS JOIN theaters t
CROSS JOIN (VALUES ('14:30:00'::time), ('18:00:00'::time), ('20:00:00'::time)) as time_slot(show_time);

INSERT INTO showtimes (movie_id, theater_id, show_date, show_time, available_seats, occupied_seats)
SELECT 
  m.id as movie_id,
  t.id as theater_id,
  CURRENT_DATE + INTERVAL '5 days' as show_date,
  time_slot.show_time,
  ARRAY(SELECT chr(ascii('A') + row_num) || seat_num::text 
        FROM generate_series(0, 9) row_num, 
             generate_series(1, 10) seat_num) as available_seats,
  '[]'::jsonb as occupied_seats
FROM movies m
CROSS JOIN theaters t
CROSS JOIN (VALUES ('14:30:00'::time), ('18:00:00'::time), ('20:00:00'::time)) as time_slot(show_time);

INSERT INTO showtimes (movie_id, theater_id, show_date, show_time, available_seats, occupied_seats)
SELECT 
  m.id as movie_id,
  t.id as theater_id,
  CURRENT_DATE + INTERVAL '6 days' as show_date,
  time_slot.show_time,
  ARRAY(SELECT chr(ascii('A') + row_num) || seat_num::text 
        FROM generate_series(0, 9) row_num, 
             generate_series(1, 10) seat_num) as available_seats,
  '[]'::jsonb as occupied_seats
FROM movies m
CROSS JOIN theaters t
CROSS JOIN (VALUES ('14:30:00'::time), ('18:00:00'::time), ('20:00:00'::time)) as time_slot(show_time);

INSERT INTO showtimes (movie_id, theater_id, show_date, show_time, available_seats, occupied_seats)
SELECT 
  m.id as movie_id,
  t.id as theater_id,
  CURRENT_DATE + INTERVAL '7 days' as show_date,
  time_slot.show_time,
  ARRAY(SELECT chr(ascii('A') + row_num) || seat_num::text 
        FROM generate_series(0, 9) row_num, 
             generate_series(1, 10) seat_num) as available_seats,
  '[]'::jsonb as occupied_seats
FROM movies m
CROSS JOIN theaters t
CROSS JOIN (VALUES ('14:30:00'::time), ('18:00:00'::time), ('20:00:00'::time)) as time_slot(show_time);