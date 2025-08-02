
-- Create movies table
CREATE TABLE public.movies (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  title TEXT NOT NULL,
  description TEXT,
  genre TEXT NOT NULL,
  duration INTEGER NOT NULL, -- duration in minutes
  rating DECIMAL(3,1) DEFAULT 0,
  release_date DATE NOT NULL,
  poster_url TEXT,
  status TEXT NOT NULL DEFAULT 'coming_soon' CHECK (status IN ('now_showing', 'coming_soon', 'ended')),
  price DECIMAL(10,2) NOT NULL DEFAULT 23.00,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create theaters table
CREATE TABLE public.theaters (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT NOT NULL,
  location TEXT NOT NULL,
  total_seats INTEGER NOT NULL DEFAULT 90,
  rows_config JSONB NOT NULL DEFAULT '{"rows": ["A","B","C","D","E","F","G","H","I","J"], "seatsPerRow": 9}',
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create showtimes table
CREATE TABLE public.showtimes (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  movie_id UUID REFERENCES public.movies(id) ON DELETE CASCADE NOT NULL,
  theater_id UUID REFERENCES public.theaters(id) ON DELETE CASCADE NOT NULL,
  show_date DATE NOT NULL,
  show_time TIME NOT NULL,
  available_seats JSONB NOT NULL DEFAULT '[]', -- array of available seat IDs
  occupied_seats JSONB NOT NULL DEFAULT '[]', -- array of occupied seat IDs
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create user profiles table
CREATE TABLE public.profiles (
  id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE PRIMARY KEY,
  email TEXT NOT NULL,
  full_name TEXT,
  phone TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create bookings table
CREATE TABLE public.bookings (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE NOT NULL,
  showtime_id UUID REFERENCES public.showtimes(id) ON DELETE CASCADE NOT NULL,
  seats JSONB NOT NULL, -- array of booked seat IDs
  total_amount DECIMAL(10,2) NOT NULL,
  booking_status TEXT NOT NULL DEFAULT 'confirmed' CHECK (booking_status IN ('pending', 'confirmed', 'cancelled')),
  payment_status TEXT NOT NULL DEFAULT 'pending' CHECK (payment_status IN ('pending', 'completed', 'failed', 'refunded')),
  booking_reference TEXT UNIQUE NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable Row Level Security
ALTER TABLE public.movies ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.theaters ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.showtimes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bookings ENABLE ROW LEVEL SECURITY;

-- Create policies for movies (public read, admin write)
CREATE POLICY "Anyone can view movies" 
  ON public.movies 
  FOR SELECT 
  USING (true);

CREATE POLICY "Authenticated users can manage movies" 
  ON public.movies 
  FOR ALL 
  USING (auth.role() = 'authenticated');

-- Create policies for theaters (public read, admin write)
CREATE POLICY "Anyone can view theaters" 
  ON public.theaters 
  FOR SELECT 
  USING (true);

CREATE POLICY "Authenticated users can manage theaters" 
  ON public.theaters 
  FOR ALL 
  USING (auth.role() = 'authenticated');

-- Create policies for showtimes (public read, admin write)
CREATE POLICY "Anyone can view showtimes" 
  ON public.showtimes 
  FOR SELECT 
  USING (true);

CREATE POLICY "Authenticated users can manage showtimes" 
  ON public.showtimes 
  FOR ALL 
  USING (auth.role() = 'authenticated');

-- Create policies for profiles (users can only see/edit their own)
CREATE POLICY "Users can view their own profile" 
  ON public.profiles 
  FOR SELECT 
  USING (auth.uid() = id);

CREATE POLICY "Users can update their own profile" 
  ON public.profiles 
  FOR UPDATE 
  USING (auth.uid() = id);

CREATE POLICY "Users can insert their own profile" 
  ON public.profiles 
  FOR INSERT 
  WITH CHECK (auth.uid() = id);

-- Create policies for bookings (users can only see their own bookings)
CREATE POLICY "Users can view their own bookings" 
  ON public.bookings 
  FOR SELECT 
  USING (auth.uid() = user_id);

CREATE POLICY "Users can create their own bookings" 
  ON public.bookings 
  FOR INSERT 
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own bookings" 
  ON public.bookings 
  FOR UPDATE 
  USING (auth.uid() = user_id);

-- Insert sample data
INSERT INTO public.theaters (name, location) VALUES 
('QuickShow Cinema 1', 'Downtown Mall'),
('QuickShow Cinema 2', 'City Center');

INSERT INTO public.movies (title, description, genre, duration, rating, release_date, status, price) VALUES 
('The Accountant²', 'Action-packed sequel featuring mathematical precision and thrilling combat sequences.', 'Action/Thriller', 133, 7.1, '2025-05-01', 'now_showing', 23.00),
('A Minecraft Movie', 'Family-friendly adventure in the blocky world of Minecraft with endless possibilities.', 'Family/Comedy', 101, 6.5, '2025-03-31', 'now_showing', 23.00),
('How to Train Your Dragon', 'Epic fantasy adventure about friendship between a young Viking and a dragon.', 'Action/Family', 125, 7.6, '2025-06-15', 'coming_soon', 25.00),
('Final Destination: Bloodlines', 'Horror thriller with supernatural elements and edge-of-your-seat suspense.', 'Horror/Thriller', 108, 7.0, '2025-05-14', 'now_showing', 23.00),
('STRAW', 'Mysterious drama that will keep you guessing until the very end.', 'Drama/Mystery', 112, 8.4, '2025-06-05', 'now_showing', 23.00);

-- Insert sample showtimes
INSERT INTO public.showtimes (movie_id, theater_id, show_date, show_time, available_seats) 
SELECT 
  m.id,
  t.id,
  '2025-06-15'::date,
  time '14:30',
  '["A1","A2","A3","A4","A5","A6","A7","A8","A9","B1","B2","B3","B4","B5","B6","B7","B8","B9","C1","C2","C3","C4","C5","C6","C7","C8","C9","D1","D2","D3","D4","D5","D6","D7","D8","D9","E1","E2","E3","E4","E5","E6","E7","E8","E9","F1","F2","F3","F4","F5","F6","F7","F8","F9","G1","G2","G3","G4","G5","G6","G7","G8","G9","H1","H2","H3","H4","H5","H6","H7","H8","H9","I1","I2","I3","I4","I5","I6","I7","I8","I9","J1","J2","J3","J4","J5","J6","J7","J8","J9"]'::jsonb
FROM public.movies m
CROSS JOIN public.theaters t
WHERE m.status = 'now_showing'
LIMIT 10;

INSERT INTO public.showtimes (movie_id, theater_id, show_date, show_time, available_seats) 
SELECT 
  m.id,
  t.id,
  '2025-06-15'::date,
  time '17:30',
  '["A1","A2","A3","A4","A5","A6","A7","A8","A9","B1","B2","B3","B4","B5","B6","B7","B8","B9","C1","C2","C3","C4","C5","C6","C7","C8","C9","D1","D2","D3","D4","D5","D6","D7","D8","D9","E1","E2","E3","E4","E5","E6","E7","E8","E9","F1","F2","F3","F4","F5","F6","F7","F8","F9","G1","G2","G3","G4","G5","G6","G7","G8","G9","H1","H2","H3","H4","H5","H6","H7","H8","H9","I1","I2","I3","I4","I5","I6","I7","I8","I9","J1","J2","J3","J4","J5","J6","J7","J8","J9"]'::jsonb
FROM public.movies m
CROSS JOIN public.theaters t
WHERE m.status = 'now_showing'
LIMIT 10;

-- Create function to generate booking reference
CREATE OR REPLACE FUNCTION generate_booking_reference()
RETURNS TEXT
LANGUAGE plpgsql
AS $$
BEGIN
  RETURN 'QS-' || TO_CHAR(NOW(), 'YYYYMMDD') || '-' || LPAD(FLOOR(RANDOM() * 10000)::TEXT, 4, '0');
END;
$$;

-- Create trigger to auto-generate booking reference
CREATE OR REPLACE FUNCTION set_booking_reference()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  IF NEW.booking_reference IS NULL THEN
    NEW.booking_reference := generate_booking_reference();
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER set_booking_reference_trigger
  BEFORE INSERT ON public.bookings
  FOR EACH ROW
  EXECUTE FUNCTION set_booking_reference();

-- Create function to handle new user
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER SET search_path = ''
AS $$
BEGIN
  INSERT INTO public.profiles (id, email, full_name)
  VALUES (
    NEW.id,
    NEW.email,
    COALESCE(NEW.raw_user_meta_data->>'full_name', NEW.email)
  );
  RETURN NEW;
END;
$$;

-- Create trigger for new user
CREATE OR REPLACE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();
