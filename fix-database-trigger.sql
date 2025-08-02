-- Fix database trigger to avoid column ambiguity
-- Drop existing triggers and functions
DROP TRIGGER IF EXISTS trigger_sync_seats_on_booking ON bookings;
DROP TRIGGER IF EXISTS trigger_sync_seats_directly ON bookings;
DROP TRIGGER IF EXISTS trigger_sync_seats_on_booking_change ON bookings;

DROP FUNCTION IF EXISTS sync_seats_on_booking();
DROP FUNCTION IF EXISTS sync_seats_directly();
DROP FUNCTION IF EXISTS sync_seats_on_booking_change();

-- Create a simple trigger function that avoids column ambiguity
CREATE OR REPLACE FUNCTION sync_seats_on_booking()
RETURNS TRIGGER AS $$
DECLARE
  seats_array TEXT[];
  current_available_seats TEXT[];
  current_occupied_seats TEXT[];
  updated_available_seats TEXT[];
  updated_occupied_seats TEXT[];
  seat TEXT;
BEGIN
  -- Only process confirmed bookings
  IF (TG_OP = 'INSERT' OR TG_OP = 'UPDATE') AND NEW.booking_status != 'confirmed' THEN
    RETURN COALESCE(NEW, OLD);
  END IF;

  -- Handle INSERT (new booking)
  IF TG_OP = 'INSERT' THEN
    -- Parse seats from the new booking
    IF NEW.seats IS NOT NULL THEN
      IF jsonb_typeof(NEW.seats) = 'array' THEN
        seats_array := array(SELECT jsonb_array_elements_text(NEW.seats));
      ELSE
        seats_array := ARRAY[NEW.seats::text];
      END IF;
    ELSE
      seats_array := ARRAY[]::TEXT[];
    END IF;

    -- Only process if there are seats
    IF array_length(seats_array, 1) > 0 THEN
      -- Get current seat data with explicit column references
      SELECT 
        CASE 
          WHEN jsonb_typeof(s.available_seats) = 'array' 
          THEN array(SELECT jsonb_array_elements_text(s.available_seats))
          ELSE ARRAY[]::TEXT[]
        END,
        CASE 
          WHEN jsonb_typeof(s.occupied_seats) = 'array' 
          THEN array(SELECT jsonb_array_elements_text(s.occupied_seats))
          ELSE ARRAY[]::TEXT[]
        END
      INTO current_available_seats, current_occupied_seats
      FROM showtimes s
      WHERE s.id = NEW.showtime_id;

      -- Start with current state
      updated_available_seats := current_available_seats;
      updated_occupied_seats := current_occupied_seats;

      -- Remove each booked seat from available and add to occupied
      FOREACH seat IN ARRAY seats_array
      LOOP
        updated_available_seats := array_remove(updated_available_seats, seat);
        updated_occupied_seats := array_append(updated_occupied_seats, seat);
      END LOOP;

      -- Update the showtime with explicit column references
      UPDATE showtimes s
      SET 
        available_seats = to_jsonb(updated_available_seats),
        occupied_seats = to_jsonb(updated_occupied_seats)
      WHERE s.id = NEW.showtime_id;
    END IF;

    RETURN NEW;

  -- Handle UPDATE (booking modified)
  ELSIF TG_OP = 'UPDATE' THEN
    -- Parse old and new seats
    DECLARE
      old_seats_array TEXT[];
      new_seats_array TEXT[];
    BEGIN
      -- Parse old seats
      IF OLD.seats IS NOT NULL THEN
        IF jsonb_typeof(OLD.seats) = 'array' THEN
          old_seats_array := array(SELECT jsonb_array_elements_text(OLD.seats));
        ELSE
          old_seats_array := ARRAY[OLD.seats::text];
        END IF;
      ELSE
        old_seats_array := ARRAY[]::TEXT[];
      END IF;

      -- Parse new seats
      IF NEW.seats IS NOT NULL THEN
        IF jsonb_typeof(NEW.seats) = 'array' THEN
          new_seats_array := array(SELECT jsonb_array_elements_text(NEW.seats));
        ELSE
          new_seats_array := ARRAY[NEW.seats::text];
        END IF;
      ELSE
        new_seats_array := ARRAY[]::TEXT[];
      END IF;

      -- Only process if seats changed
      IF array_length(old_seats_array, 1) != array_length(new_seats_array, 1) OR 
         NOT (old_seats_array @> new_seats_array AND new_seats_array @> old_seats_array) THEN
        
        -- Get current seat data with explicit column references
        SELECT 
          CASE 
            WHEN jsonb_typeof(s.available_seats) = 'array' 
            THEN array(SELECT jsonb_array_elements_text(s.available_seats))
            ELSE ARRAY[]::TEXT[]
          END,
          CASE 
            WHEN jsonb_typeof(s.occupied_seats) = 'array' 
            THEN array(SELECT jsonb_array_elements_text(s.occupied_seats))
            ELSE ARRAY[]::TEXT[]
          END
        INTO current_available_seats, current_occupied_seats
        FROM showtimes s
        WHERE s.id = NEW.showtime_id;

        -- Start with current state
        updated_available_seats := current_available_seats;
        updated_occupied_seats := current_occupied_seats;

        -- Remove old seats from occupied and add back to available
        FOREACH seat IN ARRAY old_seats_array
        LOOP
          updated_occupied_seats := array_remove(updated_occupied_seats, seat);
          updated_available_seats := array_append(updated_available_seats, seat);
        END LOOP;

        -- Remove new seats from available and add to occupied
        FOREACH seat IN ARRAY new_seats_array
        LOOP
          updated_available_seats := array_remove(updated_available_seats, seat);
          updated_occupied_seats := array_append(updated_occupied_seats, seat);
        END LOOP;

        -- Update the showtime with explicit column references
        UPDATE showtimes s
        SET 
          available_seats = to_jsonb(updated_available_seats),
          occupied_seats = to_jsonb(updated_occupied_seats)
        WHERE s.id = NEW.showtime_id;
      END IF;
    END;

    RETURN NEW;

  -- Handle DELETE (booking cancelled)
  ELSIF TG_OP = 'DELETE' THEN
    -- Parse seats from the deleted booking
    IF OLD.seats IS NOT NULL THEN
      IF jsonb_typeof(OLD.seats) = 'array' THEN
        seats_array := array(SELECT jsonb_array_elements_text(OLD.seats));
      ELSE
        seats_array := ARRAY[OLD.seats::text];
      END IF;
    ELSE
      seats_array := ARRAY[]::TEXT[];
    END IF;

    -- Only process if there are seats
    IF array_length(seats_array, 1) > 0 THEN
      -- Get current seat data with explicit column references
      SELECT 
        CASE 
          WHEN jsonb_typeof(s.available_seats) = 'array' 
          THEN array(SELECT jsonb_array_elements_text(s.available_seats))
          ELSE ARRAY[]::TEXT[]
        END,
        CASE 
          WHEN jsonb_typeof(s.occupied_seats) = 'array' 
          THEN array(SELECT jsonb_array_elements_text(s.occupied_seats))
          ELSE ARRAY[]::TEXT[]
        END
      INTO current_available_seats, current_occupied_seats
      FROM showtimes s
      WHERE s.id = OLD.showtime_id;

      -- Start with current state
      updated_available_seats := current_available_seats;
      updated_occupied_seats := current_occupied_seats;

      -- Remove seats from occupied and add back to available
      FOREACH seat IN ARRAY seats_array
      LOOP
        updated_occupied_seats := array_remove(updated_occupied_seats, seat);
        updated_available_seats := array_append(updated_available_seats, seat);
      END LOOP;

      -- Update the showtime with explicit column references
      UPDATE showtimes s
      SET 
        available_seats = to_jsonb(updated_available_seats),
        occupied_seats = to_jsonb(updated_occupied_seats)
      WHERE s.id = OLD.showtime_id;
    END IF;

    RETURN OLD;
  END IF;

  RETURN COALESCE(NEW, OLD);
END;
$$ LANGUAGE plpgsql;

-- Create the trigger
CREATE TRIGGER trigger_sync_seats_on_booking
  AFTER INSERT OR UPDATE OR DELETE ON bookings
  FOR EACH ROW
  EXECUTE FUNCTION sync_seats_on_booking();

-- Verify the trigger was created
SELECT 
  'Trigger created successfully' as status,
  trigger_name,
  event_manipulation
FROM information_schema.triggers 
WHERE trigger_name = 'trigger_sync_seats_on_booking'; 