// Force redeploy: update detected v5
import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.50.0';

const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const openAIApiKey = Deno.env.get("OPENAI_API_KEY");

const supabase = createClient(supabaseUrl, supabaseKey);

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

interface AIRequest {
  message: string;
  userId?: string;
}

interface Showtime {
  id: string;
  show_date: string;
  show_time: string;
  available_seats: string[] | string;
  occupied_seats: string[] | string;
  theaters: {
    name: string;
    location: string;
  };
}

interface BookingSuggestion {
  movie: string;
  theater: string;
  date: string;
  time: string;
  seats: string[];
  price: number;
  showtimeId: string;
}

const handler = async (req: Request): Promise<Response> => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { message, userId }: AIRequest = await req.json();
    console.log("🚀 AI Assistant request:", { message, userId });

    // Analyze user intent
    const intent = analyzeIntent(message.toLowerCase());
    console.log("🎯 Detected intent:", intent);
    console.log("📝 Original message:", message);
    console.log("🔍 Lowercase message:", message.toLowerCase());

    let response = "";
    let bookingSuggestions: BookingSuggestion[] = [];

    switch (intent) {
      case "booking":
        const bookingResult = await handleBookingRequest(message, userId);
        response = bookingResult.response;
        bookingSuggestions = bookingResult.suggestions || [];
        break;
      
      case "more_suggestions":
        const moreSuggestionsResult = await handleMoreSuggestionsRequest(message, userId);
        response = moreSuggestionsResult.response;
        bookingSuggestions = moreSuggestionsResult.suggestions || [];
        break;
      
      case "cancel":
        const cancelResult = await handleCancelRequest(message, userId);
        if (typeof cancelResult === 'string') {
          response = cancelResult;
        } else {
          response = cancelResult.response;
          // Handle bookings array for UI display
          if (cancelResult.bookings) {
            return new Response(JSON.stringify({ 
              response,
              bookings: cancelResult.bookings 
            }), {
              status: 200,
              headers: {
                "Content-Type": "application/json",
                ...corsHeaders,
              },
            });
          }
        }
        break;
      
      case "check_bookings":
        const checkResult = await handleCheckBookings(userId);
        if (typeof checkResult === 'string') {
          response = checkResult;
        } else {
          response = checkResult.response;
          if (checkResult.bookings) {
            return new Response(JSON.stringify({ 
              response,
              bookings: checkResult.bookings 
            }), {
              status: 200,
              headers: {
                "Content-Type": "application/json",
                ...corsHeaders,
              },
            });
          }
        }
        break;
      
      case "booking_query":
        const queryResult = await handleBookingQuery(message, userId);
        if (typeof queryResult === 'string') {
          response = queryResult;
        } else {
          response = queryResult.response;
          if (queryResult.bookings) {
            return new Response(JSON.stringify({ 
              response,
              bookings: queryResult.bookings 
            }), {
              status: 200,
              headers: {
                "Content-Type": "application/json",
                ...corsHeaders,
              },
            });
          }
        }
        break;
      
      case "movie_info":
        response = await handleMovieInfo(message);
        break;
      
      default:
        response = await handleGeneralQuery(message);
        break;
    }

    console.log("📤 Sending response:", { response, bookingSuggestions });
    return new Response(JSON.stringify({ response, bookingSuggestions }), {
      status: 200,
      headers: {
        "Content-Type": "application/json",
        ...corsHeaders,
      },
    });
  } catch (error: any) {
    console.error("❌ Error in booking AI assistant:", error);
    return new Response(
      JSON.stringify({ 
        response: "I'm sorry, I'm having trouble processing your request right now. Please try again later.",
        error: error.message 
      }),
      {
        status: 500,
        headers: { "Content-Type": "application/json", ...corsHeaders },
      }
    );
  }
};

function analyzeIntent(message: string): string {
  const lowerMessage = message.toLowerCase();

  // Check for "show more suggestions" or "more seat suggestions" requests
  const moreSuggestionsKeywords = ["show more suggestions", "more suggestions", "more seat suggestions", "more seat options", "additional suggestions", "more options"];
  if (moreSuggestionsKeywords.some(keyword => lowerMessage.includes(keyword))) {
    return "more_suggestions";
  }

  // Check for cancellation requests first (highest priority)
  const cancelKeywords = ["cancel", "cancelled", "cancellation", "refund", "remove", "delete"];
  if (cancelKeywords.some(keyword => lowerMessage.includes(keyword))) {
    return "cancel";
  }
  
  // Check for booking queries (including user ID patterns)
  const bookingQueryKeywords = ["my booking", "booking for", "tell me about my", "show my booking", "booking"];
  if (bookingQueryKeywords.some(keyword => lowerMessage.includes(keyword))) {
    return "booking_query";
  }
  
  // Check for booking requests
  const bookingKeywords = ["book", "ticket", "movie", "show", "seat", "reserve"];
  if (bookingKeywords.some(keyword => lowerMessage.includes(keyword))) {
    return "booking";
  }
  
  // Check for booking status requests
  const checkKeywords = ["my bookings", "upcoming", "check", "status", "what bookings"];
  if (checkKeywords.some(keyword => lowerMessage.includes(keyword))) {
    return "check_bookings";
  }
  
  // Check for movie information requests
  const movieKeywords = ["what movies", "showtimes", "when", "where", "available movies"];
  if (movieKeywords.some(keyword => lowerMessage.includes(keyword))) {
    return "movie_info";
  }
  
  return "general";
}

async function handleCancelRequest(message: string, userId?: string) {
  console.log("🔍 handleCancelRequest called with:", { message, userId });
  
  if (!userId) {
    return "Please log in to cancel your bookings. I can help you with cancellations once you're signed in.";
  }

  try {
    // Check if this is a direct booking ID cancellation (from the cancel button)
    // Match any non-whitespace string after 'cancel booking '
    const bookingIdMatch = message.match(/cancel booking ([^\s]+)/i);
    if (bookingIdMatch) {
      const bookingId = bookingIdMatch[1];
      console.log("🎯 Direct booking cancellation for ID:", bookingId);
      return await cancelBookingById(bookingId, userId);
    }

    // Extract movie name from cancellation message - improved patterns
    let movieName = null;
    const patterns = [
      /cancel\s+["']?([^"']+?)["']?\s*movie/i,  // "cancel minecraft movie"
      /cancel\s+["']?([^"']+?)["']?$/i,         // "cancel minecraft"
      /cancel.*for\s+["']?([^"']+?)["']?/i,     // "cancel for minecraft"
      /cancel.*["']([^"']+)["']/i               // "cancel 'minecraft'"
    ];
    
    for (const pattern of patterns) {
      const match = message.match(pattern);
    if (match) {
        movieName = match[1].trim();
        console.log("🎬 Extracted movie name:", movieName);
        break;
      }
    }

    // Get user's bookings with more details
    console.log("📋 Fetching bookings for user:", userId);
    const { data: bookings, error } = await supabase
      .from("bookings")
      .select(`
        *,
        showtimes (
          show_date,
          show_time,
          movies (title),
          theaters (name, location)
        )
      `)
      .eq("user_id", userId)
      .eq("booking_status", "confirmed")
      .order("created_at", { ascending: false });

    if (error) {
      console.error("❌ Error fetching bookings:", error);
      throw error;
    }

    console.log("📊 Found bookings:", bookings?.length || 0);
    if (bookings && bookings.length > 0) {
      console.log("📝 Booking details:", bookings.map(b => ({
        id: b.id,
        movie: b.showtimes?.movies?.title,
        date: b.showtimes?.show_date,
        time: b.showtimes?.show_time,
        theater: b.showtimes?.theaters?.name
      })));
    }

    if (!bookings || bookings.length === 0) {
      return "You don't have any confirmed bookings that can be cancelled. Try booking a movie first!";
    }

    // If a movie is specified, list all bookings for that movie for cancellation
    if (movieName) {
      console.log("🔍 Filtering bookings for movie:", movieName);
      const filteredBookings = bookings.filter(b => {
        const movieTitle = b.showtimes?.movies?.title?.toLowerCase() || '';
        const searchName = movieName.toLowerCase();
        return movieTitle.includes(searchName) || searchName.includes(movieTitle);
      });
      console.log("✅ Filtered bookings count:", filteredBookings.length);

      if (filteredBookings.length === 0) {
        const availableMovies = [...new Set(bookings.map(b => b.showtimes?.movies?.title))].filter(Boolean);
        return `No bookings found for "${movieName}". You have bookings for: ${availableMovies.join(", ")}.`;
      }
      // If exactly one booking matches, auto-cancel it
      if (filteredBookings.length === 1) {
        const toCancel = filteredBookings[0];
        console.log(`🎯 Auto-cancelling single booking ID: ${toCancel.id}`);
        return await cancelBookingById(toCancel.id, userId!);
      }
      // Multiple matches: ask user to pick
      return {
        response: `Found ${filteredBookings.length} bookings for "${movieName}". Click the Cancel button next to the booking you want to cancel.`,
        bookings: filteredBookings.map(b => ({
          id: b.id,
          movie: b.showtimes.movies.title,
          date: b.showtimes.show_date,
          time: b.showtimes.show_time,
          theater: b.showtimes.theaters.name,
          location: b.showtimes.theaters.location,
          reference: b.booking_reference
        }))
      };
    }

    // If no specific movie mentioned, list all bookings for cancellation
    console.log("📋 Showing all bookings for cancellation");
    return {
      response: `You have ${bookings.length} booking(s). Click the Cancel button next to the booking you want to cancel, or specify a movie name like "cancel minecraft".`,
      bookings: bookings.map(b => ({
        id: b.id,
        movie: b.showtimes.movies.title,
        date: b.showtimes.show_date,
        time: b.showtimes.show_time,
        theater: b.showtimes.theaters.name,
        location: b.showtimes.theaters.location,
        reference: b.booking_reference,
        status: b.booking_status,
        seats: Array.isArray(b.seats) ? b.seats : JSON.parse(b.seats),
        total_amount: b.total_amount,
        created_at: b.created_at
      }))
    };
  } catch (error) {
    console.error("❌ Cancel request error:", error);
    return "I'm having trouble accessing your booking information. Please visit the My Bookings page to cancel your reservations directly.";
  }
}

async function cancelBookingById(bookingId: string, userId: string) {
  console.log("🎯 Cancelling booking:", { bookingId, userId });
  
  try {
    // Get the booking details first
    const { data: booking, error: fetchError } = await supabase
      .from("bookings")
      .select(`
        *,
        showtimes (
          show_date,
          show_time,
          movies (title)
        )
      `)
      .eq("id", bookingId)
      .eq("user_id", userId)
      // Removed booking_status filter to find booking regardless of status
      .single();

    if (fetchError || !booking) {
      console.log("❌ Booking not found:", fetchError);
      return "Booking not found or already cancelled.";
    }

    console.log("📋 Found booking to cancel:", booking);

    // Cancel the booking
    const { error: cancelError } = await supabase
      .from("bookings")
      .update({ booking_status: "cancelled" })
      .eq("id", bookingId);

    if (cancelError) {
      console.error("❌ Error cancelling booking:", cancelError);
      throw cancelError;
    }

    console.log("✅ Booking cancelled successfully");

    // Release the seats back to available
    const { data: showtime } = await supabase
      .from("showtimes")
      .select("available_seats, occupied_seats")
      .eq("id", booking.showtime_id)
      .single();

    if (showtime) {
      const availableSeats = Array.isArray(showtime.available_seats) 
        ? showtime.available_seats as string[] 
        : JSON.parse(showtime.available_seats as string);
      const occupiedSeats = Array.isArray(showtime.occupied_seats) 
        ? showtime.occupied_seats as string[] 
        : JSON.parse(showtime.occupied_seats as string);

      const cancelledSeats = Array.isArray(booking.seats) 
        ? booking.seats as string[] 
        : JSON.parse(booking.seats as string);

      const updatedAvailable = [...availableSeats, ...cancelledSeats];
      const updatedOccupied = occupiedSeats.filter(seat => !cancelledSeats.includes(seat));

      await supabase
        .from("showtimes")
        .update({
          available_seats: updatedAvailable,
          occupied_seats: updatedOccupied
        })
        .eq("id", booking.showtime_id);

      console.log("🪑 Seats released back to available");
    }

    // Send cancellation email
    console.log("📧 Sending cancellation email...");
    try {
      const emailResult = await supabase.functions.invoke('send-cancellation-email', {
        body: { bookingId: booking.id }
      });
      console.log("📧 Email result:", emailResult);
    } catch (emailError) {
      console.error("❌ Cancellation email error:", emailError);
    }

    return `✅ **Booking Cancelled Successfully!** 

🎬 **Movie:** ${booking.showtimes.movies.title}
📅 **Date:** ${booking.showtimes.show_date}
⏰ **Time:** ${booking.showtimes.show_time}
💰 **Refund Amount:** $${booking.total_amount}
📧 **Email:** Cancellation confirmation sent to your email

Your refund has been processed and the seats have been released for other customers. You'll receive a detailed cancellation email shortly with all the information.`;
  } catch (error) {
    console.error("❌ Cancel booking by ID error:", error);
    return "Sorry, there was an error cancelling your booking. Please try again or contact support.";
  }
}

async function handleBookingRequest(message: string, userId?: string) {
  try {
    const { movieName, ticketCount } = parseMovieAndTickets(message);
    console.log("Parsed booking request:", { movieName, ticketCount });

    // Check if this is an alternative seats request
    const isAlternativeSeatsRequest = message.toLowerCase().includes('alternative') || 
                                     message.toLowerCase().includes('different seats') ||
                                     message.toLowerCase().includes('other seats');

    // Check if this is a "more seat options" request
    const isMoreSeatOptionsRequest = message.toLowerCase().includes('more seat options') || 
                                     message.toLowerCase().includes('more seats') ||
                                     message.toLowerCase().includes('additional seats') ||
                                     message.toLowerCase().includes('other seat options') ||
                                     message.toLowerCase().includes('seat suggestions') ||
                                     message.toLowerCase().includes('more seat suggestions') ||
                                     message.toLowerCase().includes('show me more seat') ||
                                     message.toLowerCase().includes('get more seat') ||
                                     (message.toLowerCase().includes('seat') && message.toLowerCase().includes('more'));

    if (ticketCount > 10) {
      return {
        response: "I can only book up to 10 tickets at a time. Please specify a number between 1 and 10.",
        suggestions: []
      };
    }

    // Use IST date string for today (YYYY-MM-DD)
    const today = getTodayInIST();
    console.log("Today (IST):", today);
    // Extract the requested date from the user's message (today, tomorrow, or specific date)
    const requestedDate = extractRequestedDate(message);
    if (requestedDate) {
      console.log("User requested date:", requestedDate);
    } else {
      console.log("No requested date parsed from message.");
    }
    // 1. Find the movie first
    const { data: movies, error: movieError } = await supabase
      .from("movies")
      .select("*")
      .eq("status", "now_showing");
    if (movieError) throw movieError;

    let response = "";
    let suggestions: BookingSuggestion[] = [];

    if (movieName && movies) {
      const movie = movies.find(m =>
        m.title.toLowerCase().includes(movieName.toLowerCase()) ||
        movieName.toLowerCase().includes(m.title.toLowerCase())
      );

      if (movie) {
        // Query showtimes for this movie ONLY for the requested date if specified
        let showtimeQuery = supabase
          .from("showtimes")
          .select("*, theaters(name, location)")
          .eq("movie_id", movie.id);
        if (requestedDate) {
          showtimeQuery = showtimeQuery.eq("show_date", requestedDate);
        } else {
          // If no date specified, show all future showtimes
          showtimeQuery = showtimeQuery.gte("show_date", today);
        }
        const { data: showtimes, error: showtimeError } = await showtimeQuery;
        if (showtimeError) throw showtimeError;
        console.log("Showtimes returned for movie and date:", showtimes);
        if (showtimes && showtimes.length > 0) {
          showtimes.forEach(st => {
            console.log(`Showtime: date=${st.show_date}, time=${st.show_time}, available_seats=${st.available_seats}, occupied_seats=${st.occupied_seats}`);
          });
        } else {
          console.log("No showtimes found for movie and date.");
        }

        // Only show suggestions for the requested date, never fallback to another date
        if (!showtimes || showtimes.length === 0) {
          return {
            response: requestedDate
              ? `I couldn't find any showtimes for "${movie.title}" on ${requestedDate}.`
              : `I couldn't find any upcoming showtimes for "${movie.title}".`,
            suggestions: []
          };
        }

        // Sort showtimes by time
        let sortedShowtimes = showtimes.sort((a, b) => {
          const dateA = new Date(`${a.show_date}T${a.show_time}`);
          const dateB = new Date(`${b.show_date}T${b.show_time}`);
          return dateA.getTime() - dateB.getTime();
        });

        // Filter showtimes with enough available seats
        const validShowtimes = sortedShowtimes.filter(st => {
          const allSeats = Array.isArray(st.available_seats)
            ? st.available_seats
            : JSON.parse(st.available_seats);
          const occupiedSeats = Array.isArray(st.occupied_seats)
            ? st.occupied_seats
            : JSON.parse(st.occupied_seats);
          const actuallyAvailableSeats = allSeats.filter(seat => !occupiedSeats.includes(seat));
          return actuallyAvailableSeats.length >= ticketCount;
        });

        // Remove duplicate showtimes by time (keep first occurrence)
        const uniqueShowtimesByTime: { [key: string]: any } = {};
        validShowtimes.forEach(st => {
          if (!uniqueShowtimesByTime[st.show_time]) {
            uniqueShowtimesByTime[st.show_time] = st;
          }
        });
        let uniqueShowtimes = Object.values(uniqueShowtimesByTime);

        // Only allow specific time slots
        // Forced redeploy: update detected
        const allowedTimes = ["14:30", "20:00", "18:00"];
        // Accept also with seconds and AM/PM
        uniqueShowtimes = uniqueShowtimes.filter(st => {
          const t = st.show_time.trim();
          return allowedTimes.includes(t) ||
            allowedTimes.map(x => x + ":00").includes(t) ||
            (t.endsWith("AM") || t.endsWith("PM")) && (
              (t === "2:30 PM" && allowedTimes.includes("14:30")) ||
              (t === "8:00 PM" && allowedTimes.includes("20:00")) ||
              (t === "6:00 PM" && allowedTimes.includes("18:00"))
            );
        });

        // If this is an alternative seats request, provide multiple seat combinations for each showtime
        if (isAlternativeSeatsRequest) {
          suggestions = [];
          uniqueShowtimes.slice(0, 3).forEach(st => {
          const allSeats = Array.isArray(st.available_seats)
            ? st.available_seats
            : JSON.parse(st.available_seats);
          const occupiedSeats = Array.isArray(st.occupied_seats)
            ? st.occupied_seats
            : JSON.parse(st.occupied_seats);
          const actuallyAvailableSeats = allSeats.filter(seat => !occupiedSeats.includes(seat));
          
            // Generate multiple seat combinations
            const seatCombinations = generateAlternativeSeatCombinations(actuallyAvailableSeats, ticketCount);
            
            seatCombinations.forEach((seats, index) => {
              if (seats.length === ticketCount) {
                suggestions.push({
                  movie: movie.title,
                  theater: st.theaters.name,
                  date: st.show_date,
                  time: st.show_time,
                  seats: seats,
                  price: movie.price * ticketCount,
                  showtimeId: st.id
                });
              }
            });
          });
          
          // Limit to 6 alternative suggestions
          suggestions = suggestions.slice(0, 6);
        } else if (isMoreSeatOptionsRequest) {
          // For "more seat options" requests, generate alternative seat combinations for multiple showtimes
          console.log("🔍 Processing 'more seat options' request for:", movie.title);
          console.log("📊 Available showtimes for seat options:", uniqueShowtimes.length);
          console.log("🎬 Showtimes data:", uniqueShowtimes.map(st => ({
            date: st.show_date,
            time: st.show_time,
            available_seats: st.available_seats,
            occupied_seats: st.occupied_seats
          })));
          
          suggestions = [];
          
          // Generate alternative seat combinations for ALL showtimes (not just 3)
          const showtimesToProcess = uniqueShowtimes; // process all showtimes
          console.log("🎯 Processing showtimes:", showtimesToProcess.length);
          
          for (const showtime of showtimesToProcess) {
            console.log(`🎬 Processing showtime: ${showtime.show_date} at ${showtime.show_time}`);
            
            const allSeats = Array.isArray(showtime.available_seats)
              ? showtime.available_seats
              : JSON.parse(showtime.available_seats);
            const occupiedSeats = Array.isArray(showtime.occupied_seats)
              ? showtime.occupied_seats
              : JSON.parse(showtime.occupied_seats);
            const actuallyAvailableSeats = allSeats.filter(seat => !occupiedSeats.includes(seat));
            
            console.log(`🪑 All seats:`, allSeats);
            console.log(`🚫 Occupied seats:`, occupiedSeats);
            console.log(`✅ Actually available seats:`, actuallyAvailableSeats);
            console.log(`🎫 Requested ticket count:`, ticketCount);

            if (actuallyAvailableSeats.length >= ticketCount) {
              // Generate more diverse seat combinations by using different strategies
              const seatCombinations = generateMoreDiverseSeatCombinations(actuallyAvailableSeats, ticketCount);
              console.log(`🔄 Generated ${seatCombinations.length} diverse seat combinations for this showtime`);
              
              // Create suggestions for each seat combination
              seatCombinations.forEach((seats, index) => {
                suggestions.push({
                  movie: movie.title,
                  theater: showtime.theaters.name,
                  date: showtime.show_date,
                  time: showtime.show_time,
                  seats: seats,
                  price: movie.price * ticketCount,
                  showtimeId: `${showtime.id}-diverse-${index}`
                });
              });
            } else {
              console.log(`⚠️ Not enough available seats for this showtime (need ${ticketCount}, have ${actuallyAvailableSeats.length})`);
            }
          }
          
          console.log("🪑 Total diverse seat suggestions generated:", suggestions.length);
          console.log("📋 Final suggestions:", suggestions);
        } else if (message.toLowerCase().includes('more seat')) {
          // FORCE TEST: If message contains "more seat", treat it as a more seat options request
          console.log("🧪 FORCE TEST: Processing 'more seat' request for:", movie.title);
          
          suggestions = [];
          
          // Generate alternative seat combinations for multiple showtimes (up to 3)
          const showtimesToProcess = uniqueShowtimes.slice(0, 3);
          console.log("🎯 Processing showtimes:", showtimesToProcess.length);
          
          for (const showtime of showtimesToProcess) {
            console.log(`🎬 Processing showtime: ${showtime.show_date} at ${showtime.show_time}`);
            
            const allSeats = Array.isArray(showtime.available_seats)
              ? showtime.available_seats
              : JSON.parse(showtime.available_seats);
            const occupiedSeats = Array.isArray(showtime.occupied_seats)
              ? showtime.occupied_seats
              : JSON.parse(showtime.occupied_seats);
            const actuallyAvailableSeats = allSeats.filter(seat => !occupiedSeats.includes(seat));
            
            console.log(`🪑 All seats:`, allSeats);
            console.log(`🚫 Occupied seats:`, occupiedSeats);
            console.log(`✅ Actually available seats:`, actuallyAvailableSeats);
            console.log(`🎫 Requested ticket count:`, ticketCount);

            if (actuallyAvailableSeats.length >= ticketCount) {
              // Generate more diverse seat combinations by using different strategies
              const seatCombinations = generateMoreDiverseSeatCombinations(actuallyAvailableSeats, ticketCount);
              console.log(`🔄 Generated ${seatCombinations.length} diverse seat combinations for this showtime`);
              
              // Create suggestions for each seat combination
              seatCombinations.forEach((seats, index) => {
                suggestions.push({
                  movie: movie.title,
                  theater: showtime.theaters.name,
                  date: showtime.show_date,
                  time: showtime.show_time,
                  seats: seats,
                  price: movie.price * ticketCount,
                  showtimeId: `${showtime.id}-diverse-${index}`
                });
              });
            } else {
              console.log(`⚠️ Not enough available seats for this showtime (need ${ticketCount}, have ${actuallyAvailableSeats.length})`);
            }
          }
          
          console.log("🪑 Total diverse seat suggestions generated:", suggestions.length);
          console.log("📋 Final suggestions:", suggestions);
        } else {
          // Regular booking suggestions (one per showtime)
          suggestions = uniqueShowtimes.slice(0, 5).map(st => {
            const allSeats = Array.isArray(st.available_seats)
              ? st.available_seats
              : JSON.parse(st.available_seats);
            const occupiedSeats = Array.isArray(st.occupied_seats)
              ? st.occupied_seats
              : JSON.parse(st.occupied_seats);
            const actuallyAvailableSeats = allSeats.filter(seat => !occupiedSeats.includes(seat));
            const selectedSeats = selectBestSeats(actuallyAvailableSeats, ticketCount);
            return {
            movie: movie.title,
              theater: st.theaters.name,
              date: st.show_date,
              time: st.show_time,
            seats: selectedSeats,
            price: movie.price * ticketCount,
              showtimeId: st.id
            };
          });
        }

        // Response message always prompts to select time for the requested date
        if (suggestions.length > 0) {
          if (isAlternativeSeatsRequest) {
            response = `Here are alternative seat options for "${movie.title}"${requestedDate ? ` on ${requestedDate}` : ''}. Choose your preferred seat combination:`;
          } else if (isMoreSeatOptionsRequest) {
            response = `Here are additional seat options for "${movie.title}". Choose your preferred seat combination:`;
        } else {
            response = requestedDate
              ? `Here are available showtimes for "${movie.title}" on ${requestedDate}. Please select your preferred time to proceed with booking.`
              : `Here are available showtimes for "${movie.title}". Please select your preferred date and time to proceed with booking.`;
          }
        } else {
          if (isMoreSeatOptionsRequest) {
            response = `No additional seat options available for "${movie.title}". All available options have been shown.`;
            } else {
          response = requestedDate
            ? `There are no available seats for "${movie.title}" on ${requestedDate} for ${ticketCount} ticket(s). Please try a different number of tickets or another day.`
            : `I found "${movie.title}" but there are not enough available seats for ${ticketCount} ticket(s) in the upcoming showtimes. Please check other showtimes or choose a different number of tickets.`;
          }
        }
      } else {
        response = `I couldn't find "${movieName}" in our current listings. Here are some available movies: ${movies.map(m => m.title).join(", ")}. Which one would you like to book ${ticketCount} ticket(s) for?`;
      }
    } else {
      const movieList = movies?.map(m => `${m.title} (${m.genre})`).join(", ") || "No movies available";
      const ticketText = ticketCount === 1 ? "1 ticket" : `${ticketCount} tickets`;
      response = `Here are our currently available movies: ${movieList}. Which movie would you like to book ${ticketText} for?`;
    }

    return { response, suggestions };
  } catch (error) {
    console.error("Booking request error:", error);
    return {
      response: "I'm having trouble accessing movie information right now. Please try again later or visit our Movies page to book directly.",
      suggestions: []
    };
  }
}

function parseMovieAndTickets(message: string): { movieName: string | null, ticketCount: number } {
  const lowerMessage = message.toLowerCase();
  
  // Enhanced patterns to extract ticket count from various formats
  const ticketPatterns = [
    // "book minecraft 2", "book minecraft 3 tickets", etc.
    /(?:book|ticket|movie|watch)\s+(.+?)\s+(\d+)(?:\s+tickets?)?$/i,
    // "book 2 tickets for minecraft", "book 3 tickets for minecraft"
    /(?:book|ticket)\s+(\d+)\s+tickets?\s+(?:for\s+)?(.+)/i,
    // "2 tickets for minecraft", "3 tickets minecraft"
    /(\d+)\s+tickets?\s+(?:for\s+)?(.+)/i,
    // "minecraft 2 tickets", "minecraft 3"
    /(.+?)\s+(\d+)(?:\s+tickets?)?$/i
  ];

  for (const pattern of ticketPatterns) {
    const match = lowerMessage.match(pattern);
    if (match) {
      if (pattern.source.includes('(\\d+)\\s+tickets?\\s+')) {
        // Pattern where number comes first: "2 tickets for minecraft"
        const ticketCount = parseInt(match[1]);
        const movieName = match[2].trim();
        if (ticketCount >= 1 && ticketCount <= 10 && movieName.length > 0) {
          return { movieName, ticketCount };
        }
      } else {
        // Pattern where movie comes first: "minecraft 2"
        const movieName = match[1].trim();
        const ticketCount = parseInt(match[2]);
        if (ticketCount >= 1 && ticketCount <= 10 && movieName.length > 0) {
          return { movieName, ticketCount };
        }
      }
    }
  }

  // Fallback: look for explicit ticket mentions
  const explicitTicketMatch = lowerMessage.match(/(?:one|1|single)\s+ticket/i);
  if (explicitTicketMatch) {
    return { movieName: null, ticketCount: 1 };
  }

  const twoTicketMatch = lowerMessage.match(/(?:two|2|double|couple)\s+tickets?/i);
  if (twoTicketMatch) {
    return { movieName: null, ticketCount: 2 };
  }

  // Extract just movie name without ticket count
  const movieOnlyMatch = lowerMessage.match(/(?:book|ticket|movie|watch)\s+(?:for\s+)?["']?([^"']+?)["']?(?:\s+(?:movie|film|show))?$/i);
  if (movieOnlyMatch) {
    const movieName = movieOnlyMatch[1].trim();
    // Make sure it's not just a number
    if (movieName && !/^\d+$/.test(movieName)) {
      return { movieName, ticketCount: 1 }; // Default to 1 ticket
    }
  }

  return { movieName: null, ticketCount: 1 };
}

async function handleCheckBookings(userId?: string) {
  if (!userId) {
    return "Please log in to check your bookings.";
  }

  try {
    const { data: bookings, error } = await supabase
      .from("bookings")
      .select(`
        *,
        showtimes (
          show_date,
          show_time,
          movies (title),
          theaters (name, location)
        )
      `)
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .limit(5);

    if (error) throw error;

    if (!bookings || bookings.length === 0) {
      return "You don't have any bookings yet. Browse our movies and book your first ticket!";
    }

    const now = new Date();
    const upcoming = bookings.filter(b => 
      new Date(`${b.showtimes.show_date}T${b.showtimes.show_time}`) > now && 
      b.booking_status !== "cancelled"
    );

    if (upcoming.length > 0) {
      const upcomingList = upcoming.map(b => 
        `${b.showtimes.movies.title} on ${b.showtimes.show_date} at ${b.showtimes.show_time} (${b.booking_status})`
      ).join(", ");
      
      return {
        response: `You have ${upcoming.length} upcoming booking(s): ${upcomingList}. Visit your "My Bookings" page for full details and management options.`,
        bookings: upcoming.map(b => ({
          id: b.id,
          movie: b.showtimes.movies.title,
          date: b.showtimes.show_date,
          time: b.showtimes.show_time,
          theater: b.showtimes.theaters.name,
          location: b.showtimes.theaters.location,
          reference: b.booking_reference,
          status: b.booking_status,
          seats: Array.isArray(b.seats) ? b.seats : JSON.parse(b.seats),
          total_amount: b.total_amount,
          created_at: b.created_at
        }))
      };
    } else {
      return "You don't have any upcoming bookings. Your past bookings are available in the 'My Bookings' section.";
    }
  } catch (error) {
    console.error("Check bookings error:", error);
    return "I'm having trouble accessing your booking information. Please visit the My Bookings page directly.";
  }
}

async function handleMovieInfo(message: string) {
  try {
    const { data: movies, error } = await supabase
      .from("movies")
      .select(`
        *,
        showtimes (
          show_date,
          show_time,
          theaters (name, location)
        )
      `)
      .eq("status", "now_showing")
      .limit(3);

    if (error) throw error;

    if (!movies || movies.length === 0) {
      return "Currently, we don't have any movies showing. Please check back later!";
    }

    const movieInfo = movies.map(movie => {
      const showtimes = movie.showtimes.length > 0 
        ? `Showtimes: ${movie.showtimes.slice(0, 2).map(s => `${s.show_date} at ${s.show_time} (${s.theaters.name})`).join(", ")}`
        : "No showtimes available";
      
      return `${movie.title} (${movie.genre}) - ${movie.duration} min, $${movie.price}. ${showtimes}`;
    }).join("\n\n");

    return `Here are our current movies:\n\n${movieInfo}\n\nWould you like to book tickets for any of these movies? You can specify how many tickets you need (e.g., "book 2 tickets for [movie]").`;
  } catch (error) {
    console.error("Movie info error:", error);
    return "I'm having trouble getting movie information. Please visit our Movies page for the latest showtimes and details.";
  }
}

async function handleGeneralQuery(message: string) {
  const responses = [
    "I'm here to help you with movie bookings! I can help you book tickets (just tell me how many - 1, 2, 3, etc.), check your bookings, cancel reservations by movie name, and provide movie information. What would you like to do?",
    "Welcome to QuickShow Cinema! I can assist you with booking tickets for any number of seats, managing your reservations, cancelling specific movie bookings, and answering questions about our movies and showtimes. How can I help you today?",
    "I'm your cinema assistant! Feel free to ask me about available movies, booking tickets (specify how many you need), checking your reservations, or cancelling bookings by telling me which movie to cancel. What interests you?",
  ];
  
  return responses[Math.floor(Math.random() * responses.length)];
}

async function handleBookingQuery(message: string, userId?: string) {
  if (!userId) {
    return "Please log in to view your booking information.";
  }

  try {
    // Extract movie name and date from the query
    const lowerMessage = message.toLowerCase();
    let movieName = null;
    let queryDate = null;

    // Extract movie name
    const moviePatterns = [
      /booking for (.+?) on/i,
      /my booking for (.+)/i,
      /booking (.+)/i
    ];

    for (const pattern of moviePatterns) {
      const match = lowerMessage.match(pattern);
      if (match) {
        movieName = match[1].trim();
        break;
      }
    }

    // Extract date
    const dateMatch = lowerMessage.match(/(\d{4}-\d{2}-\d{2})/);
    if (dateMatch) {
      queryDate = dateMatch[1];
    }

    // Get user's bookings
    const { data: bookings, error } = await supabase
      .from("bookings")
      .select(`
        *,
        showtimes (
          show_date,
          show_time,
          movies (title),
          theaters (name, location)
        )
      `)
      .eq("user_id", userId)
      .eq("booking_status", "confirmed")
      .order("created_at", { ascending: false });

    if (error) throw error;

    if (!bookings || bookings.length === 0) {
      return "You don't have any confirmed bookings. Would you like to book a movie?";
    }

    // If no specific movie mentioned, return all bookings
    if (!movieName) {
      return {
        response: `You have ${bookings.length} booking(s). Here are your current bookings:`,
        bookings: bookings.map(b => ({
          id: b.id,
          movie: b.showtimes.movies.title,
          date: b.showtimes.show_date,
          time: b.showtimes.show_time,
          theater: b.showtimes.theaters.name,
          location: b.showtimes.theaters.location,
          reference: b.booking_reference,
          seats: Array.isArray(b.seats) ? b.seats : JSON.parse(b.seats),
          total_amount: b.total_amount,
          created_at: b.created_at
        }))
      };
    }

    // Filter by movie if specified
    let filteredBookings = bookings;
    if (movieName) {
      filteredBookings = bookings.filter(b => {
        const movieTitle = b.showtimes?.movies?.title?.toLowerCase() || '';
        return movieTitle.includes(movieName.toLowerCase()) || movieName.toLowerCase().includes(movieTitle);
      });
    }

    // Filter by date if specified
    if (queryDate) {
      filteredBookings = filteredBookings.filter(b => b.showtimes.show_date === queryDate);
    }

    if (filteredBookings.length === 0) {
      return movieName 
        ? `No bookings found for "${movieName}"${queryDate ? ` on ${queryDate}` : ''}.`
        : `No bookings found${queryDate ? ` for ${queryDate}` : ''}.`;
    }

    // Return detailed booking information
    const bookingInfo = filteredBookings.map(b => ({
      id: b.id,
      movie: b.showtimes.movies.title,
      date: b.showtimes.show_date,
      time: b.showtimes.show_time,
      theater: b.showtimes.theaters.name,
      location: b.showtimes.theaters.location,
      reference: b.booking_reference,
      seats: Array.isArray(b.seats) ? b.seats : JSON.parse(b.seats),
      total_amount: b.total_amount,
      created_at: b.created_at
    }));

    return {
      response: `Here are your booking details${movieName ? ` for "${movieName}"` : ''}${queryDate ? ` on ${queryDate}` : ''}:`,
      bookings: bookingInfo
    };

  } catch (error) {
    console.error("Booking query error:", error);
    return "I'm having trouble accessing your booking information. Please try again.";
  }
}

// Smart seat selection function
function selectBestSeats(availableSeats: string[], ticketCount: number): string[] {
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
  const seatsByRow: { [key: string]: string[] } = {};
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

// NEW: Function to generate alternative seat combinations
function generateAlternativeSeatCombinations(availableSeats: string[], ticketCount: number): string[][] {
  if (availableSeats.length === 0 || ticketCount === 0) {
    console.log("❌ No available seats or invalid ticket count for alternatives");
    return [];
  }

  console.log(`🎯 Generating alternative combinations for ${ticketCount} tickets from ${availableSeats.length} available seats`);
  
  // Filter out invalid seats (only allow A-J rows)
  const validSeats = availableSeats.filter(seat => {
    const row = seat[0];
    return row >= 'A' && row <= 'J';
  });

  if (validSeats.length < ticketCount) {
    console.log(`⚠️ Not enough valid seats for alternatives (need ${ticketCount}, have ${validSeats.length})`);
    return [];
  }

  const combinations: string[][] = [];
  const usedCombinations: Set<string> = new Set();
  
  // Sort seats by row and seat number
  const seatsByRow: { [key: string]: string[] } = {};
  
  validSeats.forEach(seat => {
    const row = seat[0]; // A, B, C, etc.
    if (!seatsByRow[row]) {
      seatsByRow[row] = [];
    }
    seatsByRow[row].push(seat);
  });

  const rows = Object.keys(seatsByRow).sort();
  console.log("📊 Available rows:", rows);
  
  // Strategy 1: Different rows for each combination
  for (let i = 0; i < Math.min(rows.length, 3); i++) {
    const row = rows[i];
    const rowSeats = seatsByRow[row].sort();
    
    if (rowSeats.length >= ticketCount) {
      // Take seats from the beginning of this row
      const seats = rowSeats.slice(0, ticketCount);
      const key = JSON.stringify(seats.sort());
      
      if (!usedCombinations.has(key)) {
        combinations.push([...seats]);
        usedCombinations.add(key);
        console.log(`🎯 Strategy 1 - Row ${row}:`, seats);
      }
    }
  }
  
  // Strategy 2: Middle seats from different rows
  for (let i = 0; i < Math.min(rows.length, 3) && combinations.length < 5; i++) {
    const row = rows[i];
    const rowSeats = seatsByRow[row].sort();
    
    if (rowSeats.length >= ticketCount) {
      // Take seats from the middle of this row
      const startIndex = Math.floor((rowSeats.length - ticketCount) / 2);
      const seats = rowSeats.slice(startIndex, startIndex + ticketCount);
      const key = JSON.stringify(seats.sort());
      
      if (!usedCombinations.has(key)) {
        combinations.push([...seats]);
        usedCombinations.add(key);
        console.log(`🎯 Strategy 2 - Row ${row} (middle):`, seats);
      }
    }
  }
  
  // Strategy 3: End seats from different rows
  for (let i = 0; i < Math.min(rows.length, 3) && combinations.length < 8; i++) {
    const row = rows[i];
    const rowSeats = seatsByRow[row].sort();
    
    if (rowSeats.length >= ticketCount) {
      // Take seats from the end of this row
      const seats = rowSeats.slice(-ticketCount);
      const key = JSON.stringify(seats.sort());
      
      if (!usedCombinations.has(key)) {
        combinations.push([...seats]);
        usedCombinations.add(key);
        console.log(`🎯 Strategy 3 - Row ${row} (end):`, seats);
      }
    }
  }
  
  // Strategy 4: Mixed seats from different rows (if we still need more)
  if (combinations.length < 10) {
    const mixedSeats: string[] = [];
    const usedSeats: Set<string> = new Set();
    
    // Collect seats that haven't been used yet
  for (const row of rows) {
    const rowSeats = seatsByRow[row].sort();
    for (const seat of rowSeats) {
        if (!usedSeats.has(seat)) {
          mixedSeats.push(seat);
          usedSeats.add(seat);
          if (mixedSeats.length === ticketCount) {
            const key = JSON.stringify(mixedSeats.sort());
            if (!usedCombinations.has(key)) {
              combinations.push([...mixedSeats]);
              usedCombinations.add(key);
              console.log(`🎯 Strategy 4 - Mixed:`, mixedSeats);
              break;
            }
          }
        }
      }
      if (mixedSeats.length === ticketCount) break;
    }
  }
  
  // Strategy 5: Simple combinations if still not enough
  if (combinations.length < 5) {
    for (let i = 0; i <= validSeats.length - ticketCount && combinations.length < 8; i++) {
      const seats = validSeats.slice(i, i + ticketCount);
      const key = JSON.stringify(seats.sort());
      if (!usedCombinations.has(key)) {
        combinations.push([...seats]);
        usedCombinations.add(key);
        console.log(`🎯 Strategy 5 - Simple slice:`, seats);
      }
    }
  }
  
  // Strategy 6: Random combinations if still not enough
  if (combinations.length < 3) {
    console.log("🎲 Using random strategy to generate more combinations");
    const shuffledSeats = [...validSeats].sort(() => Math.random() - 0.5);
    for (let i = 0; i <= shuffledSeats.length - ticketCount && combinations.length < 8; i++) {
      const seats = shuffledSeats.slice(i, i + ticketCount);
      const key = JSON.stringify(seats.sort());
      if (!usedCombinations.has(key)) {
        combinations.push([...seats]);
        usedCombinations.add(key);
        console.log(`🎯 Strategy 6 - Random:`, seats);
      }
    }
  }
  
  // Strategy 7: Every possible combination if still not enough
  if (combinations.length < 2) {
    console.log("🔄 Using exhaustive strategy to generate combinations");
    for (let i = 0; i <= validSeats.length - ticketCount; i++) {
      const seats = validSeats.slice(i, i + ticketCount);
      const key = JSON.stringify(seats.sort());
      if (!usedCombinations.has(key)) {
        combinations.push([...seats]);
        usedCombinations.add(key);
        console.log(`🎯 Strategy 7 - Exhaustive:`, seats);
        if (combinations.length >= 8) break;
      }
    }
  }
  
  console.log(`🎬 Generated ${combinations.length} alternative combinations:`, combinations);
  
  // If we still don't have enough combinations, force generate some
  if (combinations.length < 2) {
    console.log("🔄 Force generating basic combinations...");
    
    // Simple sequential combinations
    for (let i = 0; i <= validSeats.length - ticketCount && combinations.length < 8; i++) {
      const seats = validSeats.slice(i, i + ticketCount);
      const key = JSON.stringify(seats.sort());
      if (!usedCombinations.has(key)) {
        combinations.push([...seats]);
        usedCombinations.add(key);
        console.log(`🎯 Force Strategy - Sequential:`, seats);
      }
    }
    
    // Random combinations
    if (combinations.length < 5) {
      const shuffled = [...validSeats].sort(() => Math.random() - 0.5);
      for (let i = 0; i <= shuffled.length - ticketCount && combinations.length < 8; i++) {
        const seats = shuffled.slice(i, i + ticketCount);
        const key = JSON.stringify(seats.sort());
        if (!usedCombinations.has(key)) {
          combinations.push([...seats]);
          usedCombinations.add(key);
          console.log(`🎯 Force Strategy - Random:`, seats);
        }
      }
    }
  }
  
  console.log(`🎬 Final total: ${combinations.length} combinations generated`);
  return combinations.slice(0, 8);
}

// NEW: Function to generate more diverse seat combinations
function generateMoreDiverseSeatCombinations(availableSeats: string[], ticketCount: number): string[][] {
  if (availableSeats.length === 0 || ticketCount === 0) {
    console.log("❌ No available seats or invalid ticket count");
    return [];
  }

  console.log(`🎯 Generating diverse combinations for ${ticketCount} tickets from ${availableSeats.length} available seats`);

  const combinations: string[][] = [];
  const usedCombinations: Set<string> = new Set();
  
  // Sort seats by row and seat number
  const seatsByRow: { [key: string]: string[] } = {};
  
  availableSeats.forEach(seat => {
    const row = seat[0]; // A, B, C, etc.
    if (!seatsByRow[row]) {
      seatsByRow[row] = [];
    }
    seatsByRow[row].push(seat);
  });

  const rows = Object.keys(seatsByRow).sort();
  console.log("📊 Available rows:", rows);
  console.log("🪑 Seats per row:", Object.fromEntries(Object.entries(seatsByRow).map(([row, seats]) => [row, seats.length])));
  
  // Strategy 1: Different rows for each combination
  for (let i = 0; i < Math.min(rows.length, 3); i++) {
    const row = rows[i];
    const rowSeats = seatsByRow[row].sort();
    
    if (rowSeats.length >= ticketCount) {
      // Take seats from the beginning of this row
      const seats = rowSeats.slice(0, ticketCount);
      const key = JSON.stringify(seats.sort());
      
      if (!usedCombinations.has(key)) {
        combinations.push([...seats]);
        usedCombinations.add(key);
        console.log(`🎯 Strategy 1 - Row ${row}:`, seats);
      }
    }
  }
  
  // Strategy 2: Middle seats from different rows
  for (let i = 0; i < Math.min(rows.length, 3) && combinations.length < 5; i++) {
    const row = rows[i];
    const rowSeats = seatsByRow[row].sort();
    
    if (rowSeats.length >= ticketCount) {
      // Take seats from the middle of this row
      const startIndex = Math.floor((rowSeats.length - ticketCount) / 2);
      const seats = rowSeats.slice(startIndex, startIndex + ticketCount);
      const key = JSON.stringify(seats.sort());
      
      if (!usedCombinations.has(key)) {
        combinations.push([...seats]);
        usedCombinations.add(key);
        console.log(`🎯 Strategy 2 - Row ${row} (middle):`, seats);
      }
    }
  }
  
  // Strategy 3: End seats from different rows
  for (let i = 0; i < Math.min(rows.length, 3) && combinations.length < 8; i++) {
    const row = rows[i];
    const rowSeats = seatsByRow[row].sort();
    
    if (rowSeats.length >= ticketCount) {
      // Take seats from the end of this row
      const seats = rowSeats.slice(-ticketCount);
      const key = JSON.stringify(seats.sort());
      
      if (!usedCombinations.has(key)) {
        combinations.push([...seats]);
        usedCombinations.add(key);
        console.log(`🎯 Strategy 3 - Row ${row} (end):`, seats);
      }
    }
  }
  
  // Strategy 4: Mixed seats from different rows (if we still need more)
  if (combinations.length < 10) {
  const mixedSeats: string[] = [];
    const usedSeats: Set<string> = new Set();
    
    // Collect seats that haven't been used yet
  for (const row of rows) {
    const rowSeats = seatsByRow[row].sort();
    for (const seat of rowSeats) {
        if (!usedSeats.has(seat)) {
      mixedSeats.push(seat);
          usedSeats.add(seat);
      if (mixedSeats.length === ticketCount) {
            const key = JSON.stringify(mixedSeats.sort());
            if (!usedCombinations.has(key)) {
        combinations.push([...mixedSeats]);
              usedCombinations.add(key);
              console.log(`🎯 Strategy 4 - Mixed:`, mixedSeats);
        break;
            }
          }
      }
    }
    if (mixedSeats.length === ticketCount) break;
    }
  }
  
  // Strategy 5: Simple combinations if still not enough
  if (combinations.length < 5) {
    for (let i = 0; i <= availableSeats.length - ticketCount && combinations.length < 8; i++) {
      const seats = availableSeats.slice(i, i + ticketCount);
      const key = JSON.stringify(seats.sort());
      if (!usedCombinations.has(key)) {
        combinations.push([...seats]);
        usedCombinations.add(key);
        console.log(`🎯 Strategy 5 - Simple slice:`, seats);
      }
    }
  }
  
  // Strategy 6: Random combinations if still not enough
  if (combinations.length < 3) {
    console.log("🎲 Using random strategy to generate more combinations");
    const shuffledSeats = [...availableSeats].sort(() => Math.random() - 0.5);
    for (let i = 0; i <= shuffledSeats.length - ticketCount && combinations.length < 8; i++) {
      const seats = shuffledSeats.slice(i, i + ticketCount);
      const key = JSON.stringify(seats.sort());
      if (!usedCombinations.has(key)) {
        combinations.push([...seats]);
        usedCombinations.add(key);
        console.log(`🎯 Strategy 6 - Random:`, seats);
      }
    }
  }
  
  // Strategy 7: Every possible combination if still not enough
  if (combinations.length < 2) {
    console.log("🔄 Using exhaustive strategy to generate combinations");
    for (let i = 0; i <= availableSeats.length - ticketCount; i++) {
      const seats = availableSeats.slice(i, i + ticketCount);
      const key = JSON.stringify(seats.sort());
      if (!usedCombinations.has(key)) {
        combinations.push([...seats]);
        usedCombinations.add(key);
        console.log(`🎯 Strategy 7 - Exhaustive:`, seats);
        if (combinations.length >= 8) break;
      }
    }
  }
  
  console.log(`🎬 Generated ${combinations.length} diverse combinations:`, combinations);
  
  // If we still don't have enough combinations, force generate some
  if (combinations.length < 2) {
    console.log("🔄 Force generating basic combinations...");
    
    // Simple sequential combinations
    for (let i = 0; i <= availableSeats.length - ticketCount && combinations.length < 8; i++) {
      const seats = availableSeats.slice(i, i + ticketCount);
      const key = JSON.stringify(seats.sort());
      if (!usedCombinations.has(key)) {
        combinations.push([...seats]);
        usedCombinations.add(key);
        console.log(`🎯 Force Strategy - Sequential:`, seats);
      }
    }
    
    // Random combinations
    if (combinations.length < 5) {
      const shuffled = [...availableSeats].sort(() => Math.random() - 0.5);
      for (let i = 0; i <= shuffled.length - ticketCount && combinations.length < 8; i++) {
        const seats = shuffled.slice(i, i + ticketCount);
        const key = JSON.stringify(seats.sort());
        if (!usedCombinations.has(key)) {
          combinations.push([...seats]);
          usedCombinations.add(key);
          console.log(`🎯 Force Strategy - Random:`, seats);
        }
      }
    }
  }
  
  console.log(`🎬 Final total: ${combinations.length} combinations generated`);
  return combinations.slice(0, 8);
}

async function handleMoreSuggestionsRequest(message: string, userId?: string) {
  try {
    console.log("🎯 Processing 'more suggestions' request:", message);
    
    // Strictly extract the movie name from the message
    let movieName = null;
    const seatOptionsPattern = /seat options for ([\w\s]+)/i;
    const showtimesPattern = /showtimes for ([\w\s]+)/i;
    const matchSeat = message.match(seatOptionsPattern);
    const matchShowtime = message.match(showtimesPattern);
    if (matchSeat && matchSeat[1]) {
      movieName = matchSeat[1].trim();
    } else if (matchShowtime && matchShowtime[1]) {
      movieName = matchShowtime[1].trim();
    }
    console.log("🔍 Extracted movie name for more suggestions:", movieName);
    const { ticketCount } = parseMovieAndTickets(message);
    
    // 1. Find the specific movie ONLY if movieName is present
    let movie = null;
    if (movieName) {
      const { data: movies, error: movieError } = await supabase
        .from("movies")
        .select("*")
        .eq("status", "now_showing")
        .ilike("title", `%${movieName}%`);
      if (movieError) throw movieError;
      movie = movies && movies.length > 0 ? movies[0] : null;
      console.log("🎬 Found specific movie:", movie?.title);
      // If movieName was provided but not found, return a message and no suggestions
      if (!movie) {
        return {
          response: `No upcoming showtimes available for \"${movieName}\".`,
          suggestions: []
        };
      }
    } else {
      // If no movieName, fallback to first available movie
      const { data: movies, error: movieError } = await supabase
        .from("movies")
        .select("*")
        .eq("status", "now_showing");
      if (movieError) throw movieError;
      if (!movies || movies.length === 0) {
        return {
          response: "No movies are currently available for booking.",
          suggestions: []
        };
      }
      movie = movies[0];
      console.log("🎬 Using first available movie:", movie.title);
    }

    // 2. Get showtimes for this movie
    const today = getTodayInIST();
    const { data: showtimes, error: showtimeError } = await supabase
      .from("showtimes")
      .select("*, theaters(name, location)")
      .eq("movie_id", movie.id)
      .gte("show_date", today);
    
    if (showtimeError) throw showtimeError;

    if (!showtimes || showtimes.length === 0) {
      return {
        response: `No upcoming showtimes available for \"${movie.title}\".`,
        suggestions: []
      };
    }

    // 3. Generate suggestions based on request type
    let suggestions: BookingSuggestion[] = [];
    const finalTicketCount = ticketCount || 1; // Default to 1 ticket for more suggestions

    if (message.toLowerCase().includes('seat') || 
        message.toLowerCase().includes('seats')) {
      // Generate diverse seat combinations
      console.log("🪑 Generating seat suggestions for:", movie.title);
      console.log("📊 Total showtimes available:", showtimes.length);
      
      const showtimesToProcess = showtimes.slice(0, 3);
      console.log("🎯 Processing showtimes:", showtimesToProcess.length);
      
      for (const showtime of showtimesToProcess) {
        console.log(`🎬 Processing showtime: ${showtime.show_date} at ${showtime.show_time}`);
        
        const allSeats = Array.isArray(showtime.available_seats)
          ? showtime.available_seats
          : JSON.parse(showtime.available_seats);
        const occupiedSeats = Array.isArray(showtime.occupied_seats)
          ? showtime.occupied_seats
          : JSON.parse(showtime.occupied_seats);
        const actuallyAvailableSeats = allSeats.filter(seat => !occupiedSeats.includes(seat));

        console.log(`🪑 All seats:`, allSeats);
        console.log(`🚫 Occupied seats:`, occupiedSeats);
        console.log(`✅ Actually available seats:`, actuallyAvailableSeats);
        console.log(`🎫 Requested ticket count:`, finalTicketCount);

        if (actuallyAvailableSeats.length >= finalTicketCount) {
          const seatCombinations = generateMoreDiverseSeatCombinations(actuallyAvailableSeats, finalTicketCount);
          console.log(`🔄 Generated ${seatCombinations.length} seat combinations for this showtime`);
          
          seatCombinations.forEach((seats, index) => {
            suggestions.push({
              movie: movie.title,
              theater: showtime.theaters.name,
              date: showtime.show_date,
              time: showtime.show_time,
              seats: seats,
              price: movie.price * finalTicketCount,
              showtimeId: `${showtime.id}-more-${index}`
            });
          });
        } else {
          console.log(`⚠️ Not enough available seats for this showtime (need ${finalTicketCount}, have ${actuallyAvailableSeats.length})`);
        }
      }
      
      console.log("🪑 Total seat suggestions generated:", suggestions.length);
      console.log("📋 Final suggestions:", suggestions);
    } else {
      // Generate regular showtime suggestions
      console.log("🎬 Generating showtime suggestions for:", movie.title);
      
      suggestions = showtimes.slice(0, 5).map(st => {
        const allSeats = Array.isArray(st.available_seats)
          ? st.available_seats
          : JSON.parse(st.available_seats);
        const occupiedSeats = Array.isArray(st.occupied_seats)
          ? st.occupied_seats
          : JSON.parse(st.occupied_seats);
        const actuallyAvailableSeats = allSeats.filter(seat => !occupiedSeats.includes(seat));
        const selectedSeats = selectBestSeats(actuallyAvailableSeats, finalTicketCount);
        
        return {
          movie: movie.title,
          theater: st.theaters.name,
          date: st.show_date,
          time: st.show_time,
          seats: selectedSeats,
          price: movie.price * finalTicketCount,
          showtimeId: st.id
        };
      });
      
      console.log("🎬 Generated showtime suggestions:", suggestions.length);
    }

    // 4. Return response
    if (suggestions.length > 0) {
      const response = message.toLowerCase().includes('seat') || 
                      message.toLowerCase().includes('seats')
        ? `Here are more seat options for "${movie.title}":`
        : `Here are more showtime options for "${movie.title}":`;
      
      return { response, suggestions };
    } else {
      // For seat requests, force generate some suggestions even if the main logic failed
      if (message.toLowerCase().includes('seat') || 
          message.toLowerCase().includes('seats')) {
        console.log("🔄 No suggestions generated, forcing generation of seat options...");
        
        // Force generate seat suggestions using the first showtime
        const firstShowtime = showtimes[0];
        if (firstShowtime) {
          const allSeats = Array.isArray(firstShowtime.available_seats)
            ? firstShowtime.available_seats
            : JSON.parse(firstShowtime.available_seats);
          const occupiedSeats = Array.isArray(firstShowtime.occupied_seats)
            ? firstShowtime.occupied_seats
            : JSON.parse(firstShowtime.occupied_seats);
          const actuallyAvailableSeats = allSeats.filter(seat => !occupiedSeats.includes(seat));
          
          console.log("🔄 Force generating from available seats:", actuallyAvailableSeats);
          
          // Generate simple combinations
          for (let i = 0; i < Math.min(5, actuallyAvailableSeats.length - finalTicketCount + 1); i++) {
            const seats = actuallyAvailableSeats.slice(i, i + finalTicketCount);
            if (seats.length === finalTicketCount) {
              suggestions.push({
                movie: movie.title,
                theater: firstShowtime.theaters.name,
                date: firstShowtime.show_date,
                time: firstShowtime.show_time,
                seats: seats,
                price: movie.price * finalTicketCount,
                showtimeId: `${firstShowtime.id}-forced-${i}`
              });
            }
          }
          
          // Also try reverse order
          for (let i = 0; i < Math.min(3, actuallyAvailableSeats.length - finalTicketCount + 1); i++) {
            const seats = actuallyAvailableSeats.slice(-(i + finalTicketCount), -i || undefined);
            if (seats.length === finalTicketCount) {
              suggestions.push({
                movie: movie.title,
                theater: firstShowtime.theaters.name,
                date: firstShowtime.show_date,
                time: firstShowtime.show_time,
                seats: seats,
                price: movie.price * finalTicketCount,
                showtimeId: `${firstShowtime.id}-forced-reverse-${i}`
              });
            }
          }
          
          console.log("🔄 Force generated suggestions:", suggestions.length);
          
          if (suggestions.length > 0) {
            return { 
              response: `Here are more seat options for "${movie.title}":`,
              suggestions 
            };
          }
        }
      }
      
      const response = message.toLowerCase().includes('seat') || 
                      message.toLowerCase().includes('seats')
        ? `I couldn't find any other seat options for ${movie.title}. Showing the previous suggestions.`
        : `No additional showtime options available for "${movie.title}".`;
      
      return { response, suggestions: [] };
    }

  } catch (error) {
    console.error("More suggestions request error:", error);
    return {
      response: "I'm having trouble generating more suggestions right now. Please try again later.",
      suggestions: []
    };
  }
}

// Helper to get today's date in Asia/Kolkata (IST) timezone
function getTodayInIST() {
  const now = new Date();
  // IST is UTC+5:30, so add 5.5 hours in ms
  const istOffset = 5.5 * 60 * 60 * 1000;
  const utc = now.getTime() + (now.getTimezoneOffset() * 60000);
  const istNow = new Date(utc + istOffset);
  return istNow.getFullYear() + '-' +
    String(istNow.getMonth() + 1).padStart(2, '0') + '-' +
    String(istNow.getDate()).padStart(2, '0');
}

// Helper to extract a date (YYYY-MM-DD) from the user's message
function extractDateFromMessage(message: string): string | null {
  const match = message.match(/\b(20\d{2}-\d{2}-\d{2})\b/);
  return match ? match[1] : null;
}

function extractRequestedDate(message: string): string | null {
  const lower = message.toLowerCase();
  // Match YYYY-MM-DD
  const dateMatch = lower.match(/\b(20\d{2}-\d{2}-\d{2})\b/);
  if (dateMatch) return dateMatch[1];

  // Dynamically compute IST time based on actual current UTC time
  const now = new Date();
  const istOffset = 5.5 * 60 * 60 * 1000;
  const utc = now.getTime() + (now.getTimezoneOffset() * 60000);
  const nowIST = new Date(utc + istOffset);
  const pad = (n: number) => n.toString().padStart(2, '0');
  const todayStr = `${nowIST.getFullYear()}-${pad(nowIST.getMonth() + 1)}-${pad(nowIST.getDate())}`;

  if (lower.includes('today')) {
    return todayStr;
  }
  if (lower.includes('tomorrow')) {
    const tomorrow = new Date(nowIST);
    tomorrow.setDate(nowIST.getDate() + 1);
    const tomorrowStr = `${tomorrow.getFullYear()}-${pad(tomorrow.getMonth() + 1)}-${pad(tomorrow.getDate())}`;
    return tomorrowStr;
  }
  return null;
}

serve(handler);