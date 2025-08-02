// =====================================================
// USER ID FINDER SCRIPT
// =====================================================
// Run this in your browser console on the AI Assistant page

console.log('🔍 Searching for your User ID...');

// Method 1: Check localStorage
const authToken = localStorage.getItem('supabase.auth.token');
if (authToken) {
  try {
    const userData = JSON.parse(authToken);
    const userId = userData.currentSession?.user?.id;
    if (userId) {
      console.log('✅ Found User ID:', userId);
      console.log('📧 Email:', userData.currentSession?.user?.email);
      
      // Generate the SQL code
      console.log('\n📋 Copy this SQL code to your Supabase SQL Editor:');
      console.log('='.repeat(60));
      console.log(`
-- Create test booking for cancellation testing
INSERT INTO bookings (
  user_id,
  showtime_id,
  seats,
  total_amount,
  payment_status,
  booking_status,
  booking_reference
) VALUES (
  '${userId}',
  (SELECT id FROM showtimes WHERE movie_id = (SELECT id FROM movies WHERE title ILIKE '%minecraft%') LIMIT 1),
  '["A1", "A2"]',
  20.00,
  'completed',
  'confirmed',
  'QS-TEST-001'
);

-- Verify the booking was created
SELECT 
  b.id as booking_id,
  b.booking_reference,
  b.booking_status,
  b.total_amount,
  m.title as movie,
  s.show_date,
  s.show_time,
  t.name as theater,
  t.location,
  b.seats
FROM bookings b
JOIN showtimes s ON b.showtime_id = s.id
JOIN movies m ON s.movie_id = m.id
JOIN theaters t ON s.theater_id = t.id
WHERE b.user_id = '${userId}'
ORDER BY b.created_at DESC;
      `);
      console.log('='.repeat(60));
    } else {
      console.log('❌ No user ID found in localStorage');
    }
  } catch (error) {
    console.log('❌ Error parsing localStorage:', error);
  }
} else {
  console.log('❌ No auth token found in localStorage');
}

// Method 2: Check sessionStorage
const sessionToken = sessionStorage.getItem('supabase.auth.token');
if (sessionToken) {
  try {
    const userData = JSON.parse(sessionToken);
    const userId = userData.currentSession?.user?.id;
    if (userId) {
      console.log('✅ Found User ID in sessionStorage:', userId);
    }
  } catch (error) {
    console.log('❌ Error parsing sessionStorage:', error);
  }
}

// Method 3: Check for user object in window
if (window.supabase?.auth?.user) {
  console.log('✅ Found User ID in window.supabase:', window.supabase.auth.user.id);
}

console.log('\n💡 If no User ID found, try:');
console.log('1. Make sure you are logged in');
console.log('2. Check the Network tab in DevTools when you send a message to the AI');
console.log('3. Look for the request body containing userId'); 