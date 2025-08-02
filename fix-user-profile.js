// Fix user profile script
console.log("🔧 Fixing user profile...");

async function fixUserProfile() {
  try {
    // Step 1: Get current user
    console.log("🔍 Step 1: Getting current user...");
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
    console.log("📧 User email:", user.user.email);

    // Step 2: Check if profile exists
    console.log("🔍 Step 2: Checking if profile exists...");
    const { data: existingProfile, error: profileError } = await supabase
      .from("profiles")
      .select("*")
      .eq("id", user.user.id)
      .single();

    if (profileError && profileError.code !== 'PGRST116') {
      console.error("❌ Error checking profile:", profileError);
      return;
    }

    if (existingProfile) {
      console.log("✅ Profile already exists:", {
        id: existingProfile.id,
        email: existingProfile.email,
        full_name: existingProfile.full_name
      });
    } else {
      console.log("📝 Profile doesn't exist, creating...");
      
      // Step 3: Create profile
      const { data: newProfile, error: createError } = await supabase
        .from("profiles")
        .insert({
          id: user.user.id,
          email: user.user.email || "",
          full_name: user.user.user_metadata?.full_name || user.user.email || ""
        })
        .select()
        .single();

      if (createError) {
        console.error("❌ Error creating profile:", createError);
        return;
      }

      console.log("✅ Profile created successfully:", {
        id: newProfile.id,
        email: newProfile.email,
        full_name: newProfile.full_name
      });
    }

    // Step 4: Test booking creation
    console.log("🧪 Step 4: Testing booking creation...");
    
    // Find a showtime to test with
    const { data: showtimes, error: showtimesError } = await supabase
      .from("showtimes")
      .select("id, show_date, show_time")
      .eq("show_date", "2025-07-20")
      .eq("show_time", "20:00:00")
      .limit(1);

    if (showtimesError) {
      console.error("❌ Error fetching showtimes:", showtimesError);
      return;
    }

    if (!showtimes || showtimes.length === 0) {
      console.error("❌ No showtimes found");
      return;
    }

    const testShowtime = showtimes[0];
    console.log("✅ Found test showtime:", testShowtime.id);

    // Test booking data
    const testBookingData = {
      user_id: user.user.id,
      showtime_id: testShowtime.id,
      seats: ["A1"],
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
    } else {
      console.log("✅ Test booking created successfully:", testBooking.id);
      
      // Clean up test booking
      await supabase
        .from("bookings")
        .delete()
        .eq("id", testBooking.id);
      
      console.log("🧹 Test booking cleaned up");
    }

    console.log("🎉 User profile fix completed!");

  } catch (error) {
    console.error("❌ Error in fixUserProfile:", error);
  }
}

// Run the fix
fixUserProfile(); 