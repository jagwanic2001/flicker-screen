// Run this in your browser console on the AI Assistant page to get your user ID
// Open browser console (F12) and paste this code:

// Method 1: Get from localStorage (if available)
const userFromStorage = localStorage.getItem('supabase.auth.token');
if (userFromStorage) {
  const userData = JSON.parse(userFromStorage);
  console.log('User ID from localStorage:', userData.currentSession?.user?.id);
}

// Method 2: Get from the React component (if you're on the AI page)
// Look for the user object in the React DevTools or check the network tab

// Method 3: Check the network requests
// Open Network tab in DevTools, make a request to the AI assistant
// Look for the request body - it should contain the userId

console.log('Check the console output above for your user ID');
console.log('Then use that ID in the SQL script below'); 