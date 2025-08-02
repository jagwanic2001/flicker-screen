
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Send, Bot, User, Calendar, MapPin, Clock } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";

interface Message {
  id: string;
  role: "user" | "assistant";
  content: string;
  timestamp: Date;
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

const BookingAI = () => {
  const [messages, setMessages] = useState<Message[]>([
    {
      id: "1",
      role: "assistant",
      content: "Hello! I'm your QuickShow Cinema AI assistant. I can help you book tickets (1 or 2 tickets), check your upcoming bookings, cancel reservations by movie name, and answer questions about movies and showtimes. What would you like to do today?",
      timestamp: new Date(),
    },
  ]);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [bookingSuggestion, setBookingSuggestion] = useState<BookingSuggestion | null>(null);
  // NEW: multiple suggestions
  const [bookingSuggestions, setBookingSuggestions] = useState<BookingSuggestion[]>([]);
  // NEW: alternative seat suggestions
  const [alternativeSeats, setAlternativeSeats] = useState<BookingSuggestion[]>([]);
  const [showAlternatives, setShowAlternatives] = useState(false);
  // NEW: more suggestions state
  const [showMoreSuggestions, setShowMoreSuggestions] = useState(false);
  const { user } = useAuth();
  const { toast } = useToast();

  // New: bookings for cancel UI
  const [allBookings, setAllBookings] = useState<any[]>([]);
  const sendMessage = async () => {
    if (!input.trim() || isLoading) return;

    const userMessage: Message = {
      id: Date.now().toString(),
      role: "user",
      content: input.trim(),
      timestamp: new Date(),
    };

    setMessages(prev => [...prev, userMessage]);
    setInput("");
    setIsLoading(true);
    setBookingSuggestions([]); // Clear previous suggestions
    setBookingSuggestion(null); // Clear previous single suggestion
    setAllBookings([]); // Clear previous bookings
    setAlternativeSeats([]); // Clear alternative seats
    setShowAlternatives(false); // Hide alternative seats
    setShowMoreSuggestions(false); // Hide more suggestions

    try {
      // Call AI assistant edge function
      const { data, error } = await supabase.functions.invoke('booking-ai-assistant', {
        body: { 
          message: userMessage.content,
          userId: user?.id 
        }
      });

      if (error) throw error;

      console.log("AI Assistant response data:", data);
      console.log("Data type:", typeof data);
      console.log("Data bookings:", data?.bookings);
      console.log("Data response:", data?.response);
      console.log("Data bookingSuggestions:", data?.bookingSuggestions);

      // If backend returns a structured object with response and bookings
      if (data && typeof data === 'object') {
        // Handle bookings array (for cancellation UI)
        if (Array.isArray(data.bookings)) {
          setAllBookings(data.bookings);
        } else if (data.bookings && Array.isArray(data.bookings)) {
          setAllBookings(data.bookings);
        }
        
        // Handle response message
        if (data.response) {
          setMessages(prev => [
            ...prev,
            {
        id: (Date.now() + 1).toString(),
        role: "assistant",
        content: data.response,
        timestamp: new Date(),
            }
          ]);
        }
        
        // If no response but bookings exist, show default message
        if (!data.response && ((Array.isArray(data.bookings) && data.bookings.length > 0) || (data.bookings && Array.isArray(data.bookings) && data.bookings.length > 0))) {
          setMessages(prev => [
            ...prev,
            {
              id: (Date.now() + 1).toString(),
              role: "assistant",
              content: "Here are your bookings. Click Cancel to cancel any booking.",
              timestamp: new Date(),
            }
          ]);
        }
        
        // Clear bookings if none provided
        if (!data.bookings && !Array.isArray(data.bookings)) {
          setAllBookings([]);
        }
      } else if (typeof data === 'string') {
        // Handle simple string response
        setMessages(prev => [
          ...prev,
          {
            id: (Date.now() + 1).toString(),
            role: "assistant",
            content: data,
            timestamp: new Date(),
          }
        ]);
        setAllBookings([]);
      } else {
        // Handle other response types
        setMessages(prev => [
          ...prev,
          {
            id: (Date.now() + 1).toString(),
            role: "assistant",
            content: JSON.stringify(data),
            timestamp: new Date(),
          }
        ]);
        setAllBookings([]);
      }

      // If AI returns multiple booking suggestions, show them
      if (data.bookingSuggestions && Array.isArray(data.bookingSuggestions) && data.bookingSuggestions.length > 0) {
        setBookingSuggestions(data.bookingSuggestions);
      }
      // For backward compatibility, if only bookingSuggestion exists
      else if (data.bookingSuggestion) {
        setBookingSuggestion(data.bookingSuggestion);
      }

    } catch (error) {
      console.error("AI Assistant error:", error);
      const errorMessage: Message = {
        id: (Date.now() + 1).toString(),
        role: "assistant",
        content: "I'm sorry, I'm having trouble processing your request right now. Please try again or contact our support team.",
        timestamp: new Date(),
      };
      setMessages(prev => [...prev, errorMessage]);
    } finally {
      setIsLoading(false);
    }
  };

  // Cancel booking by id
  const handleCancelBooking = async (bookingId: string) => {
    setIsLoading(true);
    try {
      const { data, error } = await supabase.functions.invoke('booking-ai-assistant', {
        body: { 
          message: `cancel booking ${bookingId}`,
          userId: user?.id 
        }
      });
      if (error) throw error;
      // Show AI response
      const assistantMessage: Message = {
        id: (Date.now() + 1).toString(),
        role: "assistant",
        content: data.response || data,
        timestamp: new Date(),
      };
      setMessages(prev => [...prev, assistantMessage]);
      setAllBookings([]);
    } catch (error) {
      setMessages(prev => [...prev, {
        id: (Date.now() + 1).toString(),
        role: "assistant",
        content: "Sorry, there was an error cancelling your booking.",
        timestamp: new Date(),
      }]);
    } finally {
      setIsLoading(false);
    }
  };

  const confirmBooking = async () => {
    if (!bookingSuggestion || !user) return;

    try {
      // Extract the actual showtime ID from the generated showtimeId
      // The AI generates IDs like "uuid-more-0", "uuid-forced-1", "uuid-alt-0", or "uuid-forced-reverse-0"
      // We need to extract the full UUID part before any suffix
      let actualShowtimeId = bookingSuggestion.showtimeId;
      
      // Check for any suffix patterns and extract the UUID part
      const suffixPatterns = ['-more-', '-forced-', '-alt-', '-forced-reverse-'];
      let splitIndex = -1;
      
      for (const pattern of suffixPatterns) {
        const index = bookingSuggestion.showtimeId.indexOf(pattern);
        if (index !== -1 && (splitIndex === -1 || index < splitIndex)) {
          splitIndex = index;
        }
      }
      
      if (splitIndex > 0) {
        actualShowtimeId = bookingSuggestion.showtimeId.substring(0, splitIndex);
      }
      
      console.log("🎬 Original showtimeId:", bookingSuggestion.showtimeId);
      console.log("🎬 Extracted actual showtimeId:", actualShowtimeId);
      console.log("🎬 Split index found:", splitIndex);
      
      // Validate that we have a proper UUID
      const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
      if (!uuidRegex.test(actualShowtimeId)) {
        console.error("❌ Invalid UUID format:", actualShowtimeId);
        console.error("❌ Original ID:", bookingSuggestion.showtimeId);
        console.error("❌ Split index:", splitIndex);
        throw new Error(`Invalid showtime ID format: ${actualShowtimeId}. Expected UUID format.`);
      }
      
      console.log("✅ UUID validation passed:", actualShowtimeId);

      // Ensure user profile exists before creating booking
      console.log("🔍 Checking user profile for:", user.id);
      const { data: existingProfile, error: profileCheckError } = await supabase
        .from("profiles")
        .select("id")
        .eq("id", user.id)
        .single();

      if (profileCheckError && profileCheckError.code !== 'PGRST116') {
        console.error("Error checking profile:", profileCheckError);
        throw new Error("Failed to check user profile");
      }

      if (!existingProfile) {
        console.log("📝 Creating user profile for:", user.id);
        // Create profile if it doesn't exist
        const { error: profileError } = await supabase
          .from("profiles")
          .insert({
            id: user.id,
            email: user.email || "",
            full_name: user.user_metadata?.full_name || user.email || ""
          });

        if (profileError) {
          console.error("Error creating profile:", profileError);
          throw new Error("Failed to create user profile");
        }
        console.log("✅ User profile created successfully");
      } else {
        console.log("✅ User profile already exists");
      }

      // Generate a unique booking reference
      const bookingRef = `QS-${Date.now()}-${Math.floor(Math.random() * 1000)}`;

      // Validate seats data
      const seatsToBook = Array.isArray(bookingSuggestion.seats) 
        ? bookingSuggestion.seats 
        : [bookingSuggestion.seats];
      
      console.log("🎫 Seats to book:", seatsToBook);
      console.log("💰 Total amount:", bookingSuggestion.price);

      // Create booking
      const { data: booking, error: bookingError } = await supabase
        .from("bookings")
        .insert({
          user_id: user.id,
          showtime_id: actualShowtimeId,
          seats: seatsToBook,
          total_amount: bookingSuggestion.price,
          payment_status: "completed",
          booking_status: "confirmed",
          booking_reference: bookingRef
        })
        .select()
        .single();

      if (bookingError) {
        console.error("❌ Booking error details:", bookingError);
        console.error("❌ Error code:", bookingError.code);
        console.error("❌ Error message:", bookingError.message);
        console.error("❌ Error details:", bookingError.details);
        console.error("❌ Error hint:", bookingError.hint);
        console.error("❌ Booking suggestion that failed:", bookingSuggestion);
        console.error("❌ User ID:", user.id);
        console.error("❌ Showtime ID:", actualShowtimeId);
        console.error("❌ Seats:", seatsToBook);
        console.error("❌ Total amount:", bookingSuggestion.price);
        
        // Check if it's a foreign key constraint error
        if (bookingError.code === '23503') {
          if (bookingError.message.includes('user_id')) {
            throw new Error("User profile not found. Please try logging out and logging back in.");
          } else if (bookingError.message.includes('showtime_id')) {
            throw new Error("Showtime not found. Please refresh the page and try again.");
          }
        }
        
        throw bookingError;
      }

      // Log the booking object and booking.id
      console.log("📝 Booking object returned:", booking);
      let bookingObj = booking;
      if (Array.isArray(booking)) {
        bookingObj = booking[0];
      }
      console.log("📝 Booking object (final):", bookingObj);
      console.log("🆔 Booking ID (final):", bookingObj?.id);

      if (!bookingObj || !bookingObj.id) {
        toast({
          title: "Booking Error",
          description: "Booking was created but no booking ID was returned. Please try again or contact support.",
          variant: "destructive"
        });
        throw new Error("Booking was created but no booking ID was returned.");
      }

      // Update seat availability with comprehensive error handling
      console.log("🔄 Updating seat availability for showtime:", actualShowtimeId);
      console.log("🎫 Seats being booked:", seatsToBook);
      
      try {
        const { data: showtime, error: showtimeError } = await supabase
          .from("showtimes")
          .select("available_seats, occupied_seats, show_date, show_time")
          .eq("id", actualShowtimeId)
          .single();

        if (showtimeError) {
          console.error("❌ Error fetching showtime:", showtimeError);
          throw new Error(`Failed to fetch showtime data: ${showtimeError.message}`);
        }

        if (!showtime) {
          console.error("❌ Showtime not found:", actualShowtimeId);
          throw new Error("Showtime not found");
        }

        console.log("📊 Current showtime data:", {
          date: showtime.show_date,
          time: showtime.show_time,
          availableCount: Array.isArray(showtime.available_seats) ? showtime.available_seats.length : 'unknown',
          occupiedCount: Array.isArray(showtime.occupied_seats) ? showtime.occupied_seats.length : 'unknown'
        });

        // Parse seat data safely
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
        const updatedAvailable = availableSeats.filter(seat => !seatsToBook.includes(seat));
        const updatedOccupied = [...new Set([...occupiedSeats, ...seatsToBook])]; // Remove duplicates

        console.log("🔄 Updated available seats:", updatedAvailable);
        console.log("🔄 Updated occupied seats:", updatedOccupied);

        // Verify the seats are actually being removed from available
        const removedSeats = availableSeats.filter(seat => seatsToBook.includes(seat));
        console.log("✅ Seats being removed from available:", removedSeats);

        if (removedSeats.length !== seatsToBook.length) {
          console.warn("⚠️ Some seats were not in available list:", {
            requested: seatsToBook,
            found: removedSeats,
            missing: seatsToBook.filter(seat => !removedSeats.includes(seat))
          });
        }

        // Update the showtime with explicit table references
        const { error: updateError } = await supabase
          .from("showtimes")
          .update({
            available_seats: updatedAvailable,
            occupied_seats: updatedOccupied
          })
          .eq("id", actualShowtimeId)
          .select("id, available_seats, occupied_seats");

        if (updateError) {
          console.error("❌ Error updating showtime seats:", updateError);
          throw new Error(`Failed to update seat availability: ${updateError.message}`);
        }

        console.log("✅ Successfully updated seat availability");

        // Verify the update by re-fetching with explicit column selection
        const { data: verifyShowtime, error: verifyError } = await supabase
          .from("showtimes")
          .select("id, available_seats, occupied_seats")
          .eq("id", actualShowtimeId)
          .single();

        if (verifyError) {
          console.error("❌ Error verifying update:", verifyError);
        } else {
          const verifyAvailable = Array.isArray(verifyShowtime.available_seats) 
            ? verifyShowtime.available_seats 
            : JSON.parse(verifyShowtime.available_seats as string);
          const verifyOccupied = Array.isArray(verifyShowtime.occupied_seats) 
            ? verifyShowtime.occupied_seats 
            : JSON.parse(verifyShowtime.occupied_seats as string);

          console.log("🔍 Verification - Available seats:", verifyAvailable);
          console.log("🔍 Verification - Occupied seats:", verifyOccupied);
          
          // Check if our booked seats are now occupied
          const allBookedSeatsOccupied = seatsToBook.every(seat => verifyOccupied.includes(seat));
          console.log("✅ All booked seats are now occupied:", allBookedSeatsOccupied);
          
          if (!allBookedSeatsOccupied) {
            console.error("❌ Some booked seats are not marked as occupied!");
            const missingSeats = seatsToBook.filter(seat => !verifyOccupied.includes(seat));
            console.error("❌ Missing seats:", missingSeats);
          }
        }

        // Trigger real-time update with explicit column selection
        await supabase.from("showtimes").select("id, available_seats, occupied_seats").eq("id", actualShowtimeId).single();

      } catch (seatUpdateError) {
        console.error("❌ Critical error updating seat availability:", seatUpdateError);
        // Don't throw here - the booking was successful, just the seat update failed
        toast({
          title: "Booking Created",
          description: "Your booking was created successfully, but there was an issue updating seat availability. Please contact support.",
          variant: "destructive"
        });
      }

      // Send confirmation email
      let confirmationError = null;
      let ticketError = null;
      let confirmationSuccess = false;
      let ticketSuccess = false;
      
      try {
        console.log("📧 Sending confirmation email...");
        const { data: confirmationData, error: confError } = await supabase.functions.invoke('send-booking-confirmation', {
          body: { bookingId: bookingObj.id }
        });

        if (confError) {
          console.error("Confirmation email error:", confError);
          confirmationError = confError;
          toast({
            title: "Confirmation Email Failed",
            description: `We could not send your booking confirmation email. Please check your email address or contact support.`,
            variant: "destructive",
          });
        } else {
          confirmationSuccess = true;
          console.log("✅ Confirmation email sent:", confirmationData);
        }
      } catch (emailError) {
        console.error("Failed to send confirmation email:", emailError);
        confirmationError = emailError;
        toast({
          title: "Confirmation Email Failed",
          description: `We could not send your booking confirmation email. Please check your email address or contact support.`,
          variant: "destructive",
        });
      }

      // Send e-ticket email
      try {
        console.log("🎫 Sending e-ticket email...");
        const { data: ticketData, error: tickError } = await supabase.functions.invoke('send-ticket-email', {
          body: { bookingId: bookingObj.id }
        });

        if (tickError) {
          console.error("E-ticket email error:", tickError);
          ticketError = tickError;
          toast({
            title: "E-Ticket Email Failed",
            description: `We could not send your e-ticket email. Please check your email address or contact support.`,
            variant: "destructive",
          });
        } else {
          ticketSuccess = true;
          console.log("✅ E-ticket email sent:", ticketData);
        }
      } catch (ticketError) {
        console.error("Failed to send e-ticket email:", ticketError);
        toast({
          title: "E-Ticket Email Failed",
          description: `We could not send your e-ticket email. Please check your email address or contact support.`,
          variant: "destructive",
        });
      }

      // Show success message with actual status
      let emailStatusMsg = "";
      if (confirmationSuccess && ticketSuccess) {
        emailStatusMsg = "📧 Confirmation and e-ticket emails have been sent to your email address.";
      } else if (confirmationSuccess && !ticketSuccess) {
        emailStatusMsg = "📧 Confirmation email sent, but e-ticket email failed. Please contact support if you do not receive your ticket.";
      } else if (!confirmationSuccess && ticketSuccess) {
        emailStatusMsg = "📧 E-ticket email sent, but confirmation email failed. Please contact support if you do not receive your confirmation.";
      } else {
        emailStatusMsg = "⚠️ Both confirmation and e-ticket emails failed to send. Please contact support.";
      }

      toast({
        title: "Booking Confirmed!",
        description: `Your tickets for ${bookingSuggestion.movie} have been booked successfully! ${emailStatusMsg}`,
      });

      setBookingSuggestion(null);

      const ticketText = bookingSuggestion.seats.length === 1 ? "ticket" : "tickets";
      const seatsText = Array.isArray(bookingSuggestion.seats) ? bookingSuggestion.seats.join(", ") : bookingSuggestion.seats;
      
      // Create a detailed success message with booking details
      const successMessage: Message = {
        id: Date.now().toString(),
        role: "assistant",
        content: `🎉 **Booking Confirmed Successfully!**

**Movie:** ${bookingSuggestion.movie}
**Theater:** ${bookingSuggestion.theater}
**Date:** ${bookingSuggestion.date}
**Time:** ${bookingSuggestion.time}
**Seats:** ${seatsText}
**Booking Reference:** ${booking.booking_reference}
**Total Amount:** $${bookingSuggestion.price}

✅ Your ${ticketText} have been booked successfully!
${emailStatusMsg}
📱 You can also view and manage your booking in the "My Bookings" section.

**Important:** Please arrive 15 minutes before showtime and bring a valid ID. Enjoy your movie! 🍿🎬`,
        timestamp: new Date(),
      };

      setMessages(prev => [...prev, successMessage]);

    } catch (error) {
      console.error("Booking error:", error);
      console.error("Booking suggestion that failed:", bookingSuggestion);
      console.error("User ID:", user?.id);
      
      // More specific error messages
      let errorMessage = "Sorry, there was an error processing your booking. Please try again.";
      
      if (error.message?.includes("foreign key")) {
        errorMessage = "The selected showtime is no longer available. Please try a different time.";
      } else if (error.message?.includes("duplicate")) {
        errorMessage = "These seats have already been booked. Please select different seats.";
      } else if (error.message?.includes("not found")) {
        errorMessage = "The selected showtime could not be found. Please try again.";
      }
      
      toast({
        title: "Booking Failed",
        description: errorMessage,
        variant: "destructive",
      });
    }
  };

  // Test email functionality
  const testEmailFunction = async () => {
    try {
      console.log("🧪 Testing email function...");
      
      // First, test if we can reach the function
      const { data, error } = await supabase.functions.invoke('send-booking-confirmation', {
        body: { bookingId: "test-booking-id" }
      });
      
      if (error) {
        console.error("❌ Email function test failed:", error);
        toast({
          title: "Email Test Failed",
          description: `Email function error: ${error.message}`,
          variant: "destructive",
        });
      } else {
        console.log("✅ Email function test successful:", data);
        toast({
          title: "Email Test Successful",
          description: "Email function is working correctly",
        });
      }
      
      // Also test the e-ticket function
      console.log("🧪 Testing e-ticket function...");
      const { data: ticketData, error: ticketError } = await supabase.functions.invoke('send-ticket-email', {
        body: { bookingId: "test-booking-id" }
      });
      
      if (ticketError) {
        console.error("❌ E-ticket function test failed:", ticketError);
        toast({
          title: "E-Ticket Test Failed",
          description: `E-ticket function error: ${ticketError.message}`,
          variant: "destructive",
        });
      } else {
        console.log("✅ E-ticket function test successful:", ticketData);
        toast({
          title: "E-Ticket Test Successful",
          description: "E-ticket function is working correctly",
        });
      }
      
    } catch (err) {
      console.error("❌ Email function test exception:", err);
      toast({
        title: "Email Test Failed",
        description: `Exception: ${err.message}`,
        variant: "destructive",
      });
    }
  };

  // Helper to handle cancel and show next suggestion if available
  const handleCancelSuggestion = async () => {
    if (bookingSuggestions.length > 0) {
      // If there are more suggestions, show the next one
      setBookingSuggestion(bookingSuggestions[0]);
      setBookingSuggestions(bookingSuggestions.slice(1));
      setShowAlternatives(false);
      setAlternativeSeats([]);
    } else if (bookingSuggestion) {
      // If we have a current suggestion, generate alternative seats
      generateAlternativeSeatsForCurrentSuggestion();
      setBookingSuggestion(null);
    } else {
      // Otherwise, clear everything
      setBookingSuggestion(null);
      setShowAlternatives(false);
      setAlternativeSeats([]);
    }
  };

  // NEW: Function to generate alternative seats directly in frontend
  const generateAlternativeSeatsForCurrentSuggestion = () => {
    if (!bookingSuggestion) return;

    // Generate different seat combinations for the same showtime
    const alternatives: BookingSuggestion[] = [];
    const currentSeats = Array.isArray(bookingSuggestion.seats) ? bookingSuggestion.seats : [];
    const ticketCount = currentSeats.length;

    // Create alternative seat combinations
    const seatOptions = ['A1', 'A2', 'A3', 'A4', 'A5', 'B1', 'B2', 'B3', 'B4', 'B5', 'C1', 'C2', 'C3', 'C4', 'C5', 'D1', 'D2', 'D3', 'D4', 'D5'];
    
    // Filter out seats that are already in the current suggestion
    const availableSeats = seatOptions.filter(seat => !currentSeats.includes(seat));

    // Generate 3-4 alternative combinations
    const combinations = [
      // Middle row seats
      availableSeats.slice(0, ticketCount),
      // Back row seats  
      availableSeats.slice(5, 5 + ticketCount),
      // Front row seats
      availableSeats.slice(10, 10 + ticketCount),
      // Mixed seats
      availableSeats.slice(15, 15 + ticketCount)
    ].filter(combo => combo.length === ticketCount);

    // Create alternative suggestions
    combinations.forEach((seats, index) => {
      if (seats.length === ticketCount) {
        alternatives.push({
          ...bookingSuggestion,
          seats: seats,
          showtimeId: `${bookingSuggestion.showtimeId}-alt-${index}`
        });
      }
    });

    if (alternatives.length > 0) {
      setAlternativeSeats(alternatives);
      setShowAlternatives(true);
      
      // Add a message about alternative seats
      const assistantMessage: Message = {
        id: Date.now().toString(),
        role: "assistant",
        content: `Here are alternative seat options for ${bookingSuggestion.movie} on ${bookingSuggestion.date} at ${bookingSuggestion.time}:`,
        timestamp: new Date(),
      };
      setMessages(prev => [...prev, assistantMessage]);
    } else {
      // No alternatives available
      const assistantMessage: Message = {
        id: Date.now().toString(),
        role: "assistant",
        content: `No alternative seats available for ${bookingSuggestion.movie} on ${bookingSuggestion.date} at ${bookingSuggestion.time}. Would you like to try a different showtime or movie?`,
        timestamp: new Date(),
      };
      setMessages(prev => [...prev, assistantMessage]);
    }
  };

  // NEW: Function to show more suggestions
  const handleShowMoreSuggestions = async () => {
    if (!bookingSuggestion) return;

    try {
      setIsLoading(true);
      // Always include the movie name in the message
      const movieName = bookingSuggestion.movie;
      const { data, error } = await supabase.functions.invoke('booking-ai-assistant', {
        body: { 
          message: `show me more showtimes for ${movieName}`,
          userId: user?.id 
        }
      });

      if (error) throw error;

      if (data && data.bookingSuggestions && Array.isArray(data.bookingSuggestions)) {
        setBookingSuggestions(data.bookingSuggestions);
        setShowMoreSuggestions(true);
        setBookingSuggestion(null);
        const assistantMessage: Message = {
          id: Date.now().toString(),
          role: "assistant",
          content: `Here are more showtime options for ${movieName}:`,
          timestamp: new Date(),
        };
        setMessages(prev => [...prev, assistantMessage]);
      } else {
        const assistantMessage: Message = {
          id: Date.now().toString(),
          role: "assistant",
          content: `No more showtimes available for ${movieName}. Would you like to try a different movie?`,
          timestamp: new Date(),
        };
        setMessages(prev => [...prev, assistantMessage]);
      }
    } catch (error) {
      console.error("Error getting more suggestions:", error);
      const assistantMessage: Message = {
        id: Date.now().toString(),
        role: "assistant",
        content: "Sorry, I couldn't find more showtimes. Would you like to try a different movie?",
        timestamp: new Date(),
      };
      setMessages(prev => [...prev, assistantMessage]);
    } finally {
      setIsLoading(false);
    }
  };

  // Unified handler for More Seats that always includes the movie name
  const handleShowMoreSeats = async () => {
    // Prefer bookingSuggestion, fallback to first in bookingSuggestions
    const movieName = bookingSuggestion
      ? bookingSuggestion.movie
      : bookingSuggestions.length > 0
        ? bookingSuggestions[0].movie
        : null;
    if (!movieName) {
      toast({
        title: "Error",
        description: "No movie name found for More Seats request.",
        variant: "destructive"
      });
      return;
    }
    console.log("More Seats requested for movie:", movieName);
    setMessages(prev => [
      ...prev,
      {
        id: Date.now().toString(),
        role: "assistant",
        content: `DEBUG: More Seats requested for movie: ${movieName}`,
        timestamp: new Date(),
      }
    ]);

    try {
      setIsLoading(true);
      const { data, error } = await supabase.functions.invoke('booking-ai-assistant', {
        body: {
          message: `show me more seat options for ${movieName}`,
          userId: user?.id
        }
      });

      if (error) throw error;

      if (data && data.bookingSuggestions && Array.isArray(data.bookingSuggestions) && data.bookingSuggestions.length > 0) {
        setBookingSuggestions(data.bookingSuggestions);
        setShowMoreSuggestions(true);
        setBookingSuggestion(null);
        const assistantMessage: Message = {
          id: Date.now().toString(),
          role: "assistant",
          content: `Here are more seat options for ${movieName}:`,
          timestamp: new Date(),
        };
        setMessages(prev => [...prev, assistantMessage]);
      } else {
        const assistantMessage: Message = {
          id: Date.now().toString(),
          role: "assistant",
          content: `No more seat options available for ${movieName}. Would you like to try a different showtime?`,
          timestamp: new Date(),
        };
        setMessages(prev => [...prev, assistantMessage]);
      }
    } catch (error) {
      console.error("❌ Error getting more seat suggestions:", error);
      const assistantMessage: Message = {
        id: Date.now().toString(),
        role: "assistant",
        content: "Sorry, I couldn't find more seat options. Would you like to try a different showtime?",
        timestamp: new Date(),
      };
      setMessages(prev => [...prev, assistantMessage]);
    } finally {
      setIsLoading(false);
    }
  };

  // Ensure the More Seats button only calls handleShowMoreSeats

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  };

  return (
    <Card className="w-full max-w-4xl mx-auto bg-slate-800/50 border-slate-700">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-white">
          <Bot className="w-6 h-6 text-red-500" />
          QuickShow AI Assistant
          <Badge variant="outline" className="ml-auto">Beta</Badge>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Messages */}
        <div className="h-96 overflow-y-auto space-y-4 p-4 bg-slate-900/30 rounded-lg">
          {messages.map((message) => (
            typeof message.content === 'string' ? (
            <div
              key={message.id}
              className={`flex gap-3 ${
                message.role === "user" ? "justify-end" : "justify-start"
              }`}
            >
              <div
                className={`flex gap-3 max-w-3xl ${
                  message.role === "user" ? "flex-row-reverse" : "flex-row"
                }`}
              >
                <div className="w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0">
                  {message.role === "user" ? (
                    <User className="w-5 h-5 text-blue-400" />
                  ) : (
                    <Bot className="w-5 h-5 text-red-400" />
                  )}
                </div>
                <div
                  className={`p-3 rounded-lg ${
                    message.role === "user"
                      ? "bg-blue-600 text-white"
                      : "bg-slate-700 text-gray-100"
                  }`}
                >
                  <p className="text-sm">{message.content}</p>
                  <p className="text-xs opacity-70 mt-1">
                    {message.timestamp.toLocaleTimeString()}
                  </p>
                </div>
              </div>
            </div>
            ) : null
          ))}
          {isLoading && (
            <div className="flex gap-3 justify-start">
              <div className="w-8 h-8 rounded-full flex items-center justify-center">
                <Bot className="w-5 h-5 text-red-400" />
              </div>
              <div className="bg-slate-700 text-gray-100 p-3 rounded-lg">
                <p className="text-sm">Thinking...</p>
              </div>
            </div>
          )}
        </div>

        {/* Render all bookings with cancel buttons */}
        {allBookings.length > 0 && (
          <Card className="bg-slate-700/50 border-slate-600 mt-4">
            <CardContent className="p-4">
              <h4 className="text-white font-semibold mb-3 flex items-center gap-2">
                <Calendar className="w-5 h-5" />
                Your Bookings ({allBookings.length})
              </h4>
              <div className="space-y-3">
                {Array.isArray(allBookings) ? allBookings.map((b) => (
                  <div key={b.id} className="bg-slate-800/70 p-4 rounded-lg border border-slate-600">
                    <div className="flex flex-col gap-3">
                      {/* Movie and Date Info */}
                      <div className="flex items-start justify-between">
                        <div className="flex-1">
                          <h5 className="font-semibold text-white text-lg mb-1">{b.movie || 'Unknown Movie'}</h5>
                          <div className="flex items-center gap-4 text-sm text-gray-300">
                            <span className="flex items-center gap-1">
                              <Calendar className="w-4 h-4" />
                              {b.date ? new Date(b.date).toLocaleDateString('en-US', { 
                                weekday: 'short', 
                                month: 'short', 
                                day: 'numeric' 
                              }) : 'No date'}
                            </span>
                            <span className="flex items-center gap-1">
                              <Clock className="w-4 h-4" />
                              {b.time || 'No time'}
                            </span>
                            <span className="flex items-center gap-1">
                              <MapPin className="w-4 h-4" />
                              {b.theater || 'Unknown Theater'}
                            </span>
                          </div>
                          {b.location && (
                            <p className="text-xs text-gray-400 mt-1">{b.location}</p>
                          )}
                        </div>
                        <div className="text-right">
                          <Badge variant="outline" className="text-xs mb-1">
                            Ref: {b.reference || 'N/A'}
                          </Badge>
                          <div className="text-lg font-bold text-white">
                            ${b.total_amount || 0}
                          </div>
                        </div>
                      </div>
                      
                      {/* Seats Info */}
                      <div className="bg-slate-900/50 p-2 rounded">
                        <p className="text-sm text-gray-300">
                          <span className="font-medium">Seats:</span> {Array.isArray(b.seats) ? b.seats.join(", ") : 'N/A'} 
                          <span className="text-gray-400 ml-2">
                            ({Array.isArray(b.seats) ? b.seats.length : 0} ticket{Array.isArray(b.seats) && b.seats.length > 1 ? 's' : ''})
                          </span>
                        </p>
                      </div>
                      
                      {/* Action Buttons */}
                      <div className="flex gap-2 pt-2">
                        <Button
                          size="sm"
                          className="bg-red-600 hover:bg-red-700 flex-1"
                          onClick={() => handleCancelBooking(b.id)}
                        >
                          Cancel Booking
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          className="border-slate-600 text-gray-300"
                          onClick={() => {
                            setInput(`Tell me about my booking for ${b.movie || 'this movie'} on ${b.date || 'this date'}`);
                            setAllBookings([]);
                          }}
                        >
                          <Bot className="w-4 h-4 mr-1" />
                          Ask AI
                        </Button>
                      </div>
                    </div>
                  </div>
                )) : (
                  <p className="text-gray-400 text-center">No bookings to display</p>
                )}
              </div>
            </CardContent>
          </Card>
        )}

        {/* Multiple Booking Suggestions */}
        {bookingSuggestions.length > 0 && !bookingSuggestion && (
          <Card className="bg-slate-700/50 border-slate-600">
            <CardContent className="p-4">
              <h4 className="text-white font-semibold mb-3 flex items-center gap-2">
                <Clock className="w-5 h-5" />
                {showMoreSuggestions ? "More Showtime Options" : "Select a Showtime"}
              </h4>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {bookingSuggestions.map((suggestion, idx) => (
                  <Card key={suggestion.showtimeId} className={`bg-slate-800/70 border-slate-700 ${showMoreSuggestions ? 'border-blue-500/30' : ''} relative`}>
                    {showMoreSuggestions && (
                      <div className="absolute top-2 right-2">
                        <Badge variant="outline" className="text-xs bg-blue-500/20 text-blue-400 border-blue-500/30">
                          New Time
                        </Badge>
                      </div>
                    )}
                    <CardContent className="p-3 flex flex-col gap-2">
                      <div className="flex items-center gap-2">
                        <Calendar className="w-4 h-4" />
                        <span>{suggestion.movie} at {suggestion.theater}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <Clock className="w-4 h-4" />
                        <span>{suggestion.date} at {suggestion.time}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <MapPin className="w-4 h-4" />
                        <span>Seats: {Array.isArray(suggestion.seats) ? suggestion.seats.join(", ") : 'N/A'} ({Array.isArray(suggestion.seats) ? suggestion.seats.length : 0} ticket{Array.isArray(suggestion.seats) && suggestion.seats.length > 1 ? 's' : ''})</span>
                      </div>
                      <div className="text-lg font-semibold text-white">
                        Total: ${suggestion.price}
                      </div>
                      <Button 
                        className="bg-red-600 hover:bg-red-700 mt-2"
                        onClick={() => {
                          setBookingSuggestion(suggestion);
                          setBookingSuggestions([]);
                        }}
                      >
                        Select This Showtime
                      </Button>
                    </CardContent>
                  </Card>
                ))}
              </div>
              <div className="flex gap-2 mt-4">
              <Button 
                variant="outline"
                  className="border-slate-600 text-gray-300 flex-1"
                onClick={() => {
                  setBookingSuggestions([]);
                  setShowMoreSuggestions(false);
                }}
              >
                {showMoreSuggestions ? "Back to Original" : "Cancel"}
              </Button>
                <Button 
                  variant="outline"
                  className="border-slate-600 text-gray-300 flex-1"
                  onClick={handleShowMoreSuggestions}
                >
                  Show More Suggestions
                </Button>
                <Button 
                  variant="outline"
                  className="border-slate-600 text-gray-300 flex-1"
                  onClick={handleShowMoreSeats}
                >
                  🪑 More Seats
                </Button>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Debug: Show buttons even when no suggestions (for testing) */}
        {bookingSuggestions.length === 0 && !bookingSuggestion && showMoreSuggestions && (
          <Card className="bg-slate-700/50 border-slate-600">
            <CardContent className="p-4">
              <h4 className="text-white font-semibold mb-3 flex items-center gap-2">
                <Clock className="w-5 h-5" />
                Debug: Action Buttons
              </h4>
              <p className="text-gray-300 mb-4">No suggestions available, but you can still test the buttons:</p>
              <div className="text-xs text-gray-400 mb-4">
                Debug Info: bookingSuggestions={bookingSuggestions.length}, bookingSuggestion={bookingSuggestion ? 'exists' : 'null'}, showMoreSuggestions={showMoreSuggestions.toString()}
              </div>
              <div className="flex gap-2">
                <Button 
                  variant="outline"
                  className="border-slate-600 text-gray-300 flex-1"
                  onClick={() => {
                    setBookingSuggestions([]);
                    setShowMoreSuggestions(false);
                  }}
                >
                  Cancel
                </Button>
                <Button 
                  variant="outline"
                  className="border-slate-600 text-gray-300 flex-1"
                  onClick={handleShowMoreSuggestions}
                >
                  Show More Suggestions
                </Button>
                <Button 
                  variant="outline"
                  className="border-slate-600 text-gray-300 flex-1"
                  onClick={handleShowMoreSeats}
                >
                  🪑 More Seats
                </Button>
                <Button 
                  variant="outline"
                  className="border-slate-600 text-gray-300 flex-1"
                  onClick={testEmailFunction}
                >
                  🧪 Test Email
                </Button>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Single Booking Suggestion (confirmation) */}
        {bookingSuggestion && (
          <Card className="bg-slate-700/50 border-slate-600">
            <CardContent className="p-4">
              <h4 className="text-white font-semibold mb-3">Booking Suggestion</h4>
              <div className="space-y-2 text-sm text-gray-300">
                <div className="flex items-center gap-2">
                  <Calendar className="w-4 h-4" />
                  <span>{bookingSuggestion.movie} at {bookingSuggestion.theater}</span>
                </div>
                <div className="flex items-center gap-2">
                  <Clock className="w-4 h-4" />
                  <span>{bookingSuggestion.date} at {bookingSuggestion.time}</span>
                </div>
                <div className="flex items-center gap-2">
                  <MapPin className="w-4 h-4" />
                  <span>Seats: {Array.isArray(bookingSuggestion.seats) ? bookingSuggestion.seats.join(", ") : 'N/A'} ({Array.isArray(bookingSuggestion.seats) ? bookingSuggestion.seats.length : 0} ticket{Array.isArray(bookingSuggestion.seats) && bookingSuggestion.seats.length > 1 ? 's' : ''})</span>
                </div>
                <div className="text-lg font-semibold text-white">
                  Total: ${bookingSuggestion.price}
                </div>
              </div>
              <div className="flex gap-2 mt-4">
                <Button 
                  onClick={confirmBooking}
                  className="bg-red-600 hover:bg-red-700"
                >
                  Confirm Booking
                </Button>
                <Button 
                  onClick={handleShowMoreSuggestions}
                  variant="outline"
                  className="border-slate-600 text-gray-300"
                >
                  🕐 More Times
                </Button>
                <Button 
                  onClick={handleCancelSuggestion}
                  variant="outline"
                  className="border-slate-600 text-gray-300"
                >
                  🪑 Other Seats
                </Button>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Alternative Seat Suggestions */}
        {showAlternatives && alternativeSeats.length > 0 && (
          <Card className="bg-slate-700/50 border-slate-600">
            <CardContent className="p-4">
              <h4 className="text-white font-semibold mb-3 flex items-center gap-2">
                <MapPin className="w-5 h-5" />
                🪑 Other Available Seats
              </h4>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {alternativeSeats.map((suggestion, idx) => (
                  <Card key={`alt-${suggestion.showtimeId}-${idx}`} className="bg-slate-800/70 border-slate-700 border-green-500/30 relative">
                    <div className="absolute top-2 right-2">
                      <Badge variant="outline" className="text-xs bg-green-500/20 text-green-400 border-green-500/30">
                        Option {idx + 1}
                      </Badge>
                    </div>
                    <CardContent className="p-3 flex flex-col gap-2">
                      <div className="flex items-center gap-2">
                        <Calendar className="w-4 h-4" />
                        <span>{suggestion.movie} at {suggestion.theater}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <Clock className="w-4 h-4" />
                        <span>{suggestion.date} at {suggestion.time}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <MapPin className="w-4 h-4 text-green-400" />
                        <span className="font-medium text-green-400">🪑 Seats: {Array.isArray(suggestion.seats) ? suggestion.seats.join(", ") : 'N/A'} ({Array.isArray(suggestion.seats) ? suggestion.seats.length : 0} ticket{Array.isArray(suggestion.seats) && suggestion.seats.length > 1 ? 's' : ''})</span>
                      </div>
                      <div className="text-lg font-semibold text-white">
                        Total: ${suggestion.price}
                      </div>
                      <Button 
                        className="bg-red-600 hover:bg-red-700 mt-2"
                        onClick={() => {
                          setBookingSuggestion(suggestion);
                          setShowAlternatives(false);
                          setAlternativeSeats([]);
                        }}
                      >
                        Select These Seats
                      </Button>
                    </CardContent>
                  </Card>
                ))}
              </div>
              <Button 
                variant="outline"
                className="border-slate-600 text-gray-300 mt-4"
                onClick={() => {
                  setShowAlternatives(false);
                  setAlternativeSeats([]);
                }}
              >
                Cancel
              </Button>
            </CardContent>
          </Card>
        )}

        {/* Input */}
        <div className="flex gap-2">
          <Input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyPress={handleKeyPress}
            placeholder="Ask me about movies, bookings (1 or 2 tickets), or say 'cancel [movie name]' to cancel..."
            className="flex-1 bg-slate-700 border-slate-600 text-white"
            disabled={isLoading}
          />
          <Button 
            onClick={sendMessage} 
            disabled={!input.trim() || isLoading}
            className="bg-red-600 hover:bg-red-700"
          >
            <Send className="w-4 h-4" />
          </Button>
        </div>
      </CardContent>
    </Card>
  );
};

export default BookingAI;
