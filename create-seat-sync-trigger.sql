-- Create a database trigger to automatically sync seat data when bookings change
-- This ensures seat availability is always up-to-date

-- First, create the trigger function
CREATE OR REPLACE FUNCTION sync_seats_on_booking_change()
RETURNS TRIGGER AS $$
BEGIN
  -- Call the edge function to handle seat synchronization
  -- This will be called automatically whenever a booking is inserted, updated, or deleted
  
  IF TG_OP = 'INSERT' THEN
    -- New booking created
    PERFORM net.http_post(
      url := 'https://your-project-ref.supabase.co/functions/v1/sync-seats-on-booking',
      headers := jsonb_build_object(
        'Content-Type', 'application/json',
        'Authorization', 'Bearer ' || current_setting('app.settings.service_role_key')
      ),
      body := jsonb_build_object(
        'record', to_jsonb(NEW),
        'old_record', NULL,
        'type', 'INSERT'
      )
    );
    RETURN NEW;
    
  ELSIF TG_OP = 'UPDATE' THEN
    -- Booking updated
    PERFORM net.http_post(
      url := 'https://your-project-ref.supabase.co/functions/v1/sync-seats-on-booking',
      headers := jsonb_build_object(
        'Content-Type', 'application/json',
        'Authorization', 'Bearer ' || current_setting('app.settings.service_role_key')
      ),
      body := jsonb_build_object(
        'record', to_jsonb(NEW),
        'old_record', to_jsonb(OLD),
        'type', 'UPDATE'
      )
    );
    RETURN NEW;
    
  ELSIF TG_OP = 'DELETE' THEN
    -- Booking deleted
    PERFORM net.http_post(
      url := 'https://your-project-ref.supabase.co/functions/v1/sync-seats-on-booking',
      headers := jsonb_build_object(
        'Content-Type', 'application/json',
        'Authorization', 'Bearer ' || current_setting('app.settings.service_role_key')
      ),
      body := jsonb_build_object(
        'record', NULL,
        'old_record', to_jsonb(OLD),
        'type', 'DELETE'
      )
    );
    RETURN OLD;
  END IF;
  
  RETURN NULL;
END;
$$ LANGUAGE plpgsql;

-- Create the trigger on the bookings table
DROP TRIGGER IF EXISTS trigger_sync_seats_on_booking_change ON bookings;

CREATE TRIGGER trigger_sync_seats_on_booking_change
  AFTER INSERT OR UPDATE OR DELETE ON bookings
  FOR EACH ROW
  EXECUTE FUNCTION sync_seats_on_booking_change();

-- Alternative: Simple trigger that directly updates seat data without calling edge function
-- This is more reliable as it doesn't depend on external HTTP calls

CREATE OR REPLACE FUNCTION sync_seats_directly()
RETURNS TRIGGER AS $$
DECLARE
  seats_array TEXT[];
  available_seats TEXT[];
  occupied_seats TEXT[];
  updated_available TEXT[];
  updated_occupied TEXT[];
BEGIN
  -- Parse seats from the booking
  IF TG_OP = 'INSERT' OR TG_OP = 'UPDATE' THEN
    -- Convert seats to array
    IF NEW.seats IS NOT NULL THEN
      IF jsonb_typeof(NEW.seats) = 'array' THEN
        seats_array := array(SELECT jsonb_array_elements_text(NEW.seats));
      ELSE
        seats_array := ARRAY[NEW.seats::text];
      END IF;
    ELSE
      seats_array := ARRAY[]::TEXT[];
    END IF;
    
    -- Only process if there are seats and booking is confirmed
    IF array_length(seats_array, 1) > 0 AND NEW.booking_status = 'confirmed' THEN
      -- Get current seat data
      SELECT 
        CASE 
          WHEN jsonb_typeof(available_seats) = 'array' 
          THEN array(SELECT jsonb_array_elements_text(available_seats))
          ELSE ARRAY[]::TEXT[]
        END,
        CASE 
          WHEN jsonb_typeof(occupied_seats) = 'array' 
          THEN array(SELECT jsonb_array_elements_text(occupied_seats))
          ELSE ARRAY[]::TEXT[]
        END
      INTO available_seats, occupied_seats
      FROM showtimes 
      WHERE id = NEW.showtime_id;
      
      -- Update seat arrays
      IF TG_OP = 'INSERT' THEN
        -- Remove seats from available, add to occupied
        updated_available := array_remove(available_seats, ALL);
        updated_occupied := array_append(occupied_seats, ALL);
        
        -- Remove each booked seat from available
        FOREACH seat IN ARRAY seats_array
        LOOP
          updated_available := array_remove(updated_available, seat);
          updated_occupied := array_append(updated_occupied, seat);
        END LOOP;
        
      ELSIF TG_OP = 'UPDATE' THEN
        -- Handle seat changes
        IF OLD.seats IS NOT NULL THEN
          DECLARE
            old_seats_array TEXT[];
          BEGIN
            IF jsonb_typeof(OLD.seats) = 'array' THEN
              old_seats_array := array(SELECT jsonb_array_elements_text(OLD.seats));
            ELSE
              old_seats_array := ARRAY[OLD.seats::text];
            END IF;
            
            -- Start with current state
            updated_available := available_seats;
            updated_occupied := occupied_seats;
            
            -- Remove old seats from occupied, add back to available
            FOREACH seat IN ARRAY old_seats_array
            LOOP
              updated_occupied := array_remove(updated_occupied, seat);
              updated_available := array_append(updated_available, seat);
            END LOOP;
            
            -- Remove new seats from available, add to occupied
            FOREACH seat IN ARRAY seats_array
            LOOP
              updated_available := array_remove(updated_available, seat);
              updated_occupied := array_append(updated_occupied, seat);
            END LOOP;
          END;
        ELSE
          -- No old seats, just add new ones
          updated_available := available_seats;
          updated_occupied := occupied_seats;
          
          FOREACH seat IN ARRAY seats_array
          LOOP
            updated_available := array_remove(updated_available, seat);
            updated_occupied := array_append(updated_occupied, seat);
          END LOOP;
        END IF;
      END IF;
      
      -- Update the showtime
      UPDATE showtimes 
      SET 
        available_seats = to_jsonb(updated_available),
        occupied_seats = to_jsonb(updated_occupied)
      WHERE id = NEW.showtime_id;
    END IF;
    
    RETURN NEW;
    
  ELSIF TG_OP = 'DELETE' THEN
    -- Handle booking deletion
    IF OLD.seats IS NOT NULL THEN
      IF jsonb_typeof(OLD.seats) = 'array' THEN
        seats_array := array(SELECT jsonb_array_elements_text(OLD.seats));
      ELSE
        seats_array := ARRAY[OLD.seats::text];
      END IF;
      
      IF array_length(seats_array, 1) > 0 THEN
        -- Get current seat data
        SELECT 
          CASE 
            WHEN jsonb_typeof(available_seats) = 'array' 
            THEN array(SELECT jsonb_array_elements_text(available_seats))
            ELSE ARRAY[]::TEXT[]
          END,
          CASE 
            WHEN jsonb_typeof(occupied_seats) = 'array' 
            THEN array(SELECT jsonb_array_elements_text(occupied_seats))
            ELSE ARRAY[]::TEXT[]
          END
        INTO available_seats, occupied_seats
        FROM showtimes 
        WHERE id = OLD.showtime_id;
        
        -- Remove seats from occupied, add back to available
        updated_occupied := occupied_seats;
        updated_available := available_seats;
        
        FOREACH seat IN ARRAY seats_array
        LOOP
          updated_occupied := array_remove(updated_occupied, seat);
          updated_available := array_append(updated_available, seat);
        END LOOP;
        
        -- Update the showtime
        UPDATE showtimes 
        SET 
          available_seats = to_jsonb(updated_available),
          occupied_seats = to_jsonb(updated_occupied)
        WHERE id = OLD.showtime_id;
      END IF;
    END IF;
    
    RETURN OLD;
  END IF;
  
  RETURN NULL;
END;
$$ LANGUAGE plpgsql;

-- Create the direct trigger (this is the recommended approach)
DROP TRIGGER IF EXISTS trigger_sync_seats_directly ON bookings;

CREATE TRIGGER trigger_sync_seats_directly
  AFTER INSERT OR UPDATE OR DELETE ON bookings
  FOR EACH ROW
  EXECUTE FUNCTION sync_seats_directly();

-- Verify the trigger was created
SELECT 
  trigger_name,
  event_manipulation,
  action_timing,
  action_statement
FROM information_schema.triggers 
WHERE trigger_name LIKE '%sync_seats%'; 