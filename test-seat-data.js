// Test script to check seat data
// Run this in the browser console on the seat selection page

console.log("🔍 Testing seat data...");

// Check if we can access the current showtime data
const currentShowtime = window.currentShowtime || null;
console.log("Current showtime:", currentShowtime);

// Check if we can access the seat selector props
const seatSelectorElement = document.querySelector('[data-seat-selector]');
console.log("Seat selector element:", seatSelectorElement);

// Check the database directly via Supabase
async function checkSeatData() {
  try {
    const { data, error } = await supabase
      .from("showtimes")
      .select(`
        *,
        movies (title),
        theaters (name)
      `)
      .eq("show_date", "2025-06-15")
      .eq("show_time", "20:00:00");

    if (error) {
      console.error("❌ Error fetching showtime data:", error);
      return;
    }

    console.log("📊 Showtime data:", data);
    
    data.forEach(showtime => {
      console.log(`🎬 ${showtime.movies.title} at ${showtime.theaters.name}:`);
      console.log("  Available seats:", showtime.available_seats);
      console.log("  Occupied seats:", showtime.occupied_seats);
      console.log("  Available count:", showtime.available_seats?.length || 0);
      console.log("  Occupied count:", showtime.occupied_seats?.length || 0);
      
      // Check if A1 is occupied
      const isA1Occupied = showtime.occupied_seats?.includes("A1") || false;
      console.log("  Is A1 occupied?", isA1Occupied);
    });
  } catch (error) {
    console.error("❌ Error in checkSeatData:", error);
  }
}

// Run the check
checkSeatData();

// Also check bookings
async function checkBookings() {
  try {
    const { data, error } = await supabase
      .from("bookings")
      .select(`
        *,
        showtimes (
          show_date,
          show_time,
          movies (title),
          theaters (name)
        )
      `)
      .eq("showtimes.show_date", "2025-06-15")
      .eq("showtimes.show_time", "20:00:00");

    if (error) {
      console.error("❌ Error fetching bookings:", error);
      return;
    }

    console.log("📝 Bookings for 20:00:", data);
    
    data.forEach(booking => {
      console.log(`🎫 Booking ${booking.booking_reference}:`);
      console.log("  Seats:", booking.seats);
      console.log("  Status:", booking.booking_status);
      console.log("  Movie:", booking.showtimes.movies.title);
      console.log("  Theater:", booking.showtimes.theaters.name);
    });
  } catch (error) {
    console.error("❌ Error in checkBookings:", error);
  }
}

// Run the booking check
checkBookings(); 