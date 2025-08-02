// Direct fix for seat data - run this in browser console
console.log("🔧 Starting direct seat data fix...");

async function fixSeatDataDirect() {
  try {
    // Step 1: Get all bookings for July 21st, 20:00
    console.log("📝 Step 1: Fetching bookings...");
    
    const { data: bookings, error: bookingsError } = await supabase
      .from("bookings")
      .select(`
        *,
        showtimes (
          id,
          show_date,
          show_time,
          movies (title),
          theaters (name)
        )
      `)
      .eq("showtimes.show_date", "2025-07-21")
      .eq("showtimes.show_time", "20:00:00")
      .eq("booking_status", "confirmed");

    if (bookingsError) {
      console.error("❌ Error fetching bookings:", bookingsError);
      return;
    }

    console.log("📊 Found bookings:", bookings.length);
    
    // Step 2: Collect all occupied seats from bookings
    const allOccupiedSeats = [];
    const showtimeIds = new Set();
    
    bookings.forEach(booking => {
      console.log(`🎫 Booking ${booking.booking_reference}:`, booking.seats);
      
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
      showtimeIds.add(booking.showtime_id);
    });

    console.log("🪑 All occupied seats:", allOccupiedSeats);
    console.log("🎬 Affected showtimes:", Array.from(showtimeIds));

    // Step 3: Update each showtime with correct seat data
    for (const showtimeId of showtimeIds) {
      console.log(`🔄 Updating showtime: ${showtimeId}`);
      
      // Get current showtime data
      const { data: showtime, error: showtimeError } = await supabase
        .from("showtimes")
        .select("*")
        .eq("id", showtimeId)
        .single();

      if (showtimeError) {
        console.error("❌ Error fetching showtime:", showtimeError);
        continue;
      }

      // Get all possible seats (A1-J9)
      const allPossibleSeats = [];
      const rows = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J'];
      const seatsPerRow = 9;
      
      for (const row of rows) {
        for (let i = 1; i <= seatsPerRow; i++) {
          allPossibleSeats.push(`${row}${i}`);
        }
      }

      // Calculate correct available and occupied seats
      const correctOccupiedSeats = [...new Set(allOccupiedSeats)]; // Remove duplicates
      const correctAvailableSeats = allPossibleSeats.filter(seat => !correctOccupiedSeats.includes(seat));

      console.log(`✅ Showtime ${showtimeId} seat distribution:`, {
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
        .eq("id", showtimeId);

      if (updateError) {
        console.error(`❌ Error updating showtime ${showtimeId}:`, updateError);
      } else {
        console.log(`✅ Successfully updated showtime ${showtimeId}`);
      }
    }

    console.log("🎉 Seat data fix completed!");
    console.log("🔄 Please refresh the page to see the updated seat availability.");
    
    // Show summary
    console.log("📊 Summary:");
    console.log("- Total bookings processed:", bookings.length);
    console.log("- Total occupied seats:", allOccupiedSeats.length);
    console.log("- Showtimes updated:", showtimeIds.size);
    console.log("- A9 should now be marked as occupied if it was booked");
    
  } catch (error) {
    console.error("❌ Error in fixSeatDataDirect:", error);
  }
}

// Run the fix
fixSeatDataDirect(); 