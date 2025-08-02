// Comprehensive seat fix and deployment script
console.log("🚀 Starting comprehensive seat fix and deployment...");

async function fixAllSeatsAndDeploy() {
  try {
    // Step 1: Fix all existing seat data
    console.log("🔧 Step 1: Fixing all existing seat data...");
    
    // Get all showtimes
    const { data: allShowtimes, error: showtimesError } = await supabase
      .from("showtimes")
      .select("id, show_date, show_time, available_seats, occupied_seats");

    if (showtimesError) {
      console.error("❌ Error fetching showtimes:", showtimesError);
      return;
    }

    console.log("📊 Total showtimes found:", allShowtimes.length);

    // Get all confirmed bookings
    const { data: allBookings, error: bookingsError } = await supabase
      .from("bookings")
      .select(`
        id,
        showtime_id,
        seats,
        booking_status,
        booking_reference
      `)
      .eq("booking_status", "confirmed");

    if (bookingsError) {
      console.error("❌ Error fetching bookings:", bookingsError);
      return;
    }

    console.log("📊 Total confirmed bookings found:", allBookings.length);

    // Group bookings by showtime
    const bookingsByShowtime = {};
    allBookings.forEach(booking => {
      if (!bookingsByShowtime[booking.showtime_id]) {
        bookingsByShowtime[booking.showtime_id] = [];
      }
      bookingsByShowtime[booking.showtime_id].push(booking);
    });

    console.log("📊 Bookings grouped by showtime:", Object.keys(bookingsByShowtime).length);

    // Fix each showtime
    let fixedCount = 0;
    for (const showtime of allShowtimes) {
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

      // Get occupied seats for this showtime
      const showtimeBookings = bookingsByShowtime[showtime.id] || [];
      const showtimeOccupiedSeats = [];
      
      showtimeBookings.forEach(booking => {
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
        fixedCount++;
      }
    }

    console.log(`🎉 Fixed ${fixedCount} out of ${allShowtimes.length} showtimes`);

    // Step 2: Deploy the edge function
    console.log("🚀 Step 2: Deploying edge function...");
    console.log("📝 Run this command in your terminal:");
    console.log("supabase functions deploy sync-seats-on-booking");

    // Step 3: Apply the database trigger
    console.log("🔧 Step 3: Applying database trigger...");
    console.log("📝 Run this SQL in your Supabase SQL editor:");
    console.log("-- Copy and paste the contents of create-seat-sync-trigger.sql");

    // Step 4: Test the fix
    console.log("🧪 Step 4: Testing the fix...");
    
    // Check specific problematic seats
    const testShowtimes = allShowtimes.filter(s => 
      (s.show_date === "2025-07-21" && s.show_time === "20:00:00") ||
      (s.show_date === "2025-07-22" && s.show_time === "20:00:00")
    );

    for (const showtime of testShowtimes) {
      const { data: updatedShowtime } = await supabase
        .from("showtimes")
        .select("available_seats, occupied_seats")
        .eq("id", showtime.id)
        .single();

      if (updatedShowtime) {
        const availableSeats = Array.isArray(updatedShowtime.available_seats) 
          ? updatedShowtime.available_seats 
          : JSON.parse(updatedShowtime.available_seats);
        const occupiedSeats = Array.isArray(updatedShowtime.occupied_seats) 
          ? updatedShowtime.occupied_seats 
          : JSON.parse(updatedShowtime.occupied_seats);
        
        console.log(`🔍 Test - ${showtime.show_date} ${showtime.show_time}:`, {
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
      }
    }

    console.log("🎉 Comprehensive fix completed!");
    console.log("📋 Next steps:");
    console.log("1. Deploy the edge function: supabase functions deploy sync-seats-on-booking");
    console.log("2. Apply the database trigger using the SQL script");
    console.log("3. Test a new booking through the AI assistant");
    console.log("4. Verify seats are properly marked as occupied");
    
  } catch (error) {
    console.error("❌ Error in comprehensive fix:", error);
  }
}

// Run the comprehensive fix
fixAllSeatsAndDeploy(); 