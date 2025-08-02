-- Fix seat configuration for all showtimes
-- Ensure all showtimes use only A-J rows (10 rows, 9 seats per row)

-- First, let's check what seat configurations exist
SELECT 
  id,
  show_date,
  show_time,
  jsonb_array_length(available_seats) as available_count,
  jsonb_array_length(occupied_seats) as occupied_count
FROM showtimes 
WHERE show_date = '2025-07-20';

-- Update all showtimes to use the correct seat configuration (A-J rows only)
UPDATE showtimes 
SET available_seats = '["A1","A2","A3","A4","A5","A6","A7","A8","A9","B1","B2","B3","B4","B5","B6","B7","B8","B9","C1","C2","C3","C4","C5","C6","C7","C8","C9","D1","D2","D3","D4","D5","D6","D7","D8","D9","E1","E2","E3","E4","E5","E6","E7","E8","E9","F1","F2","F3","F4","F5","F6","F7","F8","F9","G1","G2","G3","G4","G5","G6","G7","G8","G9","H1","H2","H3","H4","H5","H6","H7","H8","H9","I1","I2","I3","I4","I5","I6","I7","I8","I9","J1","J2","J3","J4","J5","J6","J7","J8","J9"]'::jsonb,
    occupied_seats = '[]'::jsonb
WHERE show_date = '2025-07-20';

-- Verify the update
SELECT 
  id,
  show_date,
  show_time,
  jsonb_array_length(available_seats) as available_count,
  jsonb_array_length(occupied_seats) as occupied_count,
  available_seats
FROM showtimes 
WHERE show_date = '2025-07-20'
LIMIT 5;

-- Check for any invalid seats in the updated data
SELECT 
  id,
  show_date,
  show_time,
  seat
FROM showtimes,
jsonb_array_elements_text(available_seats) as seat
WHERE show_date = '2025-07-20'
  AND seat[1] > 'J'
LIMIT 10; 