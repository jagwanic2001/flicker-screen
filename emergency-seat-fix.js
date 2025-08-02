// Emergency seat fix script - Run this immediately
console.log("🚨 EMERGENCY SEAT FIX - Starting immediate resolution...");

async function emergencySeatFix() {
  try {
    // Step 1: Check current state
    console.log("🔍 Step 1: Checking current seat data state...");
    
    const { data: allShowtimes, error: showtimesError } = await supabase
      .from("showtimes")
      .select("id, show_date, show_time, available_seats, occupied_seats, movie_id")
      .in("show_date", ["2025-07-21", "2025-07-22"])
      .eq("show_time", "20:00:00");

    if (showtimesError) {
      console.error("❌ Error fetching showtimes:", showtimesError);
      return;
    }

    console.log("📊 Found showtimes:", allShowtimes.length);

    // Step 2: Check all bookings
    const { data: allBookings, error: bookingsError } = await supabase
      .from("bookings")
      .select(`
        id,
        showtime_id,
        seats,
        booking_status,
        booking_reference,
        showtimes (
          show_date,
          show_time,
          movies (title)
        )
      `)
      .eq("booking_status", "confirmed");

    if (bookingsError) {
      console.error("❌ Error fetching bookings:", bookingsError);
      return;
    }

    console.log("📊 Total confirmed bookings:", allBookings.length);

    // Step 3: Analyze each showtime and fix seat data
    for (const showtime of allShowtimes) {
      console.log(`🔄 Processing showtime: ${showtime.id} (${showtime.show_date} ${showtime.show_time})`);
      
      // Get all possible seats (A1-J9)
      const allPossibleSeats = [];
      const rows = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J'];
      const seatsPerRow = 9;
      
      for (const row of rows) {
        for (let i = 1; i <= seatsPerRow; i++) {
          allPossibleSeats.push(`${row}${i}`);
        }
      }

      // Get bookings for this specific showtime
      const showtimeBookings = allBookings.filter(b => b.showtime_id === showtime.id);
      console.log(`📝 Found ${showtimeBookings.length} bookings for this showtime`);

      // Collect all occupied seats from bookings
      const actualOccupiedSeats = [];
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
        actualOccupiedSeats.push(...seats);
        
        console.log(`🎫 Booking ${booking.booking_reference}:`, seats);
      });

      const correctOccupiedSeats = [...new Set(actualOccupiedSeats)]; // Remove duplicates
      const correctAvailableSeats = allPossibleSeats.filter(seat => !correctOccupiedSeats.includes(seat));

      console.log(`✅ Correct seat distribution for ${showtime.show_date} ${showtime.show_time}:`, {
        available: correctAvailableSeats.length,
        occupied: correctOccupiedSeats.length,
        occupiedSeats: correctOccupiedSeats
      });

      // Check specific seats
      if (showtime.show_date === "2025-07-21") {
        console.log(`❓ A9 should be occupied:`, correctOccupiedSeats.includes("A9"));
      }
      if (showtime.show_date === "2025-07-22") {
        console.log(`❓ B1 should be occupied:`, correctOccupiedSeats.includes("B1"));
      }

      // Update the showtime with correct data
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

    // Step 4: Test the database trigger by creating a test booking
    console.log("🧪 Step 4: Testing database trigger...");
    
    // Find a showtime to test with
    const testShowtime = allShowtimes[0];
    if (testShowtime) {
      console.log(`🧪 Testing trigger with showtime: ${testShowtime.id}`);
      
      // Get current seat data
      const { data: currentShowtime } = await supabase
        .from("showtimes")
        .select("available_seats, occupied_seats")
        .eq("id", testShowtime.id)
        .single();

      if (currentShowtime) {
        const availableSeats = Array.isArray(currentShowtime.available_seats) 
          ? currentShowtime.available_seats 
          : JSON.parse(currentShowtime.available_seats);
        const occupiedSeats = Array.isArray(currentShowtime.occupied_seats) 
          ? currentShowtime.occupied_seats 
          : JSON.parse(currentShowtime.occupied_seats);

        console.log("📊 Current seat data before test:", {
          available: availableSeats.length,
          occupied: occupiedSeats.length
        });

        // Create a test booking to trigger the database trigger
        const testSeat = availableSeats[0];
        if (testSeat) {
          console.log(`🧪 Creating test booking for seat: ${testSeat}`);
          
          const { data: testBooking, error: testError } = await supabase
            .from("bookings")
            .insert({
              user_id: '00000000-0000-0000-0000-000000000000', // Test user ID
              showtime_id: testShowtime.id,
              seats: [testSeat],
              total_amount: 23,
              booking_status: 'confirmed',
              payment_status: 'completed',
              booking_reference: `TEST-${Date.now()}`
            })
            .select()
            .single();

          if (testError) {
            console.error("❌ Test booking failed:", testError);
          } else {
            console.log("✅ Test booking created:", testBooking.id);
            
            // Wait a moment for trigger to process
            await new Promise(resolve => setTimeout(resolve, 2000));
            
            // Check if seat data was updated
            const { data: updatedShowtime } = await supabase
              .from("showtimes")
              .select("available_seats, occupied_seats")
              .eq("id", testShowtime.id)
              .single();

            if (updatedShowtime) {
              const updatedAvailableSeats = Array.isArray(updatedShowtime.available_seats) 
                ? updatedShowtime.available_seats 
                : JSON.parse(updatedShowtime.available_seats);
              const updatedOccupiedSeats = Array.isArray(updatedShowtime.occupied_seats) 
                ? updatedShowtime.occupied_seats 
                : JSON.parse(updatedShowtime.occupied_seats);

              console.log("📊 Seat data after test booking:", {
                available: updatedAvailableSeats.length,
                occupied: updatedOccupiedSeats.length,
                testSeatOccupied: updatedOccupiedSeats.includes(testSeat)
              });

              if (updatedOccupiedSeats.includes(testSeat)) {
                console.log("✅ Database trigger is working correctly!");
              } else {
                console.log("❌ Database trigger may not be working");
              }
            }

            // Clean up test booking
            await supabase
              .from("bookings")
              .delete()
              .eq("id", testBooking.id);
            
            console.log("🧹 Test booking cleaned up");
          }
        }
      }
    }

    // Step 5: Final verification
    console.log("🔍 Step 5: Final verification...");
    
    const { data: finalShowtimes } = await supabase
      .from("showtimes")
      .select("id, show_date, show_time, available_seats, occupied_seats")
      .in("show_date", ["2025-07-21", "2025-07-22"])
      .eq("show_time", "20:00:00");

    for (const showtime of finalShowtimes || []) {
      const availableSeats = Array.isArray(showtime.available_seats) 
        ? showtime.available_seats 
        : JSON.parse(showtime.available_seats);
      const occupiedSeats = Array.isArray(showtime.occupied_seats) 
        ? showtime.occupied_seats 
        : JSON.parse(showtime.occupied_seats);
      
      console.log(`🔍 Final state - ${showtime.show_date} ${showtime.show_time}:`, {
        available: availableSeats.length,
        occupied: occupiedSeats.length,
        occupiedSeats: occupiedSeats
      });
      
      // Check specific seats
      if (showtime.show_date === "2025-07-21") {
        console.log(`✅ A9 occupied on July 21st?`, occupiedSeats.includes("A9"));
      }
      if (showtime.show_date === "2025-07-22") {
        console.log(`✅ B1 occupied on July 22nd?`, occupiedSeats.includes("B1"));
      }
    }

    console.log("🎉 Emergency seat fix completed!");
    console.log("🔄 Please refresh the page to see the updated seat availability.");
    console.log("📋 Next steps:");
    console.log("1. Refresh the browser page");
    console.log("2. Check if A9 and B1 are now marked as occupied");
    console.log("3. Try booking through the AI assistant");
    console.log("4. Verify real-time updates are working");

  } catch (error) {
    console.error("❌ Error in emergency seat fix:", error);
  }
}

// Run the emergency fix
emergencySeatFix(); 