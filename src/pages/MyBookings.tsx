
import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Calendar, Clock, MapPin, User, Download, X } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import Navbar from "@/components/Navbar";

interface Booking {
  id: string;
  booking_reference: string;
  booking_status: string;
  payment_status: string;
  seats: string[];
  total_amount: number;
  created_at: string;
  showtimes: {
    id: string;
    show_date: string;
    show_time: string;
    available_seats: string[];
    occupied_seats: string[];
    movies: {
      title: string;
      duration: number;
      poster_url: string;
    };
    theaters: {
      name: string;
      location: string;
    };
  };
}

const MyBookings = () => {
  const [activeTab, setActiveTab] = useState("upcoming");
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);
  const { user } = useAuth();
  const { toast } = useToast();

  const fetchBookings = async () => {
    if (!user) return;

    try {
      const { data, error } = await supabase
        .from("bookings")
        .select(`
          *,
          showtimes:showtime_id (
            id,
            show_date,
            show_time,
            available_seats,
            occupied_seats,
            movies:movie_id (
              title,
              duration,
              poster_url
            ),
            theaters:theater_id (
              name,
              location
            )
          )
        `)
        .eq("user_id", user.id)
        .order("created_at", { ascending: false });

      if (error) throw error;

      // Transform the data to match our interface
      const transformedBookings = data?.map(booking => ({
        ...booking,
        seats: Array.isArray(booking.seats) ? booking.seats as string[] : JSON.parse(booking.seats as string),
        showtimes: {
          ...booking.showtimes,
          available_seats: Array.isArray(booking.showtimes.available_seats) 
            ? booking.showtimes.available_seats as string[] 
            : JSON.parse(booking.showtimes.available_seats as string),
          occupied_seats: Array.isArray(booking.showtimes.occupied_seats) 
            ? booking.showtimes.occupied_seats as string[] 
            : JSON.parse(booking.showtimes.occupied_seats as string)
        }
      })) as Booking[];

      setBookings(transformedBookings || []);
    } catch (error) {
      console.error("Error fetching bookings:", error);
      toast({
        title: "Error",
        description: "Failed to fetch bookings",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const processPayment = async (bookingId: string) => {
    try {
      console.log("Processing payment for booking:", bookingId);
      
      // Update payment status to completed
      const { error } = await supabase
        .from("bookings")
        .update({ payment_status: "completed" })
        .eq("id", bookingId);

      if (error) throw error;

      console.log("Payment status updated, sending confirmation email...");

      // Send booking confirmation email
      try {
        const { data: confirmationData, error: confirmationError } = await supabase.functions.invoke('send-booking-confirmation', {
          body: { bookingId }
        });

        if (confirmationError) {
          console.error("Booking confirmation email error:", confirmationError);
        } else {
          console.log("Booking confirmation email sent:", confirmationData);
        }
      } catch (emailError) {
        console.error("Failed to send booking confirmation:", emailError);
      }

      console.log("Sending ticket email...");

      // Send ticket email
      try {
        const { data: emailData, error: emailError } = await supabase.functions.invoke('send-ticket-email', {
          body: { bookingId }
        });

        if (emailError) {
          console.error("Ticket email error:", emailError);
          toast({
            title: "Payment Successful",
            description: "Payment completed but there was an issue sending the ticket email. You can download your ticket below.",
          });
        } else {
          console.log("Ticket email sent successfully:", emailData);
          toast({
            title: "Payment Successful",
            description: "Payment completed and ticket sent to your email!",
          });
        }
      } catch (emailError) {
        console.error("Failed to send ticket email:", emailError);
        toast({
          title: "Payment Successful",
          description: "Payment completed but there was an issue sending the ticket email. You can download your ticket below.",
        });
      }

      // Refresh bookings
      fetchBookings();
    } catch (error) {
      console.error("Payment error:", error);
      toast({
        title: "Payment Failed",
        description: "Failed to process payment. Please try again.",
        variant: "destructive",
      });
    }
  };

  const downloadTicket = async (booking: Booking) => {
    try {
      const ticketData = {
        bookingReference: booking.booking_reference,
        movie: booking.showtimes.movies.title,
        theater: booking.showtimes.theaters.name,
        date: booking.showtimes.show_date,
        time: booking.showtimes.show_time,
        seats: booking.seats.join(", "),
        total: booking.total_amount
      };

      // Create a simple ticket as a text file
      const ticketContent = `
QUICKSHOW CINEMA TICKET
======================

Booking Reference: ${ticketData.bookingReference}
Movie: ${ticketData.movie}
Theater: ${ticketData.theater}
Date: ${ticketData.date}
Time: ${ticketData.time}
Seats: ${ticketData.seats}
Total Amount: $${ticketData.total}

Thank you for choosing QuickShow Cinema!
      `;

      const blob = new Blob([ticketContent], { type: 'text/plain' });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `ticket-${booking.booking_reference}.txt`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.URL.revokeObjectURL(url);

      toast({
        title: "Ticket Downloaded",
        description: "Your ticket has been downloaded successfully.",
      });
    } catch (error) {
      console.error("Download error:", error);
      toast({
        title: "Download Failed",
        description: "Failed to download ticket. Please try again.",
        variant: "destructive",
      });
    }
  };

  const cancelBooking = async (bookingId: string) => {
    try {
      // Find the booking to get showtime and seat information
      const booking = bookings.find(b => b.id === bookingId);
      if (!booking) {
        throw new Error("Booking not found");
      }

      // Update booking status
      const { error: bookingError } = await supabase
        .from("bookings")
        .update({ 
          booking_status: "cancelled",
          payment_status: "refunded"
        })
        .eq("id", bookingId);

      if (bookingError) throw bookingError;

      // Release the seats back to available
      const updatedAvailableSeats = [...booking.showtimes.available_seats, ...booking.seats];
      const updatedOccupiedSeats = booking.showtimes.occupied_seats.filter(
        seat => !booking.seats.includes(seat)
      );

      const { error: seatError } = await supabase
        .from("showtimes")
        .update({
          available_seats: updatedAvailableSeats,
          occupied_seats: updatedOccupiedSeats
        })
        .eq("id", booking.showtimes.id);

      if (seatError) {
        console.error("Error updating seats:", seatError);
        // Don't throw here, as the cancellation has already been processed
      }

      // Send cancellation email
      try {
        const { data: cancellationData, error: cancellationError } = await supabase.functions.invoke('send-cancellation-email', {
          body: { bookingId }
        });

        if (cancellationError) {
          console.error("Cancellation email error:", cancellationError);
          toast({
            title: "Booking Cancelled",
            description: "Your booking has been cancelled and refund initiated. There was an issue sending the confirmation email.",
          });
        } else {
          console.log("Cancellation email sent successfully:", cancellationData);
          toast({
            title: "Booking Cancelled",
            description: "Your booking has been cancelled and refund initiated. Confirmation email sent!",
          });
        }
      } catch (emailError) {
        console.error("Failed to send cancellation email:", emailError);
        toast({
          title: "Booking Cancelled",
          description: "Your booking has been cancelled and refund initiated. There was an issue sending the confirmation email.",
        });
      }

      // Refresh bookings
      fetchBookings();
    } catch (error) {
      console.error("Cancellation error:", error);
      toast({
        title: "Cancellation Failed",
        description: "Failed to cancel booking. Please contact support.",
        variant: "destructive",
      });
    }
  };

  useEffect(() => {
    fetchBookings();
  }, [user]);

  const formatDuration = (minutes: number) => {
    const hours = Math.floor(minutes / 60);
    const mins = minutes % 60;
    return `${hours}h ${mins}m`;
  };

  const formatDate = (dateStr: string, timeStr: string) => {
    const date = new Date(`${dateStr}T${timeStr}`);
    return date.toLocaleDateString('en-US', { 
      weekday: 'short', 
      month: 'long', 
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit'
    });
  };

  // Filter bookings based on current date and status
  const now = new Date();
  const upcomingBookings = bookings.filter(booking => {
    const showDateTime = new Date(`${booking.showtimes.show_date}T${booking.showtimes.show_time}`);
    return booking.booking_status !== "cancelled" && showDateTime > now;
  });
  
  const pastBookings = bookings.filter(booking => {
    const showDateTime = new Date(`${booking.showtimes.show_date}T${booking.showtimes.show_time}`);
    return booking.booking_status === "cancelled" || showDateTime <= now;
  });

  const currentBookings = activeTab === "upcoming" ? upcomingBookings : pastBookings;

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-900 via-purple-900 to-slate-900">
        <Navbar />
        <div className="pt-32 flex items-center justify-center">
          <div className="text-white">Loading your bookings...</div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-purple-900 to-slate-900">
      <Navbar />
      
      <div className="pt-32 px-8 md:px-16 lg:px-24 pb-16">
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-4xl font-bold text-white mb-4">My Bookings</h1>
          <p className="text-gray-400 text-lg">Manage your movie tickets and bookings</p>
        </div>

        {/* Navigation Tabs */}
        <div className="flex gap-4 mb-8">
          <Button
            variant={activeTab === "upcoming" ? "default" : "outline"}
            onClick={() => setActiveTab("upcoming")}
            className={`rounded-full px-6 ${
              activeTab === "upcoming"
                ? "bg-red-600 hover:bg-red-700 text-white"
                : "border-slate-600 text-gray-300 hover:bg-slate-700"
            }`}
          >
            Upcoming ({upcomingBookings.length})
          </Button>
          <Button
            variant={activeTab === "past" ? "default" : "outline"}
            onClick={() => setActiveTab("past")}
            className={`rounded-full px-6 ${
              activeTab === "past"
                ? "bg-red-600 hover:bg-red-700 text-white"
                : "border-slate-600 text-gray-300 hover:bg-slate-700"
            }`}
          >
            Past Bookings ({pastBookings.length})
          </Button>
        </div>

        {/* Bookings List */}
        <div className="space-y-6">
          {currentBookings.map((booking) => {
            const showDateTime = new Date(`${booking.showtimes.show_date}T${booking.showtimes.show_time}`);
            const isUpcoming = showDateTime > now && booking.booking_status !== "cancelled";
            const canCancel = isUpcoming && booking.booking_status === "confirmed";
            
            return (
              <Card key={booking.id} className="bg-slate-800/50 border-slate-700 hover:bg-slate-700/50 transition-all duration-300">
                <CardContent className="p-6">
                  <div className="flex flex-col md:flex-row gap-6">
                    {/* Movie Poster */}
                    <div className="w-24 h-32 flex-shrink-0">
                      <img 
                        src={booking.showtimes.movies.poster_url || '/placeholder.svg'} 
                        alt={booking.showtimes.movies.title}
                        className="w-full h-full object-cover rounded-lg"
                      />
                    </div>

                    {/* Booking Details */}
                    <div className="flex-1 space-y-4">
                      <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-4">
                        <div>
                          <h3 className="text-xl font-bold text-white mb-2">{booking.showtimes.movies.title}</h3>
                          <p className="text-gray-400 mb-3">{formatDuration(booking.showtimes.movies.duration)}</p>
                          
                          <div className="flex flex-col gap-2 text-sm text-gray-300">
                            <div className="flex items-center gap-2">
                              <Calendar className="w-4 h-4" />
                              <span>{formatDate(booking.showtimes.show_date, booking.showtimes.show_time)}</span>
                            </div>
                            <div className="flex items-center gap-2">
                              <MapPin className="w-4 h-4" />
                              <span>{booking.showtimes.theaters.name} - {booking.showtimes.theaters.location}</span>
                            </div>
                          </div>
                        </div>

                        <div className="text-right">
                          <div className="text-2xl font-bold text-white mb-2">
                            ${booking.total_amount}
                          </div>
                          <div className="flex flex-col gap-2">
                            {booking.payment_status === "pending" && isUpcoming && (
                              <Button 
                                onClick={() => processPayment(booking.id)}
                                className="bg-red-600 hover:bg-red-700 text-white rounded-full px-6"
                              >
                                Pay Now
                              </Button>
                            )}
                            {booking.payment_status === "completed" && (
                              <Badge className="bg-green-600 text-white self-end">Paid</Badge>
                            )}
                            {booking.booking_status === "cancelled" && (
                              <Badge className="bg-gray-600 text-white self-end">Cancelled</Badge>
                            )}
                            {booking.payment_status === "refunded" && (
                              <Badge className="bg-blue-600 text-white self-end">Refunded</Badge>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="flex flex-col md:flex-row gap-4 text-sm text-gray-300">
                        <div>
                          <span className="font-medium">Booking Reference: </span>
                          <span>{booking.booking_reference}</span>
                        </div>
                        <div>
                          <span className="font-medium">Seats: </span>
                          <span>{booking.seats.join(", ")}</span>
                        </div>
                      </div>

                      {/* Action Buttons */}
                      <div className="flex gap-3 pt-2">
                        {booking.payment_status === "completed" && booking.booking_status !== "cancelled" && (
                          <Button 
                            onClick={() => downloadTicket(booking)}
                            variant="outline" 
                            size="sm"
                            className="border-slate-600 text-gray-300 hover:bg-slate-700"
                          >
                            <Download className="w-4 h-4 mr-2" />
                            Download Ticket
                          </Button>
                        )}
                        
                        {canCancel && (
                          <Button 
                            onClick={() => cancelBooking(booking.id)}
                            variant="outline" 
                            size="sm"
                            className="border-red-600 text-red-400 hover:bg-red-600/20"
                          >
                            <X className="w-4 h-4 mr-2" />
                            Cancel Booking
                          </Button>
                        )}
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>

        {currentBookings.length === 0 && (
          <div className="text-center py-16">
            <div className="w-24 h-24 bg-slate-800 rounded-full flex items-center justify-center mx-auto mb-6">
              <User className="w-12 h-12 text-gray-400" />
            </div>
            <h3 className="text-xl font-semibold text-white mb-2">
              No {activeTab} bookings found
            </h3>
            <p className="text-gray-400 mb-6">
              {activeTab === "upcoming" 
                ? "You don't have any upcoming movie bookings yet."
                : "You don't have any past bookings to show."
              }
            </p>
            <Link to="/movies">
              <Button className="bg-red-600 hover:bg-red-700 text-white rounded-full px-8">
                Browse Movies
              </Button>
            </Link>
          </div>
        )}
      </div>
    </div>
  );
};

export default MyBookings;
