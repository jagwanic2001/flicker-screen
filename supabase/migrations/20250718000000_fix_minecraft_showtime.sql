-- Migration to fix A Minecraft Movie showtime date
UPDATE showtimes
SET show_date = '2025-07-08'
WHERE show_date = '2025-07-20'
  AND movie_id = '685b692a-3a1e-4c3b-8c95-d649834468f8'; 