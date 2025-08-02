// Test script to validate seat filtering
// Run this in the browser console

console.log("🧪 Testing seat validation...");

async function testSeatValidation() {
  try {
    // Test the seat filtering logic
    const testSeats = [
      'A1', 'A2', 'A3', 'B1', 'B2', 'B3', 'C1', 'C2', 'C3',
      'K1', 'K2', 'K3', 'L1', 'L2', 'L3', // Invalid seats
      'J8', 'J9', 'I8', 'I9' // Valid seats
    ];

    console.log("📊 Test seats:", testSeats);

    // Filter valid seats (A-J rows only)
    const validSeats = testSeats.filter(seat => {
      const row = seat[0];
      return row >= 'A' && row <= 'J';
    });

    console.log("✅ Valid seats (A-J):", validSeats);
    console.log("❌ Invalid seats (K+):", testSeats.filter(seat => seat[0] > 'J'));

    // Test seat selection logic
    function selectBestSeats(availableSeats, ticketCount) {
      if (availableSeats.length === 0 || ticketCount === 0) {
        console.log("❌ No available seats or invalid ticket count");
        return [];
      }

      console.log(`🎯 Selecting best ${ticketCount} seats from ${availableSeats.length} available seats`);
      
      // Filter out invalid seats (only allow A-J rows)
      const validSeats = availableSeats.filter(seat => {
        const row = seat[0];
        return row >= 'A' && row <= 'J';
      });

      if (validSeats.length < ticketCount) {
        console.log(`⚠️ Not enough valid seats (need ${ticketCount}, have ${validSeats.length})`);
        return [];
      }

      console.log(`✅ Found ${validSeats.length} valid seats`);

      // Sort seats by row and seat number for better selection
      const sortedSeats = validSeats.sort((a, b) => {
        const rowA = a[0];
        const rowB = b[0];
        const seatNumA = parseInt(a.slice(1));
        const seatNumB = parseInt(b.slice(1));
        
        if (rowA !== rowB) {
          return rowA.localeCompare(rowB);
        }
        return seatNumA - seatNumB;
      });

      // Prefer seats in the middle rows (C, D, E, F, G) and middle seats (4, 5, 6)
      const preferredSeats = sortedSeats.filter(seat => {
        const row = seat[0];
        const seatNum = parseInt(seat.slice(1));
        return (row >= 'C' && row <= 'G') && (seatNum >= 4 && seatNum <= 6);
      });

      if (preferredSeats.length >= ticketCount) {
        console.log(`🎯 Using preferred seats: ${preferredSeats.slice(0, ticketCount)}`);
        return preferredSeats.slice(0, ticketCount);
      }

      // If not enough preferred seats, try to get seats in the same row
      const seatsByRow = {};
      sortedSeats.forEach(seat => {
        const row = seat[0];
        if (!seatsByRow[row]) {
          seatsByRow[row] = [];
        }
        seatsByRow[row].push(seat);
      });

      // Find a row with enough consecutive seats
      for (const [row, seats] of Object.entries(seatsByRow)) {
        if (seats.length >= ticketCount) {
          // Try to get consecutive seats
          for (let i = 0; i <= seats.length - ticketCount; i++) {
            const consecutiveSeats = seats.slice(i, i + ticketCount);
            const seatNumbers = consecutiveSeats.map(s => parseInt(s.slice(1)));
            const isConsecutive = seatNumbers.every((num, index) => 
              index === 0 || num === seatNumbers[index - 1] + 1
            );
            
            if (isConsecutive) {
              console.log(`🎯 Using consecutive seats in row ${row}: ${consecutiveSeats}`);
              return consecutiveSeats;
            }
          }
          
          // If no consecutive seats, just take the first available
          console.log(`🎯 Using seats in row ${row}: ${seats.slice(0, ticketCount)}`);
          return seats.slice(0, ticketCount);
        }
      }

      // Fallback: take the first available seats
      console.log(`🎯 Using fallback seats: ${sortedSeats.slice(0, ticketCount)}`);
      return sortedSeats.slice(0, ticketCount);
    }

    // Test with our test data
    console.log("\n🧪 Testing seat selection with 2 tickets:");
    const selectedSeats = selectBestSeats(testSeats, 2);
    console.log("🎯 Selected seats:", selectedSeats);

    // Verify all selected seats are valid
    const invalidSelected = selectedSeats.filter(seat => seat[0] > 'J');
    if (invalidSelected.length > 0) {
      console.error("❌ ERROR: Invalid seats selected:", invalidSelected);
    } else {
      console.log("✅ All selected seats are valid!");
    }

    // Test with actual showtime data
    console.log("\n🧪 Testing with actual showtime data:");
    const { data: showtimes, error } = await supabase
      .from("showtimes")
      .select(`
        *,
        movies (title),
        theaters (name)
      `)
      .eq("show_date", "2025-07-20")
      .eq("show_time", "20:00:00")
      .limit(1);

    if (error) {
      console.error("❌ Error fetching showtimes:", error);
      return;
    }

    if (showtimes && showtimes.length > 0) {
      const showtime = showtimes[0];
      console.log(`🎬 Testing showtime: ${showtime.movies.title} at ${showtime.theaters.name}`);
      
      const availableSeats = Array.isArray(showtime.available_seats) 
        ? showtime.available_seats 
        : JSON.parse(showtime.available_seats);
      
      console.log("📊 Available seats count:", availableSeats.length);
      
      // Check for invalid seats in the data
      const invalidSeats = availableSeats.filter(seat => seat[0] > 'J');
      if (invalidSeats.length > 0) {
        console.error("❌ Found invalid seats in database:", invalidSeats);
      } else {
        console.log("✅ All seats in database are valid");
      }

      // Test seat selection
      const testSelected = selectBestSeats(availableSeats, 2);
      console.log("🎯 Test selection for 2 tickets:", testSelected);
    }

  } catch (error) {
    console.error("❌ Error in test:", error);
  }
}

// Run the test
testSeatValidation(); 