// Debug script to test AI cancellation
// Run this in your browser console when logged into your app

console.log("🔍 Starting booking debug...");

// Get current user
const getCurrentUser = () => {
  // This will work if you have access to the auth context
  const userElement = document.querySelector('[data-user-id]');
  if (userElement) {
    return userElement.getAttribute('data-user-id');
  }
  
  // Try to get from localStorage or sessionStorage
  const authData = localStorage.getItem('sb-auth-token') || sessionStorage.getItem('sb-auth-token');
  if (authData) {
    try {
      const parsed = JSON.parse(authData);
      return parsed.user?.id;
    } catch (e) {
      console.log("Could not parse auth data");
    }
  }
  
  return null;
};

// Test the AI assistant function directly
const testAIAssistant = async (message, userId) => {
  try {
    console.log("🚀 Testing AI Assistant with:", { message, userId });
    
    // You'll need to replace this URL with your actual Supabase function URL
    const response = await fetch('/api/functions/booking-ai-assistant', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        message: message,
        userId: userId
      })
    });
    
    const data = await response.json();
    console.log("📥 AI Response:", data);
    
    if (data.bookings && data.bookings.length > 0) {
      console.log("✅ Found bookings:", data.bookings);
      data.bookings.forEach((booking, index) => {
        console.log(`📋 Booking ${index + 1}:`, {
          id: booking.id,
          movie: booking.movie,
          date: booking.date,
          time: booking.time,
          reference: booking.reference
        });
      });
    } else {
      console.log("❌ No bookings found in response");
    }
    
    return data;
  } catch (error) {
    console.error("❌ Error testing AI assistant:", error);
    return null;
  }
};

// Main debug function
const debugBookings = async () => {
  const userId = getCurrentUser();
  console.log("👤 Current user ID:", userId);
  
  if (!userId) {
    console.log("❌ No user ID found. Make sure you're logged in!");
    return;
  }
  
  // Test different cancellation messages
  const testMessages = [
    "cancel minecraft movie",
    "cancel minecraft",
    "cancel",
    "my bookings"
  ];
  
  for (const message of testMessages) {
    console.log(`\n🧪 Testing message: "${message}"`);
    await testAIAssistant(message, userId);
    await new Promise(resolve => setTimeout(resolve, 1000)); // Wait 1 second between tests
  }
};

// Instructions
console.log(`
🎯 Booking Debug Instructions:

1. Make sure you're logged into your app
2. Open the browser console (F12)
3. Copy and paste this entire script
4. Run: debugBookings()
5. Check the console output for booking data

If you see "No bookings found", you need to:
- Book a movie first through the normal booking flow
- Make sure the booking status is "confirmed"
- Check that the movie name matches what you're typing

Example usage:
debugBookings()
`);

// Auto-run if user wants
// debugBookings();