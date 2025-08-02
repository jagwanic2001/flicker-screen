// Comprehensive seat data diagnostic and fix
console.log("🔧 Starting comprehensive seat data fix...");

async function comprehensiveSeatFix() {
  try {
    // Step 1: Check all bookings for the problematic dates
    console.log("📝 Step 1: Checking all bookings...");
    
    const { data: allBookings, error: bookingsError } = await supabase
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
      .eq("booking_status", "confirmed")
      .in("showtimes.show_date", ["2025-07-21", "2025-07-22"])
      .eq("showtimes.show_time", "20:00:00");

    if (bookingsError) {
      console.error("❌ Error fetching bookings:", bookingsError);
      return;
    }

    console.log("📊 Total bookings found:", allBookings.length);
    
    // Step 2: Analyze bookings by date
    const bookingsByDate = {};
    const allOccupiedSeats = [];
    const showtimeIds = new Set();
    
    allBookings.forEach(booking => {
      const date = booking.showtimes.show_date;
      const time = booking.showtimes.show_time;
      const key = `${date}_${time}`;
      
      if (!bookingsByDate[key]) {
        bookingsByDate[key] = {
          date: date,
          time: time,
          bookings: [],
          occupiedSeats: [],
          showtimeIds: new Set()
        };
      }
      
      bookingsByDate[key].bookings.push(booking);
      showtimeIds.add(booking.showtime_id);
      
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
      
      bookingsByDate[key].occupiedSeats.push(...seats);
      allOccupiedSeats.push(...seats);
      
      console.log(`🎫 Booking ${booking.booking_reference} (${date} ${time}):`, seats);
    });

    console.log("📊 Bookings by date:", bookingsByDate);
    console.log("🪑 All occupied seats:", allOccupiedSeats);
    console.log("🎬 Affected showtimes:", Array.from(showtimeIds));

    // Step 3: Check current showtime data
    console.log("🔍 Step 3: Checking current showtime data...");
    
    const { data: showtimes, error: showtimesError } = await supabase
      .from("showtimes")
      .select("*")
      .in("id", Array.from(showtimeIds));

    if (showtimesError) {
      console.error("❌ Error fetching showtimes:", showtimesError);
      return;
    }

    console.log("📊 Current showtime data:");
    showtimes.forEach(showtime => {
      const availableSeats = Array.isArray(showtime.available_seats) 
        ? showtime.available_seats 
        : JSON.parse(showtime.available_seats);
      const occupiedSeats = Array.isArray(showtime.occupied_seats) 
        ? showtime.occupied_seats 
        : JSON.parse(showtime.occupied_seats);
      
      console.log(`🎬 ${showtime.show_date} ${showtime.show_time}:`, {
        available: availableSeats.length,
        occupied: occupiedSeats.length,
        occupiedSeats: occupiedSeats
      });
    });

    // Step 4: Fix each showtime
    console.log("🔧 Step 4: Fixing showtime data...");
    
    for (const showtime of showtimes) {
      console.log(`🔄 Fixing showtime: ${showtime.id} (${showtime.show_date} ${showtime.show_time})`);
      
      // Get all possible seats (A1-J9)
      const allPossibleSeats = [];
      const rows = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J'];
      const seatsPerRow = 9;
      
      for (const row of rows) {
        for (let i = 1; i <= seatsPerRow; i++) {
          allPossibleSeats.push(`${row}${i}`);
        }
      }

      // Get occupied seats for this specific showtime
      const showtimeBookings = allBookings.filter(b => b.showtime_id === showtime.id);
      const showtimeOccupiedSeats = [];
      
      showtimeBookings.forEach(booking => {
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
        showtimeOccupiedSeats.push(...seats);
      });

      const correctOccupiedSeats = [...new Set(showtimeOccupiedSeats)]; // Remove duplicates
      const correctAvailableSeats = allPossibleSeats.filter(seat => !correctOccupiedSeats.includes(seat));

      console.log(`✅ ${showtime.show_date} ${showtime.show_time} seat distribution:`, {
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

    // Step 5: Verify the fix
    console.log("🔍 Step 5: Verifying the fix...");
    
    const { data: updatedShowtimes, error: verifyError } = await supabase
      .from("showtimes")
      .select("*")
      .in("id", Array.from(showtimeIds));

    if (verifyError) {
      console.error("❌ Error verifying fix:", verifyError);
      return;
    }

    console.log("📊 Updated showtime data:");
    updatedShowtimes.forEach(showtime => {
      const availableSeats = Array.isArray(showtime.available_seats) 
        ? showtime.available_seats 
        : JSON.parse(showtime.available_seats);
      const occupiedSeats = Array.isArray(showtime.occupied_seats) 
        ? showtime.occupied_seats 
        : JSON.parse(showtime.occupied_seats);
      
      console.log(`🎬 ${showtime.show_date} ${showtime.show_time}:`, {
        available: availableSeats.length,
        occupied: occupiedSeats.length,
        occupiedSeats: occupiedSeats
      });
      
      // Check specific seats
      if (showtime.show_date === "2025-07-21") {
        console.log(`❓ A9 occupied on July 21st?`, occupiedSeats.includes("A9"));
      }
      if (showtime.show_date === "2025-07-22") {
        console.log(`❓ B1 occupied on July 22nd?`, occupiedSeats.includes("B1"));
      }
    });

    console.log("🎉 Comprehensive seat data fix completed!");
    console.log("🔄 Please refresh the page to see the updated seat availability.");
    
    // Show summary
    console.log("📊 Summary:");
    console.log("- Total bookings processed:", allBookings.length);
    console.log("- Total showtimes updated:", showtimes.length);
    console.log("- Dates processed: July 21st and 22nd");
    console.log("- A9 should now be marked as occupied on July 21st");
    console.log("- B1 should now be marked as occupied on July 22nd");
    
  } catch (error) {
    console.error("❌ Error in comprehensiveSeatFix:", error);
  }
}

// Run the comprehensive fix
comprehensiveSeatFix(); 