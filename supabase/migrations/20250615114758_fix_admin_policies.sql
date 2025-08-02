
-- Create a security definer function to check if user is admin
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
STABLE
AS $$
  SELECT COALESCE(
    (SELECT auth.users.raw_user_meta_data->>'user_type' = 'admin' 
     FROM auth.users 
     WHERE auth.users.id = auth.uid()),
    false
  );
$$;

-- Drop existing policies
DROP POLICY IF EXISTS "Admins can view all bookings" ON public.bookings;
DROP POLICY IF EXISTS "Users can view their own bookings" ON public.bookings;
DROP POLICY IF EXISTS "Admins can update any booking" ON public.bookings;

-- Recreate policies using the security definer function
CREATE POLICY "Admins can view all bookings" 
ON public.bookings 
FOR SELECT 
TO authenticated 
USING (public.is_admin());

-- Create combined policy for users to see their own bookings OR admins to see all
CREATE POLICY "Users can view their own bookings" 
ON public.bookings 
FOR SELECT 
TO authenticated 
USING (user_id = auth.uid() OR public.is_admin());

-- Recreate admin update policy with security definer function
CREATE POLICY "Admins can update any booking" 
ON public.bookings 
FOR UPDATE 
TO authenticated 
USING (public.is_admin());
