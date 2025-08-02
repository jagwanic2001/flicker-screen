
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
      const customerName = user?.user_metadata?.full_name || user?.email || 'Customer';
      const seats = booking.seats;
      
      // Generate QR code data (same as email)
      const qrCodeData = `QuickShow E-Ticket|${booking.booking_reference}|${booking.showtimes.movies.title}|${booking.showtimes.show_date}|${booking.showtimes.show_time}|${seats.join(',')}|${customerName}`;
      const qrCodeUrl = `https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=${encodeURIComponent(qrCodeData)}`;

      // Create the same beautiful HTML ticket as in email
      const ticketHTML = `
        <!DOCTYPE html>
        <html>
        <head>
          <meta charset="utf-8">
          <meta name="viewport" content="width=device-width, initial-scale=1.0">
          <title>Your Movie E-Ticket</title>
          <style>
            @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap');
            
            body { margin: 0; padding: 20px; font-family: 'Inter', Arial, sans-serif; background: linear-gradient(135deg, #f5f7fa 0%, #c3cfe2 100%); }
            .ticket-container { background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); border-radius: 20px; overflow: hidden; box-shadow: 0 20px 40px rgba(0,0,0,0.1); max-width: 600px; margin: 0 auto; }
            .ticket-header { background: linear-gradient(135deg, #1e293b, #dc2626); color: white; text-align: center; padding: 30px; }
            .cinema-logo { font-size: 32px; font-weight: 700; margin-bottom: 10px; text-shadow: 2px 2px 4px rgba(0,0,0,0.3); }
            .movie-poster { width: 100%; height: 200px; background: linear-gradient(45deg, #f0f0f0, #e0e0e0); display: flex; align-items: center; justify-content: center; font-size: 48px; color: #666; }
            .ticket-details { padding: 30px; background: white; }
            .movie-title { font-size: 28px; font-weight: 700; color: #1e293b; margin-bottom: 20px; text-align: center; }
            .detail-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 20px; margin-bottom: 30px; }
            .detail-item { background: #f8fafc; padding: 15px; border-radius: 12px; border-left: 4px solid #dc2626; }
            .detail-label { font-size: 12px; font-weight: 600; color: #64748b; text-transform: uppercase; letter-spacing: 1px; margin-bottom: 5px; }
            .detail-value { font-size: 16px; font-weight: 600; color: #1e293b; }
            .seats-section { background: linear-gradient(135deg, #fef3c7, #fed7aa); padding: 20px; border-radius: 12px; text-align: center; margin-bottom: 30px; border: 2px solid #f59e0b; }
            .seats-label { font-size: 14px; font-weight: 600; color: #92400e; margin-bottom: 10px; }
            .seats-value { font-size: 24px; font-weight: 700; color: #dc2626; text-shadow: 1px 1px 2px rgba(0,0,0,0.1); }
            .qr-section { text-align: center; padding: 30px; background: linear-gradient(135deg, #f0fdf4, #ecfdf5); border-radius: 12px; border: 2px dashed #16a34a; margin-bottom: 30px; }
            .qr-code { width: 150px; height: 150px; border: 3px solid #16a34a; border-radius: 12px; margin: 0 auto 15px; display: block; box-shadow: 0 8px 16px rgba(0,0,0,0.1); }
            .total-section { background: linear-gradient(135deg, #dc2626, #b91c1c); color: white; padding: 25px; border-radius: 12px; text-align: center; margin-bottom: 30px; }
            .total-label { font-size: 16px; margin-bottom: 10px; opacity: 0.9; }
            .total-amount { font-size: 36px; font-weight: 700; text-shadow: 2px 2px 4px rgba(0,0,0,0.3); }
            .instructions { background: #fef3c7; padding: 25px; border-radius: 12px; border-left: 4px solid #f59e0b; margin-bottom: 30px; }
            .instructions h3 { color: #92400e; margin-bottom: 15px; font-size: 18px; font-weight: 600; }
            .instructions ul { color: #92400e; line-height: 1.8; padding-left: 20px; }
            .footer { text-align: center; padding: 30px; background: #f8fafc; border-top: 1px solid #e2e8f0; }
            @media print { body { background: white; } .ticket-container { box-shadow: none; } }
          </style>
        </head>
        <body>
          <div class="ticket-container">
            <div class="ticket-header">
              <div class="cinema-logo">🎬 QuickShow Cinema</div>
              <p style="margin: 0; font-size: 18px; opacity: 0.9;">Digital E-Ticket</p>
            </div>
            
            <div class="movie-poster">🎭</div>
            
            <div class="ticket-details">
              <div class="movie-title">${booking.showtimes.movies.title}</div>
              
              <div class="detail-grid">
                <div class="detail-item">
                  <div class="detail-label">Reference</div>
                  <div class="detail-value">${booking.booking_reference}</div>
                </div>
                <div class="detail-item">
                  <div class="detail-label">Theater</div>
                  <div class="detail-value">${booking.showtimes.theaters.name}</div>
                </div>
                <div class="detail-item">
                  <div class="detail-label">Location</div>
                  <div class="detail-value">${booking.showtimes.theaters.location}</div>
                </div>
                <div class="detail-item">
                  <div class="detail-label">Date</div>
                  <div class="detail-value">${new Date(booking.showtimes.show_date).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' })}</div>
                </div>
                <div class="detail-item">
                  <div class="detail-label">Show Time</div>
                  <div class="detail-value">${booking.showtimes.show_time}</div>
                </div>
                <div class="detail-item">
                  <div class="detail-label">Customer</div>
                  <div class="detail-value">${customerName}</div>
                </div>
              </div>
              
              <div class="seats-section">
                <div class="seats-label">🎫 YOUR SEATS</div>
                <div class="seats-value">${seats.join(' • ')}</div>
              </div>
              
              <div class="qr-section">
                <img src="${qrCodeUrl}" alt="QR Code" class="qr-code" />
                <p style="font-weight: 600; color: #16a34a; margin: 0; font-size: 16px;">📱 SCAN FOR ENTRY</p>
              </div>
              
              <div class="total-section">
                <div class="total-label">TOTAL PAID</div>
                <div class="total-amount">$${booking.total_amount}</div>
              </div>
              
              <div class="instructions">
                <h3>📱 How to Use Your E-Ticket:</h3>
                <ul>
                  <li>Show this ticket or scan the QR code at theater entrance</li>
                  <li>Arrive 15 minutes before showtime for best experience</li>
                  <li>Bring valid ID matching the booking name</li>
                  <li>Keep your phone charged or print this ticket</li>
                  <li>Enjoy complimentary popcorn with this e-ticket! 🍿</li>
                </ul>
              </div>
            </div>
            
            <div class="footer">
              <p style="color: #64748b; font-size: 18px; margin: 10px 0; font-weight: 600;">Thank you for choosing QuickShow Cinema!</p>
              <p style="color: #64748b; font-size: 20px; margin: 10px 0;">🍿 Enjoy your movie! 🎬</p>
              <p style="color: #9ca3af; font-size: 12px; margin: 20px 0 0 0;">This e-ticket is valid only for the specified show. Please do not share screenshots.</p>
            </div>
          </div>
        </body>
        </html>
      `;

      // Create and download HTML file
      const blob = new Blob([ticketHTML], { type: 'text/html' });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `QuickShow-Ticket-${booking.booking_reference}.html`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.URL.revokeObjectURL(url);

      toast({
        title: "🎫 Ticket Downloaded",
        description: "Your beautiful e-ticket with QR code has been downloaded!",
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
                          <>
                            <Button 
                              onClick={() => downloadTicket(booking)}
                              variant="outline" 
                              size="sm"
                              className="border-slate-600 text-gray-300 hover:bg-slate-700"
                            >
                              <Download className="w-4 h-4 mr-2" />
                              Download Ticket
                            </Button>
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={async () => {
                                try {
                                  const { data, error } = await supabase.functions.invoke('send-ticket-email', {
                                    body: { bookingId: booking.id }
                                  });
                                  if (error) {
                                    toast({
                                      title: "Resend Failed",
                                      description: "There was an error resending your e-ticket. Please try again.",
                                      variant: "destructive"
                                    });
                                  } else {
                                    toast({
                                      title: "E-Ticket Sent!",
                                      description: "Your e-ticket has been resent to your email.",
                                    });
                                  }
                                } catch (err) {
                                  toast({
                                    title: "Resend Failed",
                                    description: "There was an error resending your e-ticket. Please try again.",
                                    variant: "destructive"
                                  });
                                }
                              }}
                            >
                              Resend E-Ticket
                            </Button>
                          </>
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
