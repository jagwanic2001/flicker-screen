# 🔍 How to Find Your User ID and Create Test Booking

## Method 1: Browser Console (Easiest)

1. **Go to your AI Assistant page** (http://localhost:8081/ai-assistant)
2. **Press F12** to open Developer Tools
3. **Go to Console tab**
4. **Copy and paste this code:**

```javascript
// User ID Finder Script
console.log('🔍 Searching for your User ID...');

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
    }
  } catch (error) {
    console.log('❌ Error:', error);
  }
}
```

## Method 2: Network Tab

1. **Open Developer Tools (F12)**
2. **Go to Network tab**
3. **Type "cancel" in the AI chat and press Enter**
4. **Look for the request to `booking-ai-assistant`**
5. **Click on it and check the Request payload**
6. **You'll see your `userId` in the request body**

## Method 3: Supabase Dashboard

1. **Go to your Supabase Dashboard**
2. **Navigate to Authentication → Users**
3. **Copy your User ID** (looks like: `12345678-1234-1234-1234-123456789abc`)

## After Getting Your User ID

1. **Go to Supabase Dashboard → SQL Editor**
2. **Paste the SQL code generated above**
3. **Run the query**
4. **Go back to your AI Assistant**
5. **Type: `cancel a minecraft movie`**
6. **You should see your booking with cancel buttons!**

## Expected Result

After running the SQL, when you type "cancel a minecraft movie", you should see:

- ✅ A message: "Found 1 booking(s) for 'A Minecraft Movie'..."
- ✅ A booking card showing:
  - Movie: A Minecraft Movie
  - Date and Time
  - Theater and Location
  - Seats: A1, A2
  - Amount: $20.00
  - "Cancel Booking" and "Ask AI" buttons

## Troubleshooting

If you don't see the booking:
1. **Check the console for any errors**
2. **Verify the SQL ran successfully**
3. **Make sure you're logged in with the same account**
4. **Check if there are showtimes for Minecraft movie in the database** 