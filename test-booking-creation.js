// Test booking creation script
console.log("🧪 Testing booking creation...");

async function testBookingCreation() {
  try {
    // Step 1: Check if user exists
    console.log("🔍 Step 1: Checking user...");
    const { data: user, error: userError } = await supabase.auth.getUser();
    
    if (userError) {
      console.error("❌ User error:", userError);
      return;
    }
    
    if (!user.user) {
      console.error("❌ No user found");
      return;
    }
    
    console.log("✅ User found:", user.user.id);

    // Step 2: Find a showtime to test with
    console.log("🔍 Step 2: Finding a showtime...");
    const { data: showtimes, error: showtimesError } = await supabase
      .from("showtimes")
      .select("id, show_date, show_time, available_seats, occupied_seats")
      .eq("show_date", "2025-07-20")
      .eq("show_time", "20:00:00")
      .limit(1);

    if (showtimesError) {
      console.error("❌ Showtimes error:", showtimesError);
      return;
    }

    if (!showtimes || showtimes.length === 0) {
      console.error("❌ No showtimes found");
      return;
    }

    const testShowtime = showtimes[0];
    console.log("✅ Found showtime:", testShowtime.id);

    // Step 3: Get available seats
    let availableSeats = [];
    if (Array.isArray(testShowtime.available_seats)) {
      availableSeats = testShowtime.available_seats;
    } else if (typeof testShowtime.available_seats === 'string') {
      try {
        availableSeats = JSON.parse(testShowtime.available_seats);
      } catch (e) {
        availableSeats = [];
      }
    }

    if (availableSeats.length === 0) {
      console.error("❌ No available seats found");
      return;
    }

    const testSeat = availableSeats[0];
    console.log("✅ Test seat:", testSeat);

    // Step 4: Test booking creation
    console.log("🧪 Step 4: Testing booking creation...");
    
    const testBookingData = {
      user_id: user.user.id,
      showtime_id: testShowtime.id,
      seats: [testSeat],
      total_amount: 23,
      payment_status: "completed",
      booking_status: "confirmed",
      booking_reference: `TEST-${Date.now()}`
    };

    console.log("📝 Test booking data:", testBookingData);

    const { data: testBooking, error: testBookingError } = await supabase
      .from("bookings")
      .insert(testBookingData)
      .select()
      .single();

    if (testBookingError) {
      console.error("❌ Test booking failed:", testBookingError);
      console.error("❌ Error details:", {
        code: testBookingError.code,
        message: testBookingError.message,
        details: testBookingError.details,
        hint: testBookingError.hint
      });
      return;
    }

    console.log("✅ Test booking created successfully:", testBooking.id);

    // Step 5: Verify the booking was created
    console.log("🔍 Step 5: Verifying booking...");
    const { data: verifyBooking, error: verifyError } = await supabase
      .from("bookings")
      .select("*")
      .eq("id", testBooking.id)
      .single();

    if (verifyError) {
      console.error("❌ Verification failed:", verifyError);
    } else {
      console.log("✅ Booking verified:", {
        id: verifyBooking.id,
        user_id: verifyBooking.user_id,
        showtime_id: verifyBooking.showtime_id,
        seats: verifyBooking.seats,
        booking_status: verifyBooking.booking_status,
        payment_status: verifyBooking.payment_status
      });
    }

    // Step 6: Clean up test booking
    console.log("🧹 Step 6: Cleaning up test booking...");
    const { error: deleteError } = await supabase
      .from("bookings")
      .delete()
      .eq("id", testBooking.id);

    if (deleteError) {
      console.error("❌ Cleanup failed:", deleteError);
    } else {
      console.log("✅ Test booking cleaned up");
    }

    console.log("🎉 Booking creation test completed successfully!");

  } catch (error) {
    console.error("❌ Test failed:", error);
  }
}

// Run the test
testBookingCreation(); 