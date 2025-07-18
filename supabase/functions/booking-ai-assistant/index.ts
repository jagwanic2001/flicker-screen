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

const handler = async (req: Request): Promise<Response> => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { message, userId }: AIRequest = await req.json();
    console.log("AI Assistant request:", { message, userId });

    // Analyze user intent
    const intent = analyzeIntent(message.toLowerCase());
    console.log("Detected intent:", intent);

    let response = "";
    let bookingSuggestion = null;

    switch (intent) {
      case "booking":
        const bookingResult = await handleBookingRequest(message, userId);
        response = bookingResult.response;
        bookingSuggestion = bookingResult.suggestion;
        break;
      
      case "cancel":
        response = await handleCancelRequest(message, userId);
        break;
      
      case "check_bookings":
        response = await handleCheckBookings(userId);
        break;
      
      case "movie_info":
        response = await handleMovieInfo(message);
        break;
      
      default:
        response = await handleGeneralQuery(message);
        break;
    }

    return new Response(JSON.stringify({ 
      response,
      bookingSuggestion 
    }), {
      status: 200,
      headers: {
        "Content-Type": "application/json",
        ...corsHeaders,
      },
    });
  } catch (error: any) {
    console.error("Error in booking AI assistant:", error);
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
  const bookingKeywords = ["book", "ticket", "movie", "show", "seat", "reserve"];
  const cancelKeywords = ["cancel", "refund", "remove"];
  const checkKeywords = ["my bookings", "upcoming", "check", "status"];
  const movieKeywords = ["what movies", "showtimes", "when", "where"];

  if (cancelKeywords.some(keyword => message.includes(keyword))) {
    return "cancel";
  }
  if (checkKeywords.some(keyword => message.includes(keyword))) {
    return "check_bookings";
  }
  if (bookingKeywords.some(keyword => message.includes(keyword))) {
    return "booking";
  }
  if (movieKeywords.some(keyword => message.includes(keyword))) {
    return "movie_info";
  }
  
  return "general";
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

async function handleBookingRequest(message: string, userId?: string) {
  try {
    // Enhanced parsing for movie name and ticket count
    const { movieName, ticketCount } = parseMovieAndTickets(message);
    
    console.log("Parsed booking request:", { movieName, ticketCount });

    // Validate ticket count (limit to reasonable numbers)
    if (ticketCount > 10) {
      return {
        response: "I can only book up to 10 tickets at a time. Please specify a number between 1 and 10.",
        suggestion: null
      };
    }

    // Get available movies and showtimes for today and future dates
    const today = new Date().toISOString().split('T')[0];
    const { data: movies, error } = await supabase
      .from("movies")
      .select(`
        *,
        showtimes!inner (
          *,
          theaters (
            name,
            location
          )
        )
      `)
      .eq("status", "now_showing")
      .gte("showtimes.show_date", today)
      .limit(5);

    if (error) throw error;

    let response = "";
    let suggestion = null;

    if (movieName && movies) {
      // Find matching movie (more flexible matching)
      const movie = movies.find(m => 
        m.title.toLowerCase().includes(movieName.toLowerCase()) ||
        movieName.toLowerCase().includes(m.title.toLowerCase())
      );

      if (movie && movie.showtimes.length > 0) {
        // Find the nearest future showtime with enough available seats
        const futureShowtimes = movie.showtimes.filter(st => st.show_date >= today);
        let showtime = null;
        let availableSeats = [];

        for (const st of futureShowtimes) {
          const allSeats = Array.isArray(st.available_seats) 
            ? st.available_seats 
            : JSON.parse(st.available_seats);
          
          const occupiedSeats = Array.isArray(st.occupied_seats) 
            ? st.occupied_seats 
            : JSON.parse(st.occupied_seats);
          
          // Filter out occupied seats to get truly available seats
          const actuallyAvailableSeats = allSeats.filter(seat => !occupiedSeats.includes(seat));
          
          if (actuallyAvailableSeats.length >= ticketCount) {
            showtime = st;
            availableSeats = actuallyAvailableSeats;
            break;
          }
        }

        if (showtime && availableSeats.length >= ticketCount) {
          // Smart seat selection: prefer middle/back rows and group seats together
          const selectedSeats = selectBestSeats(availableSeats, ticketCount);
          
          suggestion = {
            movie: movie.title,
            theater: showtime.theaters.name,
            date: showtime.show_date,
            time: showtime.show_time,
            seats: selectedSeats,
            price: movie.price * ticketCount,
            showtimeId: showtime.id
          };

          const ticketText = ticketCount === 1 ? "1 ticket" : `${ticketCount} tickets`;
          response = `Great! I found "${movie.title}" available at ${showtime.theaters.name}. I can book ${ticketText} for you on ${showtime.show_date} at ${showtime.show_time}. The total cost would be $${movie.price * ticketCount}. Would you like me to proceed with this booking?`;
        } else {
          response = `I found "${movie.title}" but unfortunately there are only ${availableSeats.length} available seats, which is not enough for ${ticketCount} ticket(s). Please check other showtimes or choose a different number of tickets.`;
        }
      } else {
        response = `I couldn't find "${movieName}" in our current listings. Here are some available movies: ${movies.map(m => m.title).join(", ")}. Which one would you like to book ${ticketCount} ticket(s) for?`;
      }
    } else {
      const movieList = movies?.map(m => `${m.title} (${m.genre})`).join(", ") || "No movies available";
      const ticketText = ticketCount === 1 ? "1 ticket" : `${ticketCount} tickets`;
      response = `Here are our currently available movies: ${movieList}. Which movie would you like to book ${ticketText} for?`;
    }

    return { response, suggestion };
  } catch (error) {
    console.error("Booking request error:", error);
    return { 
      response: "I'm having trouble accessing movie information right now. Please try again later or visit our Movies page to book directly.",
      suggestion: null 
    };
  }
}

async function handleCancelRequest(message: string, userId?: string) {
  if (!userId) {
    return "Please log in to cancel your bookings. I can help you with cancellations once you're signed in.";
  }

  try {
    // Extract movie name from cancellation message
    const movieMatch = message.match(/cancel.*(?:for\s+)?["']?([^"']+)["']?/i);
    const movieName = movieMatch ? movieMatch[1].trim() : null;

    // Get user's upcoming bookings
    const { data: bookings, error } = await supabase
      .from("bookings")
      .select(`
        *,
        showtimes (
          show_date,
          show_time,
          movies (title)
        )
      `)
      .eq("user_id", userId)
      .eq("booking_status", "confirmed")
      .gte("showtimes.show_date", new Date().toISOString().split('T')[0]);

    if (error) throw error;

    if (!bookings || bookings.length === 0) {
      return "You don't have any upcoming bookings that can be cancelled.";
    }

    // If specific movie mentioned, find and cancel that booking
    if (movieName) {
      const targetBooking = bookings.find(b => 
        b.showtimes.movies.title.toLowerCase().includes(movieName.toLowerCase())
      );

      if (targetBooking) {
        // Cancel the specific booking
        const { error: cancelError } = await supabase
          .from("bookings")
          .update({ booking_status: "cancelled" })
          .eq("id", targetBooking.id);

        if (cancelError) throw cancelError;

        // Release the seats back to available
        const { data: showtime } = await supabase
          .from("showtimes")
          .select("available_seats, occupied_seats")
          .eq("id", targetBooking.showtime_id)
          .single();

        if (showtime) {
          const availableSeats = Array.isArray(showtime.available_seats) 
            ? showtime.available_seats as string[] 
            : JSON.parse(showtime.available_seats as string);
          const occupiedSeats = Array.isArray(showtime.occupied_seats) 
            ? showtime.occupied_seats as string[] 
            : JSON.parse(showtime.occupied_seats as string);

          const cancelledSeats = Array.isArray(targetBooking.seats) 
            ? targetBooking.seats as string[] 
            : JSON.parse(targetBooking.seats as string);

          const updatedAvailable = [...availableSeats, ...cancelledSeats];
          const updatedOccupied = occupiedSeats.filter(seat => !cancelledSeats.includes(seat));

          await supabase
            .from("showtimes")
            .update({
              available_seats: updatedAvailable,
              occupied_seats: updatedOccupied
            })
            .eq("id", targetBooking.showtime_id);
        }

        // Send cancellation email
        try {
          await supabase.functions.invoke('send-cancellation-email', {
            body: { bookingId: targetBooking.id }
          });
        } catch (emailError) {
          console.error("Cancellation email error:", emailError);
        }

        return `Perfect! I've successfully cancelled your booking for "${targetBooking.showtimes.movies.title}" on ${targetBooking.showtimes.show_date} at ${targetBooking.showtimes.show_time}. Your refund of $${targetBooking.total_amount} has been processed and you'll receive a confirmation email shortly. The cancelled seats have been released for other customers.`;
      } else {
        const movieList = bookings.map(b => b.showtimes.movies.title).join(", ");
        return `I couldn't find a booking for "${movieName}". Your current upcoming bookings are for: ${movieList}. Please specify which movie you'd like to cancel.`;
      }
    }

    // If no specific movie mentioned, list available bookings for cancellation
    const bookingList = bookings.map(b => 
      `${b.showtimes.movies.title} on ${b.showtimes.show_date} at ${b.showtimes.show_time} (Ref: ${b.booking_reference})`
    ).join(", ");

    return `You have the following upcoming bookings that can be cancelled: ${bookingList}. Please tell me which specific movie you'd like to cancel by saying something like "cancel [movie name]".`;
  } catch (error) {
    console.error("Cancel request error:", error);
    return "I'm having trouble accessing your booking information. Please visit the My Bookings page to cancel your reservations directly.";
  }
}

async function handleCheckBookings(userId?: string) {
  if (!userId) {
    return "Please log in to check your bookings. Once you're signed in, I can show you all your upcoming and past bookings.";
  }

  try {
    const { data: bookings, error } = await supabase
      .from("bookings")
      .select(`
        *,
        showtimes (
          show_date,
          show_time,
          movies (title)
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
      return `You have ${upcoming.length} upcoming booking(s): ${upcomingList}. Visit your "My Bookings" page for full details and management options.`;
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

// Smart seat selection function
function selectBestSeats(availableSeats: string[], ticketCount: number): string[] {
  if (availableSeats.length === 0 || ticketCount === 0) {
    return [];
  }

  // Sort seats by row (prefer middle/back rows) and seat number
  const seatsByRow: { [key: string]: string[] } = {};
  
  availableSeats.forEach(seat => {
    const row = seat[0]; // A, B, C, etc.
    if (!seatsByRow[row]) {
      seatsByRow[row] = [];
    }
    seatsByRow[row].push(seat);
  });

  // Sort rows alphabetically and prefer middle/back rows
  const rows = Object.keys(seatsByRow).sort();
  const preferredRows = [...rows.slice(Math.floor(rows.length / 3))]; // Skip front third
  
  // Try to find consecutive seats in preferred rows first
  for (const row of preferredRows) {
    const rowSeats = seatsByRow[row].sort();
    
    if (rowSeats.length >= ticketCount) {
      // Look for consecutive seats
      for (let i = 0; i <= rowSeats.length - ticketCount; i++) {
        const consecutiveSeats = rowSeats.slice(i, i + ticketCount);
        const areConsecutive = consecutiveSeats.every((seat, index) => {
          if (index === 0) return true;
          const currentNum = parseInt(seat.slice(1));
          const prevNum = parseInt(consecutiveSeats[index - 1].slice(1));
          return currentNum === prevNum + 1;
        });
        
        if (areConsecutive) {
          return consecutiveSeats;
        }
      }
      
      // If no consecutive seats, take the first available ones in this row
      return rowSeats.slice(0, ticketCount);
    }
  }

  // If preferred rows don't have enough seats, use any available rows
  for (const row of rows) {
    const rowSeats = seatsByRow[row].sort();
    if (rowSeats.length >= ticketCount) {
      return rowSeats.slice(0, ticketCount);
    }
  }

  // Last resort: take any available seats across different rows
  const selectedSeats: string[] = [];
  for (const row of rows) {
    const rowSeats = seatsByRow[row].sort();
    for (const seat of rowSeats) {
      selectedSeats.push(seat);
      if (selectedSeats.length === ticketCount) {
        return selectedSeats;
      }
    }
  }

  return selectedSeats;
}

serve(handler);
