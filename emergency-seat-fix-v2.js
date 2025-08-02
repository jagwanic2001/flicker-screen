const { createClient } = require('@supabase/supabase-js');
require('dotenv').config();

const supabaseUrl = process.env.VITE_SUPABASE_URL;
const supabaseKey = process.env.VITE_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseKey) {
  console.error('❌ Missing Supabase environment variables');
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseKey);

async function fixAllSeatData() {
  console.log('🔧 Starting comprehensive seat data fix...');
  
  try {
    // Get all showtimes
    const { data: showtimes, error: showtimesError } = await supabase
      .from('showtimes')
      .select(`
        id,
        movie_id,
        show_date,
        show_time,
        available_seats,
        occupied_seats,
        movies (title),
        theaters (name)
      `);

    if (showtimesError) {
      console.error('❌ Error fetching showtimes:', showtimesError);
      return;
    }

    console.log(`📊 Found ${showtimes.length} showtimes to process`);

    let fixedCount = 0;
    let errorCount = 0;

    for (const showtime of showtimes) {
      try {
        console.log(`\n🎬 Processing: ${showtime.movies.title} at ${showtime.show_time} on ${showtime.show_date}`);
        
        // Get all confirmed bookings for this showtime
        const { data: bookings, error: bookingsError } = await supabase
          .from('bookings')
          .select('seats, booking_status')
          .eq('showtime_id', showtime.id)
          .eq('booking_status', 'confirmed');

        if (bookingsError) {
          console.error(`❌ Error fetching bookings for showtime ${showtime.id}:`, bookingsError);
          errorCount++;
          continue;
        }

        // Collect all actually occupied seats
        const actualOccupiedSeats = [];
        bookings.forEach(booking => {
          let seats = [];
          if (Array.isArray(booking.seats)) {
            seats = booking.seats;
          } else if (typeof booking.seats === 'string') {
            try {
              seats = JSON.parse(booking.seats);
            } catch (e) {
              console.warn(`⚠️ Could not parse seats for booking:`, booking.seats);
              seats = [];
            }
          }
          actualOccupiedSeats.push(...seats);
        });

        // Remove duplicates
        const uniqueOccupiedSeats = [...new Set(actualOccupiedSeats)];

        // Get current seat data
        let currentAvailableSeats = [];
        let currentOccupiedSeats = [];

        if (Array.isArray(showtime.available_seats)) {
          currentAvailableSeats = showtime.available_seats;
        } else if (typeof showtime.available_seats === 'string') {
          try {
            currentAvailableSeats = JSON.parse(showtime.available_seats);
          } catch (e) {
            currentAvailableSeats = [];
          }
        }

        if (Array.isArray(showtime.occupied_seats)) {
          currentOccupiedSeats = showtime.occupied_seats;
        } else if (typeof showtime.occupied_seats === 'string') {
          try {
            currentOccupiedSeats = JSON.parse(showtime.occupied_seats);
          } catch (e) {
            currentOccupiedSeats = [];
          }
        }

        // Get all possible seats (available + occupied)
        const allPossibleSeats = [...currentAvailableSeats, ...currentOccupiedSeats];
        const uniquePossibleSeats = [...new Set(allPossibleSeats)];

        // Calculate correct available seats
        const correctAvailableSeats = uniquePossibleSeats.filter(seat => 
          !uniqueOccupiedSeats.includes(seat)
        );

        // Check if update is needed
        const needsUpdate = 
          JSON.stringify(currentOccupiedSeats.sort()) !== JSON.stringify(uniqueOccupiedSeats.sort()) ||
          JSON.stringify(currentAvailableSeats.sort()) !== JSON.stringify(correctAvailableSeats.sort());

        if (needsUpdate) {
          console.log(`🔄 Updating seat data for ${showtime.movies.title}:`);
          console.log(`   Current occupied: ${currentOccupiedSeats.length} seats`);
          console.log(`   Actual occupied: ${uniqueOccupiedSeats.length} seats`);
          console.log(`   Current available: ${currentAvailableSeats.length} seats`);
          console.log(`   Correct available: ${correctAvailableSeats.length} seats`);

          // Update the showtime
          const { error: updateError } = await supabase
            .from('showtimes')
            .update({
              available_seats: correctAvailableSeats,
              occupied_seats: uniqueOccupiedSeats
            })
            .eq('id', showtime.id);

          if (updateError) {
            console.error(`❌ Error updating showtime ${showtime.id}:`, updateError);
            errorCount++;
          } else {
            console.log(`✅ Successfully updated seat data for ${showtime.movies.title}`);
            fixedCount++;
          }
        } else {
          console.log(`✅ Seat data is already correct for ${showtime.movies.title}`);
        }

      } catch (error) {
        console.error(`❌ Error processing showtime ${showtime.id}:`, error);
        errorCount++;
      }
    }

    console.log(`\n📊 Fix Summary:`);
    console.log(`   ✅ Fixed: ${fixedCount} showtimes`);
    console.log(`   ❌ Errors: ${errorCount} showtimes`);
    console.log(`   📊 Total: ${showtimes.length} showtimes processed`);

  } catch (error) {
    console.error('❌ Fatal error:', error);
  }
}

async function testBookingCreation() {
  console.log('\n🧪 Testing booking creation...');
  
  try {
    // Get a test showtime
    const { data: showtime, error: showtimeError } = await supabase
      .from('showtimes')
      .select('id, available_seats, occupied_seats')
      .limit(1)
      .single();

    if (showtimeError) {
      console.error('❌ Error fetching test showtime:', showtimeError);
      return;
    }

    console.log('📊 Test showtime:', showtime.id);
    console.log('   Available seats:', showtime.available_seats?.length || 0);
    console.log('   Occupied seats:', showtime.occupied_seats?.length || 0);

    // Get a test user
    const { data: user, error: userError } = await supabase.auth.getUser();
    
    if (userError || !user.user) {
      console.error('❌ Error getting user:', userError);
      return;
    }

    console.log('👤 Test user:', user.user.id);

    // Test booking creation
    const testSeats = ['TEST1', 'TEST2'];
    const totalAmount = testSeats.length * 23; // Assuming $23 per seat

    console.log('📝 Creating test booking...');
    
    const { data: booking, error: bookingError } = await supabase
      .from('bookings')
      .insert({
        user_id: user.user.id,
        showtime_id: showtime.id,
        seats: testSeats,
        total_amount: totalAmount,
        booking_status: 'confirmed',
        payment_status: 'completed'
      })
      .select()
      .single();

    if (bookingError) {
      console.error('❌ Test booking creation failed:', bookingError);
      return;
    }

    console.log('✅ Test booking created successfully:', booking.id);

    // Verify seat update
    const { data: updatedShowtime, error: verifyError } = await supabase
      .from('showtimes')
      .select('available_seats, occupied_seats')
      .eq('id', showtime.id)
      .single();

    if (verifyError) {
      console.error('❌ Error verifying seat update:', verifyError);
    } else {
      console.log('📊 Seat verification:');
      console.log('   Available seats:', updatedShowtime.available_seats?.length || 0);
      console.log('   Occupied seats:', updatedShowtime.occupied_seats?.length || 0);
      
      const hasTestSeats = updatedShowtime.occupied_seats?.includes('TEST1') && 
                          updatedShowtime.occupied_seats?.includes('TEST2');
      
      if (hasTestSeats) {
        console.log('✅ Seat synchronization working correctly!');
      } else {
        console.log('❌ Seat synchronization failed!');
      }
    }

    // Clean up test booking
    console.log('🧹 Cleaning up test booking...');
    const { error: deleteError } = await supabase
      .from('bookings')
      .delete()
      .eq('id', booking.id);

    if (deleteError) {
      console.error('❌ Error cleaning up test booking:', deleteError);
    } else {
      console.log('✅ Test booking cleaned up successfully');
    }

  } catch (error) {
    console.error('❌ Test error:', error);
  }
}

async function main() {
  console.log('🚀 Starting emergency seat data fix...\n');
  
  // Step 1: Fix all seat data
  await fixAllSeatData();
  
  // Step 2: Test booking creation
  await testBookingCreation();
  
  console.log('\n🎉 Emergency fix completed!');
}

main().catch(console.error); 