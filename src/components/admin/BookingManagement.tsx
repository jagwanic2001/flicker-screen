
import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { Mail, Eye } from "lucide-react";

interface Booking {
  id: string;
  booking_reference: string;
  total_amount: number;
  booking_status: string;
  payment_status: string;
  seats: string[];
  created_at: string;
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

  useEffect(() => {
    fetchBookings();
  }, []);

  const fetchBookings = async () => {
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
          movies:movie_id (
            title
          ),
          theaters:theater_id (
            name
          )
        )
      `)
      .order("created_at", { ascending: false });

    if (error) {
      toast({
        title: "Error",
        description: "Failed to fetch bookings",
        variant: "destructive",
      });
    } else {
      setBookings(data || []);
    }
    setLoading(false);
  };

  const sendTicketEmail = async (booking: Booking) => {
    try {
      const { error } = await supabase.functions.invoke('send-ticket-email', {
        body: {
          booking: booking,
          customerEmail: booking.profiles.email,
          customerName: booking.profiles.full_name,
        },
      });

      if (error) throw error;

      toast({
        title: "Email Sent",
        description: "Ticket email sent successfully",
      });
    } catch (error: any) {
      toast({
        title: "Error",
        description: "Failed to send ticket email",
        variant: "destructive",
      });
    }
  };

  const getStatusBadge = (status: string, type: 'booking' | 'payment') => {
    const statusColors = {
      booking: {
        confirmed: 'bg-green-100 text-green-800',
        pending: 'bg-yellow-100 text-yellow-800',
        cancelled: 'bg-red-100 text-red-800',
      },
      payment: {
        completed: 'bg-green-100 text-green-800',
        pending: 'bg-yellow-100 text-yellow-800',
        failed: 'bg-red-100 text-red-800',
        refunded: 'bg-gray-100 text-gray-800',
      },
    };

    return (
      <Badge className={statusColors[type][status as keyof typeof statusColors[typeof type]]}>
        {status.charAt(0).toUpperCase() + status.slice(1)}
      </Badge>
    );
  };

  if (loading) {
    return <div>Loading bookings...</div>;
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Booking Management</CardTitle>
        <CardDescription>View and manage all customer bookings</CardDescription>
      </CardHeader>
      <CardContent>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Reference</TableHead>
              <TableHead>Customer</TableHead>
              <TableHead>Movie</TableHead>
              <TableHead>Theater</TableHead>
              <TableHead>Date & Time</TableHead>
              <TableHead>Seats</TableHead>
              <TableHead>Amount</TableHead>
              <TableHead>Booking Status</TableHead>
              <TableHead>Payment Status</TableHead>
              <TableHead>Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {bookings.map((booking) => (
              <TableRow key={booking.id}>
                <TableCell className="font-medium">{booking.booking_reference}</TableCell>
                <TableCell>
                  <div>
                    <p className="font-medium">{booking.profiles.full_name}</p>
                    <p className="text-sm text-gray-500">{booking.profiles.email}</p>
                  </div>
                </TableCell>
                <TableCell>{booking.showtimes.movies.title}</TableCell>
                <TableCell>{booking.showtimes.theaters.name}</TableCell>
                <TableCell>
                  <div>
                    <p>{booking.showtimes.show_date}</p>
                    <p className="text-sm text-gray-500">{booking.showtimes.show_time}</p>
                  </div>
                </TableCell>
                <TableCell>
                  <div className="flex flex-wrap gap-1">
                    {booking.seats.map((seat) => (
                      <Badge key={seat} variant="outline" className="text-xs">
                        {seat}
                      </Badge>
                    ))}
                  </div>
                </TableCell>
                <TableCell>${booking.total_amount}</TableCell>
                <TableCell>{getStatusBadge(booking.booking_status, 'booking')}</TableCell>
                <TableCell>{getStatusBadge(booking.payment_status, 'payment')}</TableCell>
                <TableCell>
                  <div className="flex space-x-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => sendTicketEmail(booking)}
                    >
                      <Mail className="w-4 h-4" />
                    </Button>
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
};
