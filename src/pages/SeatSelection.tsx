import { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/use-toast";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { SeatSelector } from "@/components/booking/SeatSelector";
import Navbar from "@/components/Navbar";

interface Showtime {
  id: string;
  show_date: string;
  show_time: string;
  available_seats: string[];
  occupied_seats: string[];
  movie_id: string;
  theater_id: string;
  movies: {
    title: string;
    genre: string;
    duration: number;
    price: number;
    poster_url: string;
  };
  theaters: {
    name: string;
    location: string;
  };
}

const SeatSelection = () => {
  const { movieId, date } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { toast } = useToast();
  
  const [showtimes, setShowtimes] = useState<Showtime[]>([]);
  const [selectedShowtime, setSelectedShowtime] = useState<Showtime | null>(null);
  const [selectedSeats, setSelectedSeats] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [booking, setBooking] = useState(false);

  useEffect(() => {
    if (!user) {
      navigate('/auth');
      return;
    }
    fetchShowtimes();
  }, [movieId, date, user, navigate]);

  const fetchShowtimes = async () => {
    try {
      const targetDate = date || new Date().toISOString().split('T')[0];
      
      const { data, error } = await supabase
        .from("showtimes")
        .select(`
          *,
          movies (title, genre, duration, price, poster_url),
          theaters (name, location)
        `)
        .eq("movie_id", movieId)
        .eq("show_date", targetDate);

      if (error) throw error;

      // Transform the data to match our interface
      const transformedShowtimes = data?.map(showtime => ({
        ...showtime,
        available_seats: Array.isArray(showtime.available_seats) 
          ? showtime.available_seats as string[] 
          : JSON.parse(showtime.available_seats as string),
        occupied_seats: Array.isArray(showtime.occupied_seats) 
          ? showtime.occupied_seats as string[] 
          : JSON.parse(showtime.occupied_seats as string)
      })) as Showtime[];

      setShowtimes(transformedShowtimes || []);
      if (transformedShowtimes && transformedShowtimes.length > 0) {
        setSelectedShowtime(transformedShowtimes[0]);
      }
    } catch (error: any) {
      console.error("Error fetching showtimes:", error);
      toast({
        title: "Error",
        description: "Failed to fetch showtimes",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const handleBooking = async () => {
    if (!selectedShowtime || selectedSeats.length === 0 || !user) return;

    setBooking(true);
    try {
      const totalAmount = selectedSeats.length * selectedShowtime.movies.price;
      
      const { data, error } = await supabase
        .from("bookings")
        .insert({
          user_id: user.id,
          showtime_id: selectedShowtime.id,
          seats: selectedSeats,
          total_amount: totalAmount,
          booking_status: 'confirmed',
          payment_status: 'completed'
        } as any) // Bypassing TypeScript error for booking_reference, which is set by a database trigger.
        .select()
        .single();

      if (error) throw error;

      // Update showtime availability
      const updatedAvailableSeats = selectedShowtime.available_seats.filter(
        seat => !selectedSeats.includes(seat)
      );
      const updatedOccupiedSeats = [...selectedShowtime.occupied_seats, ...selectedSeats];

      await supabase
        .from("showtimes")
        .update({
          available_seats: updatedAvailableSeats,
          occupied_seats: updatedOccupiedSeats
        })
        .eq("id", selectedShowtime.id);

      // Send booking confirmation email
      await supabase.functions.invoke('send-booking-confirmation', {
        body: { bookingId: data.id }
      });

      toast({
        title: "Booking Confirmed!",
        description: `Successfully booked ${selectedSeats.length} seat(s). Confirmation email sent.`,
      });

      navigate('/my-bookings');
    } catch (error: any) {
      console.error("Error creating booking:", error);
      toast({
        title: "Booking Failed",
        description: error.message || "Failed to create booking",
        variant: "destructive",
      });
    } finally {
      setBooking(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900">
        <Navbar />
        <div className="pt-20 px-8 md:px-16 lg:px-24">
          <div className="text-white text-center">Loading...</div>
        </div>
      </div>
    );
  }

  if (!selectedShowtime) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900">
        <Navbar />
        <div className="pt-20 px-8 md:px-16 lg:px-24">
          <div className="text-white text-center">No showtimes available</div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900">
      <Navbar />
      <div className="pt-20 px-8 md:px-16 lg:px-24">
        <div className="max-w-6xl mx-auto">
          <Card className="bg-slate-800/50 border-slate-700 mb-6">
            <CardHeader>
              <CardTitle className="text-white text-2xl">
                {selectedShowtime.movies.title}
              </CardTitle>
              <div className="text-slate-300">
                <p>{selectedShowtime.theaters.name} - {selectedShowtime.theaters.location}</p>
                <p>{selectedShowtime.show_date} at {selectedShowtime.show_time}</p>
                <p>Price: ${selectedShowtime.movies.price} per seat</p>
              </div>
            </CardHeader>
          </Card>

          {/* Showtime Selection */}
          {showtimes.length > 1 && (
            <Card className="bg-slate-800/50 border-slate-700 mb-6">
              <CardHeader>
                <CardTitle className="text-white">Select Showtime</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="flex gap-2 flex-wrap">
                  {showtimes.map((showtime) => (
                    <Button
                      key={showtime.id}
                      variant={selectedShowtime.id === showtime.id ? "default" : "outline"}
                      onClick={() => {
                        setSelectedShowtime(showtime);
                        setSelectedSeats([]);
                      }}
                      className="bg-slate-700 border-slate-600 text-white hover:bg-slate-600"
                    >
                      {showtime.show_time}
                    </Button>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}

          {/* Seat Selection */}
          <Card className="bg-slate-800/50 border-slate-700">
            <CardHeader>
              <CardTitle className="text-white">Select Your Seats</CardTitle>
            </CardHeader>
            <CardContent>
              <SeatSelector
                availableSeats={selectedShowtime.available_seats}
                occupiedSeats={selectedShowtime.occupied_seats}
                selectedSeats={selectedSeats}
                onSeatsChange={setSelectedSeats}
                ticketPrice={selectedShowtime.movies.price}
              />
              
              {selectedSeats.length > 0 && (
                <div className="mt-6 p-4 bg-slate-700/50 rounded-lg">
                  <div className="text-white">
                    <p><strong>Selected Seats:</strong> {selectedSeats.join(', ')}</p>
                    <p><strong>Total Amount:</strong> ${(selectedSeats.length * selectedShowtime.movies.price).toFixed(2)}</p>
                  </div>
                  <Button
                    onClick={handleBooking}
                    disabled={booking}
                    className="w-full mt-4 bg-red-600 hover:bg-red-700"
                  >
                    {booking ? "Processing..." : `Book ${selectedSeats.length} Seat(s)`}
                  </Button>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
};

export default SeatSelection;
