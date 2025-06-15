
import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { Badge } from "@/components/ui/badge";
import { Mail, Eye, X, AlertTriangle } from "lucide-react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";

interface Booking {
  id: string;
  booking_reference: string;
  booking_status: string;
  payment_status: string;
  seats: string[];
  total_amount: number;
  created_at: string;
  user_id: string;
  showtime_id: string;
  profiles: {
    full_name: string;
    email: string;
  };
  showtimes: {
    id: string;
    show_date: string;
    show_time: string;
    available_seats: string[];
    occupied_seats: string[];
    movies: {
      title: string;
    };
    theaters: {
      name: string;
    };
  };
}

export const BookingManagement = () => {
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);
  const { toast } = useToast();

  const fetchBookings = async () => {
    try {
      const { data, error } = await supabase
        .from("bookings")
        .select(`
          *,
          profiles:user_id (
            full_name,
            email
          ),
          showtimes:showtime_id (
            id,
            show_date,
            show_time,
            available_seats,
            occupied_seats,
            movies (title),
            theaters (name)
          )
        `)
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
    } catch (error: any) {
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

  const sendTicketEmail = async (bookingId: string) => {
    try {
      const { error } = await supabase.functions.invoke('send-ticket-email', {
        body: { bookingId }
      });

      if (error) throw error;

      toast({
        title: "Success",
        description: "Ticket email sent successfully",
      });
    } catch (error: any) {
      console.error("Error sending ticket email:", error);
      toast({
        title: "Error",
        description: "Failed to send ticket email",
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
            description: "Booking has been cancelled and refund initiated. There was an issue sending the confirmation email.",
          });
        } else {
          console.log("Cancellation email sent successfully:", cancellationData);
          toast({
            title: "Booking Cancelled",
            description: "Booking has been cancelled and refund initiated. Confirmation email sent!",
          });
        }
      } catch (emailError) {
        console.error("Failed to send cancellation email:", emailError);
        toast({
          title: "Booking Cancelled",
          description: "Booking has been cancelled and refund initiated. There was an issue sending the confirmation email.",
        });
      }

      // Refresh bookings
      fetchBookings();
    } catch (error: any) {
      console.error("Cancellation error:", error);
      toast({
        title: "Cancellation Failed",
        description: "Failed to cancel booking. Please try again.",
        variant: "destructive",
      });
    }
  };

  useEffect(() => {
    fetchBookings();
  }, []);

  if (loading) {
    return <div className="text-white">Loading bookings...</div>;
  }

  return (
    <div className="space-y-6">
      <h2 className="text-2xl font-bold text-white">Booking Management</h2>
      
      <div className="grid gap-4">
        {bookings.map((booking) => (
          <Card key={booking.id} className="bg-slate-800/50 border-slate-700">
            <CardHeader>
              <div className="flex justify-between items-start">
                <div>
                  <CardTitle className="text-white text-lg">
                    {booking.booking_reference}
                  </CardTitle>
                  <p className="text-slate-300 text-sm">
                    {booking.profiles?.full_name} ({booking.profiles?.email})
                  </p>
                </div>
                <div className="flex gap-2">
                  <Badge variant={booking.booking_status === 'confirmed' ? 'default' : booking.booking_status === 'cancelled' ? 'destructive' : 'secondary'}>
                    {booking.booking_status}
                  </Badge>
                  <Badge variant={booking.payment_status === 'completed' ? 'default' : booking.payment_status === 'refunded' ? 'secondary' : 'destructive'}>
                    {booking.payment_status}
                  </Badge>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              <div className="space-y-2 text-slate-300">
                <p><strong>Movie:</strong> {booking.showtimes?.movies?.title}</p>
                <p><strong>Theater:</strong> {booking.showtimes?.theaters?.name}</p>
                <p><strong>Date & Time:</strong> {booking.showtimes?.show_date} at {booking.showtimes?.show_time}</p>
                <p><strong>Seats:</strong> {booking.seats?.join(', ')}</p>
                <p><strong>Total Amount:</strong> ${booking.total_amount}</p>
                <p><strong>Booked on:</strong> {new Date(booking.created_at).toLocaleDateString()}</p>
              </div>
              
              <div className="flex gap-2 mt-4">
                <Button
                  onClick={() => sendTicketEmail(booking.id)}
                  className="bg-blue-600 hover:bg-blue-700"
                  size="sm"
                >
                  <Mail className="w-4 h-4 mr-2" />
                  Send Ticket
                </Button>
                
                {booking.booking_status === 'confirmed' && (
                  <AlertDialog>
                    <AlertDialogTrigger asChild>
                      <Button
                        variant="outline"
                        size="sm"
                        className="border-red-600 text-red-400 hover:bg-red-600/20"
                      >
                        <X className="w-4 h-4 mr-2" />
                        Cancel Booking
                      </Button>
                    </AlertDialogTrigger>
                    <AlertDialogContent className="bg-slate-800 border-slate-700">
                      <AlertDialogHeader>
                        <AlertDialogTitle className="text-white flex items-center gap-2">
                          <AlertTriangle className="w-5 h-5 text-red-500" />
                          Cancel Booking
                        </AlertDialogTitle>
                        <AlertDialogDescription className="text-slate-300">
                          Are you sure you want to cancel booking {booking.booking_reference}? 
                          This action will:
                          <ul className="list-disc list-inside mt-2 space-y-1">
                            <li>Mark the booking as cancelled</li>
                            <li>Release the seats ({booking.seats?.join(', ')})</li>
                            <li>Process a refund of ${booking.total_amount}</li>
                            <li>Send a cancellation email to the customer</li>
                          </ul>
                        </AlertDialogDescription>
                      </AlertDialogHeader>
                      <AlertDialogFooter>
                        <AlertDialogCancel className="bg-slate-700 text-white hover:bg-slate-600">
                          Keep Booking
                        </AlertDialogCancel>
                        <AlertDialogAction
                          onClick={() => cancelBooking(booking.id)}
                          className="bg-red-600 hover:bg-red-700"
                        >
                          Cancel Booking
                        </AlertDialogAction>
                      </AlertDialogFooter>
                    </AlertDialogContent>
                  </AlertDialog>
                )}
              </div>
            </CardContent>
          </Card>
        ))}
        
        {bookings.length === 0 && (
          <div className="text-center py-8 text-gray-400">
            No bookings found
          </div>
        )}
      </div>
    </div>
  );
};
