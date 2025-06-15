
import { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { SeatSelector } from "@/components/booking/SeatSelector";
import { useToast } from "@/hooks/use-toast";
import { ArrowLeft, Calendar, Clock, MapPin, Film } from "lucide-react";
import Navbar from "@/components/Navbar";

interface Showtime {
  id: string;
  show_date: string;
  show_time: string;
  available_seats: string[];
  occupied_seats: string[];
  movies: {
    title: string;
    genre: string;
    duration: number;
    price: number;
    poster_url?: string;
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
  }, [movieId, date, user]);

  const fetchShowtimes = async () => {
    if (!movieId) return;

    const query = supabase
      .from("showtimes")
      .select(`
        *,
        movies:movie_id (
          title,
          genre,
          duration,
          price,
          poster_url
        ),
        theaters:theater_id (
          name,
          location
        )
      `)
      .eq("movie_id", movieId);

    if (date) {
      query.eq("show_date", date);
    }

    const { data, error } = await query.order("show_date").order("show_time");

    if (error) {
      toast({
        title: "Error",
        description: "Failed to fetch showtimes",
        variant: "destructive",
      });
    } else {
      setShowtimes(data || []);
      if (data && data.length === 1) {
        setSelectedShowtime(data[0]);
      }
    }
    setLoading(false);
  };

  const handleBooking = async () => {
    if (!selectedShowtime || selectedSeats.length === 0 || !user) return;

    setBooking(true);
    try {
      const totalAmount = selectedSeats.length * selectedShowtime.movies.price;

      // Create booking
      const { data: bookingData, error: bookingError } = await supabase
        .from("bookings")
        .insert([
          {
            user_id: user.id,
            showtime_id: selectedShowtime.id,
            seats: selectedSeats,
            total_amount: totalAmount,
            booking_status: 'confirmed',
            payment_status: 'completed', // In real app, integrate with payment gateway
          },
        ])
        .select()
        .single();

      if (bookingError) throw bookingError;

      // Update showtime seats
      const newOccupiedSeats = [...selectedShowtime.occupied_seats, ...selectedSeats];
      const newAvailableSeats = selectedShowtime.available_seats.filter(
        seat => !selectedSeats.includes(seat)
      );

      const { error: updateError } = await supabase
        .from("showtimes")
        .update({
          occupied_seats: newOccupiedSeats,
          available_seats: newAvailableSeats,
        })
        .eq("id", selectedShowtime.id);

      if (updateError) throw updateError;

      // Send booking confirmation email
      const { data: profileData } = await supabase
        .from("profiles")
        .select("*")
        .eq("id", user.id)
        .single();

      if (profileData) {
        await supabase.functions.invoke('send-booking-confirmation', {
          body: {
            customerEmail: profileData.email,
            customerName: profileData.full_name || profileData.email,
            booking: {
              booking_reference: bookingData.booking_reference,
              total_amount: totalAmount,
              seats: selectedSeats,
              showtimes: selectedShowtime,
            },
          },
        });
      }

      toast({
        title: "Booking Confirmed!",
        description: `Your booking reference is: ${bookingData.booking_reference}`,
      });

      navigate('/my-bookings');
    } catch (error: any) {
      toast({
        title: "Error",
        description: "Failed to create booking",
        variant: "destructive",
      });
    } finally {
      setBooking(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-900">
        <Navbar />
        <div className="pt-20 flex items-center justify-center">
          <div className="text-white">Loading...</div>
        </div>
      </div>
    );
  }

  if (showtimes.length === 0) {
    return (
      <div className="min-h-screen bg-slate-900">
        <Navbar />
        <div className="pt-20 px-4 md:px-8 lg:px-16">
          <Button
            variant="ghost"
            onClick={() => navigate(-1)}
            className="text-white hover:text-red-400 mb-6"
          >
            <ArrowLeft className="w-4 h-4 mr-2" />
            Back
          </Button>
          <div className="text-center text-white">
            <h1 className="text-2xl font-bold mb-4">No showtimes available</h1>
            <p>Please check back later or select a different date.</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-900">
      <Navbar />
      <div className="pt-20 px-4 md:px-8 lg:px-16 pb-8">
        <Button
          variant="ghost"
          onClick={() => navigate(-1)}
          className="text-white hover:text-red-400 mb-6"
        >
          <ArrowLeft className="w-4 h-4 mr-2" />
          Back
        </Button>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Movie Info */}
          <div className="lg:col-span-1">
            <Card className="bg-slate-800 border-slate-700 text-white">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Film className="w-5 h-5" />
                  Movie Details
                </CardTitle>
              </CardHeader>
              <CardContent>
                {showtimes[0] && (
                  <div className="space-y-4">
                    {showtimes[0].movies.poster_url && (
                      <img
                        src={showtimes[0].movies.poster_url}
                        alt={showtimes[0].movies.title}
                        className="w-full h-64 object-cover rounded-lg"
                      />
                    )}
                    <h3 className="text-xl font-bold">{showtimes[0].movies.title}</h3>
                    <div className="space-y-2">
                      <Badge variant="outline">{showtimes[0].movies.genre}</Badge>
                      <p className="text-sm text-gray-300">{showtimes[0].movies.duration} minutes</p>
                      <p className="text-lg font-semibold text-red-400">
                        ${showtimes[0].movies.price} per seat
                      </p>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Showtime Selection */}
            {showtimes.length > 1 && (
              <Card className="bg-slate-800 border-slate-700 text-white mt-6">
                <CardHeader>
                  <CardTitle>Select Showtime</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-3">
                    {showtimes.map((showtime) => (
                      <button
                        key={showtime.id}
                        onClick={() => setSelectedShowtime(showtime)}
                        className={`w-full p-4 rounded-lg border transition-all ${
                          selectedShowtime?.id === showtime.id
                            ? 'border-red-500 bg-red-500/10'
                            : 'border-slate-600 hover:border-slate-500'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <div className="text-left">
                            <div className="flex items-center gap-2 mb-1">
                              <Calendar className="w-4 h-4" />
                              <span>{showtime.show_date}</span>
                            </div>
                            <div className="flex items-center gap-2 mb-1">
                              <Clock className="w-4 h-4" />
                              <span>{showtime.show_time}</span>
                            </div>
                            <div className="flex items-center gap-2">
                              <MapPin className="w-4 h-4" />
                              <span className="text-sm">{showtime.theaters.name}</span>
                            </div>
                          </div>
                          <div className="text-right">
                            <p className="text-sm text-gray-300">
                              {showtime.available_seats.length} seats available
                            </p>
                          </div>
                        </div>
                      </button>
                    ))}
                  </div>
                </CardContent>
              </Card>
            )}
          </div>

          {/* Seat Selection */}
          <div className="lg:col-span-2">
            {selectedShowtime ? (
              <div className="space-y-6">
                <SeatSelector
                  availableSeats={selectedShowtime.available_seats}
                  occupiedSeats={selectedShowtime.occupied_seats}
                  onSeatsChange={setSelectedSeats}
                  ticketPrice={selectedShowtime.movies.price}
                />

                {selectedSeats.length > 0 && (
                  <Card className="bg-slate-800 border-slate-700 text-white">
                    <CardContent className="pt-6">
                      <div className="flex items-center justify-between">
                        <div>
                          <h3 className="text-lg font-semibold mb-2">Ready to book?</h3>
                          <p className="text-gray-300">
                            {selectedSeats.length} seat(s) selected for ${(selectedSeats.length * selectedShowtime.movies.price).toFixed(2)}
                          </p>
                        </div>
                        <Button
                          onClick={handleBooking}
                          disabled={booking}
                          className="bg-red-600 hover:bg-red-700"
                          size="lg"
                        >
                          {booking ? "Processing..." : "Book Now"}
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                )}
              </div>
            ) : (
              <Card className="bg-slate-800 border-slate-700 text-white">
                <CardContent className="pt-6">
                  <p className="text-center text-gray-300">
                    Please select a showtime to view available seats.
                  </p>
                </CardContent>
              </Card>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default SeatSelection;
