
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
  const { user } = useAuth();
  const { toast } = useToast();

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

    try {
      // Call AI assistant edge function
      const { data, error } = await supabase.functions.invoke('booking-ai-assistant', {
        body: { 
          message: userMessage.content,
          userId: user?.id 
        }
      });

      if (error) throw error;

      const assistantMessage: Message = {
        id: (Date.now() + 1).toString(),
        role: "assistant",
        content: data.response,
        timestamp: new Date(),
      };

      setMessages(prev => [...prev, assistantMessage]);

      // If AI suggests a booking, show it
      if (data.bookingSuggestion) {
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

  const confirmBooking = async () => {
    if (!bookingSuggestion || !user) return;

    try {
      // Ensure user profile exists before creating booking
      const { data: existingProfile } = await supabase
        .from("profiles")
        .select("id")
        .eq("id", user.id)
        .single();

      if (!existingProfile) {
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
      }

      // Generate a unique booking reference
      const bookingRef = `QS-${Date.now()}-${Math.floor(Math.random() * 1000)}`;

      // Create booking
      const { data: booking, error: bookingError } = await supabase
        .from("bookings")
        .insert({
          user_id: user.id,
          showtime_id: bookingSuggestion.showtimeId,
          seats: bookingSuggestion.seats,
          total_amount: bookingSuggestion.price,
          payment_status: "pending",
          booking_status: "confirmed",
          booking_reference: bookingRef
        })
        .select()
        .single();

      if (bookingError) throw bookingError;

      // Update seat availability
      const { data: showtime } = await supabase
        .from("showtimes")
        .select("available_seats, occupied_seats")
        .eq("id", bookingSuggestion.showtimeId)
        .single();

      if (showtime) {
        const availableSeats = Array.isArray(showtime.available_seats) 
          ? showtime.available_seats as string[] 
          : JSON.parse(showtime.available_seats as string);
        const occupiedSeats = Array.isArray(showtime.occupied_seats) 
          ? showtime.occupied_seats as string[] 
          : JSON.parse(showtime.occupied_seats as string);

        const updatedAvailable = availableSeats.filter(seat => !bookingSuggestion.seats.includes(seat));
        const updatedOccupied = [...occupiedSeats, ...bookingSuggestion.seats];

        await supabase
          .from("showtimes")
          .update({
            available_seats: updatedAvailable,
            occupied_seats: updatedOccupied
          })
          .eq("id", bookingSuggestion.showtimeId);
      }

      // Send confirmation email
      try {
        await supabase.functions.invoke('send-booking-confirmation', {
          body: { bookingId: booking.id }
        });
      } catch (emailError) {
        console.error("Confirmation email error:", emailError);
      }

      // Send e-ticket email
      try {
        await supabase.functions.invoke('send-ticket-email', {
          body: { bookingId: booking.id }
        });
      } catch (ticketError) {
        console.error("E-ticket email error:", ticketError);
      }

      toast({
        title: "Booking Confirmed!",
        description: `Your tickets for ${bookingSuggestion.movie} have been booked. Confirmation and e-ticket emails sent!`,
      });

      setBookingSuggestion(null);

      const ticketText = bookingSuggestion.seats.length === 1 ? "ticket" : "tickets";
      const successMessage: Message = {
        id: Date.now().toString(),
        role: "assistant",
        content: `Great! I've successfully booked your ${ticketText} for ${bookingSuggestion.movie}. Your booking reference is ${booking.booking_reference}. I've sent you both a confirmation email and your e-tickets. You can also view and manage your booking in the "My Bookings" section.`,
        timestamp: new Date(),
      };

      setMessages(prev => [...prev, successMessage]);

    } catch (error) {
      console.error("Booking error:", error);
      toast({
        title: "Booking Failed",
        description: "Sorry, there was an error processing your booking. Please try again.",
        variant: "destructive",
      });
    }
  };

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

        {/* Booking Suggestion */}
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
                  <span>Seats: {bookingSuggestion.seats.join(", ")} ({bookingSuggestion.seats.length} ticket{bookingSuggestion.seats.length > 1 ? 's' : ''})</span>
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
                  onClick={() => setBookingSuggestion(null)}
                  variant="outline"
                  className="border-slate-600 text-gray-300"
                >
                  Cancel
                </Button>
              </div>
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
