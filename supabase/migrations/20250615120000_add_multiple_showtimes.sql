
-- Add more showtimes for multiple dates and times
DELETE FROM public.showtimes;

-- Insert showtimes for the next 7 days with multiple show times
INSERT INTO public.showtimes (movie_id, theater_id, show_date, show_time, available_seats) 
SELECT 
  m.id,
  t.id,
  (CURRENT_DATE + interval '1 day' * generate_series(0, 6))::date,
  time_slot,
  '["A1","A2","A3","A4","A5","A6","A7","A8","A9","B1","B2","B3","B4","B5","B6","B7","B8","B9","C1","C2","C3","C4","C5","C6","C7","C8","C9","D1","D2","D3","D4","D5","D6","D7","D8","D9","E1","E2","E3","E4","E5","E6","E7","E8","E9","F1","F2","F3","F4","F5","F6","F7","F8","F9","G1","G2","G3","G4","G5","G6","G7","G8","G9","H1","H2","H3","H4","H5","H6","H7","H8","H9","I1","I2","I3","I4","I5","I6","I7","I8","I9","J1","J2","J3","J4","J5","J6","J7","J8","J9"]'::jsonb
FROM public.movies m
CROSS JOIN public.theaters t
CROSS JOIN (VALUES 
  (time '14:30'),
  (time '15:30'), 
  (time '16:30'),
  (time '17:30')
) AS times(time_slot)
WHERE m.status = 'now_showing';
