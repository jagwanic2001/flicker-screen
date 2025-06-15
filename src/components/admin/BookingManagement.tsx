
import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { Badge } from "@/components/ui/badge";
import { Mail, Eye } from "lucide-react";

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
    show_date: string;
    show_time: string;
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
            show_date,
            show_time,
            movies (title),
            theaters (name)
          )
        `)
        .order("created_at", { ascending: false });

      if (error) throw error;

      // Transform the data to match our interface
      const transformedBookings = data?.map(booking => ({
        ...booking,
        seats: Array.isArray(booking.seats) ? booking.seats as string[] : JSON.parse(booking.seats as string)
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
                  <Badge variant={booking.booking_status === 'confirmed' ? 'default' : 'secondary'}>
                    {booking.booking_status}
                  </Badge>
                  <Badge variant={booking.payment_status === 'completed' ? 'default' : 'destructive'}>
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
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
};
