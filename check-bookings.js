// Simple diagnostic to check if bookings exist
console.log("🔍 Checking if bookings exist for A9 and B1...");

async function checkBookings() {
  try {
    // Check all bookings for July 21st and 22nd
    const { data: bookings, error } = await supabase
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
      .in("showtimes.show_date", ["2025-07-21", "2025-07-22"])
      .eq("showtimes.show_time", "20:00:00");

    if (error) {
      console.error("❌ Error:", error);
      return;
    }

    console.log("📊 Total bookings found:", bookings.length);

    if (bookings.length === 0) {
      console.log("❌ No bookings found for July 21st and 22nd at 20:00");
      console.log("💡 This means the seats A9 and B1 are not actually booked");
      return;
    }

    // Check each booking
    bookings.forEach(booking => {
      let seats = [];
      if (Array.isArray(booking.seats)) {
        seats = booking.seats;
      } else if (typeof booking.seats === 'string') {
        try {
          seats = JSON.parse(booking.seats);
        } catch (e) {
          seats = [];
        }
      }

      console.log(`🎫 Booking ${booking.booking_reference}:`, {
        date: booking.showtimes.show_date,
        time: booking.showtimes.show_time,
        movie: booking.showtimes.movies.title,
        theater: booking.showtimes.theaters.name,
        seats: seats,
        status: booking.booking_status
      });

      // Check for specific seats
      if (booking.showtimes.show_date === "2025-07-21" && seats.includes("A9")) {
        console.log("✅ Found A9 booking for July 21st!");
      }
      if (booking.showtimes.show_date === "2025-07-22" && seats.includes("B1")) {
        console.log("✅ Found B1 booking for July 22nd!");
      }
    });

    // Check if A9 and B1 are in any bookings
    const allSeats = [];
    bookings.forEach(booking => {
      let seats = [];
      if (Array.isArray(booking.seats)) {
        seats = booking.seats;
      } else if (typeof booking.seats === 'string') {
        try {
          seats = JSON.parse(booking.seats);
        } catch (e) {
          seats = [];
        }
      }
      allSeats.push(...seats);
    });

    console.log("🪑 All booked seats:", allSeats);
    console.log("❓ A9 is booked?", allSeats.includes("A9"));
    console.log("❓ B1 is booked?", allSeats.includes("B1"));

  } catch (error) {
    console.error("❌ Error:", error);
  }
}

// Run the check
checkBookings(); 