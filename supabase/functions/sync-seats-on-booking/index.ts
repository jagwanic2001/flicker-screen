// Force redeploy: update detected v6
import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.50.0';

const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

const supabase = createClient(supabaseUrl, supabaseKey);

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

interface BookingPayload {
  id: string;
  user_id: string;
  showtime_id: string;
  seats: string[] | string;
  booking_status: string;
  created_at: string;
  updated_at: string;
}

const handler = async (req: Request): Promise<Response> => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { record, old_record, type }: { 
      record: BookingPayload, 
      old_record: BookingPayload | null, 
      type: 'INSERT' | 'UPDATE' | 'DELETE' 
    } = await req.json();

    console.log("🔄 Seat sync trigger activated:", { type, bookingId: record?.id });

    if (type === 'DELETE') {
      // Handle booking deletion - add seats back to available
      if (old_record) {
        await handleBookingDeletion(old_record);
      }
      return new Response(JSON.stringify({ success: true }), {
        status: 200,
        headers: { "Content-Type": "application/json", ...corsHeaders },
      });
    }

    if (!record) {
      throw new Error("No booking record provided");
    }

    // Only process confirmed bookings
    if (record.booking_status !== 'confirmed') {
      console.log("⏭️ Skipping non-confirmed booking:", record.booking_status);
      return new Response(JSON.stringify({ success: true, skipped: true }), {
        status: 200,
        headers: { "Content-Type": "application/json", ...corsHeaders },
      });
    }

    // Parse seats data
    let seats: string[] = [];
    if (Array.isArray(record.seats)) {
      seats = record.seats;
    } else if (typeof record.seats === 'string') {
      try {
        seats = JSON.parse(record.seats);
      } catch (e) {
        console.error("❌ Error parsing seats:", e);
        seats = [];
      }
    }

    if (seats.length === 0) {
      console.log("⚠️ No seats found in booking");
      return new Response(JSON.stringify({ success: true, noSeats: true }), {
        status: 200,
        headers: { "Content-Type": "application/json", ...corsHeaders },
      });
    }

    console.log("🎫 Processing seats:", seats);

    if (type === 'INSERT') {
      // New booking - remove seats from available, add to occupied
      await handleNewBooking(record.showtime_id, seats);
    } else if (type === 'UPDATE' && old_record) {
      // Updated booking - handle seat changes
      await handleBookingUpdate(record, old_record);
    }

    return new Response(JSON.stringify({ success: true }), {
      status: 200,
      headers: { "Content-Type": "application/json", ...corsHeaders },
    });

  } catch (error: any) {
    console.error("❌ Error in seat sync function:", error);
    return new Response(
      JSON.stringify({ 
        error: error.message,
        success: false 
      }),
      {
        status: 500,
        headers: { "Content-Type": "application/json", ...corsHeaders },
      }
    );
  }
};

async function handleNewBooking(showtimeId: string, seats: string[]) {
  console.log("🆕 Handling new booking for showtime:", showtimeId);
  
  try {
    // Get current showtime data
    const { data: showtime, error: showtimeError } = await supabase
      .from("showtimes")
      .select("available_seats, occupied_seats, show_date, show_time")
      .eq("id", showtimeId)
      .single();

    if (showtimeError) {
      console.error("❌ Error fetching showtime:", showtimeError);
      throw new Error(`Failed to fetch showtime: ${showtimeError.message}`);
    }

    if (!showtime) {
      console.error("❌ Showtime not found:", showtimeId);
      throw new Error("Showtime not found");
    }

    console.log("📊 Current showtime data:", {
      date: showtime.show_date,
      time: showtime.show_time,
      availableCount: Array.isArray(showtime.available_seats) ? showtime.available_seats.length : 'unknown',
      occupiedCount: Array.isArray(showtime.occupied_seats) ? showtime.occupied_seats.length : 'unknown'
    });

    // Parse current seat data
    let availableSeats: string[] = [];
    let occupiedSeats: string[] = [];

    try {
      availableSeats = Array.isArray(showtime.available_seats) 
        ? showtime.available_seats 
        : JSON.parse(showtime.available_seats as string);
    } catch (e) {
      console.error("❌ Error parsing available_seats:", e);
      availableSeats = [];
    }

    try {
      occupiedSeats = Array.isArray(showtime.occupied_seats) 
        ? showtime.occupied_seats 
        : JSON.parse(showtime.occupied_seats as string);
    } catch (e) {
      console.error("❌ Error parsing occupied_seats:", e);
      occupiedSeats = [];
    }

    console.log("🪑 Current available seats:", availableSeats);
    console.log("🪑 Current occupied seats:", occupiedSeats);

    // Remove booked seats from available and add to occupied
    const updatedAvailable = availableSeats.filter(seat => !seats.includes(seat));
    const updatedOccupied = [...new Set([...occupiedSeats, ...seats])]; // Remove duplicates

    console.log("🔄 Updated available seats:", updatedAvailable);
    console.log("🔄 Updated occupied seats:", updatedOccupied);

    // Verify the seats are actually being removed from available
    const removedSeats = availableSeats.filter(seat => seats.includes(seat));
    console.log("✅ Seats being removed from available:", removedSeats);

    if (removedSeats.length !== seats.length) {
      console.warn("⚠️ Some seats were not in available list:", {
        requested: seats,
        found: removedSeats,
        missing: seats.filter(seat => !removedSeats.includes(seat))
      });
    }

    // Update the showtime
    const { error: updateError } = await supabase
      .from("showtimes")
      .update({
        available_seats: updatedAvailable,
        occupied_seats: updatedOccupied
      })
      .eq("id", showtimeId);

    if (updateError) {
      console.error("❌ Error updating showtime seats:", updateError);
      throw new Error(`Failed to update seat availability: ${updateError.message}`);
    }

    console.log("✅ Successfully updated seat availability for new booking");

    // Verify the update
    await verifySeatUpdate(showtimeId, seats, updatedOccupied);

  } catch (error) {
    console.error("❌ Error handling new booking:", error);
    throw error;
  }
}

async function handleBookingUpdate(newRecord: BookingPayload, oldRecord: BookingPayload) {
  console.log("🔄 Handling booking update");
  
  // Parse old and new seats
  let oldSeats: string[] = [];
  let newSeats: string[] = [];

  try {
    oldSeats = Array.isArray(oldRecord.seats) 
      ? oldRecord.seats 
      : JSON.parse(oldRecord.seats as string);
  } catch (e) {
    console.error("❌ Error parsing old seats:", e);
  }

  try {
    newSeats = Array.isArray(newRecord.seats) 
      ? newRecord.seats 
      : JSON.parse(newRecord.seats as string);
  } catch (e) {
    console.error("❌ Error parsing new seats:", e);
  }

  console.log("🔄 Seat change:", { old: oldSeats, new: newSeats });

  // If seats changed, update the showtime
  if (JSON.stringify(oldSeats.sort()) !== JSON.stringify(newSeats.sort())) {
    await handleNewBooking(newRecord.showtime_id, newSeats);
  } else {
    console.log("⏭️ No seat changes detected");
  }
}

async function handleBookingDeletion(booking: BookingPayload) {
  console.log("🗑️ Handling booking deletion");
  
  // Parse seats
  let seats: string[] = [];
  try {
    seats = Array.isArray(booking.seats) 
      ? booking.seats 
      : JSON.parse(booking.seats as string);
  } catch (e) {
    console.error("❌ Error parsing seats for deletion:", e);
    return;
  }

  if (seats.length === 0) {
    console.log("⚠️ No seats to restore");
    return;
  }

  try {
    // Get current showtime data
    const { data: showtime, error: showtimeError } = await supabase
      .from("showtimes")
      .select("available_seats, occupied_seats")
      .eq("id", booking.showtime_id)
      .single();

    if (showtimeError) {
      console.error("❌ Error fetching showtime for deletion:", showtimeError);
      return;
    }

    // Parse current seat data
    let availableSeats: string[] = [];
    let occupiedSeats: string[] = [];

    try {
      availableSeats = Array.isArray(showtime.available_seats) 
        ? showtime.available_seats 
        : JSON.parse(showtime.available_seats as string);
    } catch (e) {
      console.error("❌ Error parsing available_seats for deletion:", e);
      availableSeats = [];
    }

    try {
      occupiedSeats = Array.isArray(showtime.occupied_seats) 
        ? showtime.occupied_seats 
        : JSON.parse(showtime.occupied_seats as string);
    } catch (e) {
      console.error("❌ Error parsing occupied_seats for deletion:", e);
      occupiedSeats = [];
    }

    // Remove seats from occupied and add back to available
    const updatedOccupied = occupiedSeats.filter(seat => !seats.includes(seat));
    const updatedAvailable = [...new Set([...availableSeats, ...seats])]; // Remove duplicates

    console.log("🔄 Restoring seats after deletion:", {
      seats,
      updatedAvailable: updatedAvailable.length,
      updatedOccupied: updatedOccupied.length
    });

    // Update the showtime
    const { error: updateError } = await supabase
      .from("showtimes")
      .update({
        available_seats: updatedAvailable,
        occupied_seats: updatedOccupied
      })
      .eq("id", booking.showtime_id);

    if (updateError) {
      console.error("❌ Error updating showtime after deletion:", updateError);
    } else {
      console.log("✅ Successfully restored seats after booking deletion");
    }

  } catch (error) {
    console.error("❌ Error handling booking deletion:", error);
  }
}

async function verifySeatUpdate(showtimeId: string, expectedOccupied: string[], expectedOccupiedList: string[]) {
  try {
    const { data: verifyShowtime, error: verifyError } = await supabase
      .from("showtimes")
      .select("available_seats, occupied_seats")
      .eq("id", showtimeId)
      .single();

    if (verifyError) {
      console.error("❌ Error verifying update:", verifyError);
      return;
    }

    const verifyAvailable = Array.isArray(verifyShowtime.available_seats) 
      ? verifyShowtime.available_seats 
      : JSON.parse(verifyShowtime.available_seats as string);
    const verifyOccupied = Array.isArray(verifyShowtime.occupied_seats) 
      ? verifyShowtime.occupied_seats 
      : JSON.parse(verifyShowtime.occupied_seats as string);

    console.log("🔍 Verification - Available seats:", verifyAvailable);
    console.log("🔍 Verification - Occupied seats:", verifyOccupied);
    
    // Check if our booked seats are now occupied
    const allBookedSeatsOccupied = expectedOccupied.every(seat => verifyOccupied.includes(seat));
    console.log("✅ All booked seats are now occupied:", allBookedSeatsOccupied);
    
    if (!allBookedSeatsOccupied) {
      console.error("❌ Some booked seats are not marked as occupied!");
      const missingSeats = expectedOccupied.filter(seat => !verifyOccupied.includes(seat));
      console.error("❌ Missing seats:", missingSeats);
    }

    // Check if seats were removed from available
    const seatsRemovedFromAvailable = expectedOccupied.every(seat => !verifyAvailable.includes(seat));
    console.log("✅ All booked seats removed from available:", seatsRemovedFromAvailable);

  } catch (error) {
    console.error("❌ Error in verification:", error);
  }
}

serve(handler); 