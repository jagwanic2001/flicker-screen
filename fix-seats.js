// Fix seat data script
// Run this in the browser console on the seat selection page

console.log("🔧 Starting seat data fix...");

async function fixSeatData() {
  try {
    // Get all showtimes for today
    const { data: showtimes, error: showtimesError } = await supabase
      .from("showtimes")
      .select(`
        *,
        movies (title),
        theaters (name)
      `)
      .eq("show_date", "2025-06-15");

    if (showtimesError) {
      console.error("❌ Error fetching showtimes:", showtimesError);
      return;
    }

    console.log("📊 Found showtimes:", showtimes.length);

    // Process each showtime
    for (const showtime of showtimes) {
      console.log(`🎬 Processing showtime: ${showtime.movies.title} at ${showtime.show_time}`);
      
      // Get all confirmed bookings for this showtime
      const { data: bookings, error: bookingsError } = await supabase
        .from("bookings")
        .select("seats")
        .eq("showtime_id", showtime.id)
        .eq("booking_status", "confirmed");

      if (bookingsError) {
        console.error("❌ Error fetching bookings:", bookingsError);
        continue;
      }

      console.log(`📝 Found ${bookings.length} bookings for this showtime`);

      // Collect all occupied seats from bookings
      const allOccupiedSeats = [];
      bookings.forEach(booking => {
        let seats = [];
        if (Array.isArray(booking.seats)) {
          seats = booking.seats;
        } else if (typeof booking.seats === 'string') {
          try {
            seats = JSON.parse(booking.seats);
          } catch (e) {
            console.error("❌ Error parsing seats:", e);
            seats = [];
          }
        }
        allOccupiedSeats.push(...seats);
      });

      console.log(`🪑 Occupied seats from bookings:`, allOccupiedSeats);

      // Get all possible seats (combine available and occupied)
      const allPossibleSeats = [
        ...(Array.isArray(showtime.available_seats) ? showtime.available_seats : []),
        ...(Array.isArray(showtime.occupied_seats) ? showtime.occupied_seats : [])
      ];

      // If no possible seats found, use default seat configuration
      if (allPossibleSeats.length === 0) {
        const rows = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J']; // Only A-J rows
        const seatsPerRow = 9;
        for (const row of rows) {
          for (let i = 1; i <= seatsPerRow; i++) {
            allPossibleSeats.push(`${row}${i}`);
          }
        }
      }

      // Calculate correct available and occupied seats
      const correctOccupiedSeats = [...new Set(allOccupiedSeats)]; // Remove duplicates
      const correctAvailableSeats = allPossibleSeats.filter(seat => !correctOccupiedSeats.includes(seat));

      console.log(`✅ Correct distribution for ${showtime.movies.title}:`, {
        available: correctAvailableSeats.length,
        occupied: correctOccupiedSeats.length,
        occupiedSeats: correctOccupiedSeats
      });

      // Update the showtime
      const { error: updateError } = await supabase
        .from("showtimes")
        .update({
          available_seats: correctAvailableSeats,
          occupied_seats: correctOccupiedSeats
        })
        .eq("id", showtime.id);

      if (updateError) {
        console.error(`❌ Error updating showtime ${showtime.id}:`, updateError);
      } else {
        console.log(`✅ Successfully updated showtime ${showtime.id}`);
      }
    }

    console.log("🎉 Seat data fix completed!");
    console.log("🔄 Please refresh the page to see the updated seat availability.");
    
  } catch (error) {
    console.error("❌ Error in fixSeatData:", error);
  }
}

// Run the fix
fixSeatData(); 