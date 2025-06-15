import { useState, useEffect } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/use-toast";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { SeatSelector } from "@/components/booking/SeatSelector";
import Navbar from "@/components/Navbar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import { Calendar as CalendarIcon } from "lucide-react";
import { format } from "date-fns";

interface Movie {
  id: string;
  title: string;
  genre: string;
  duration: number;
  price: number;
  poster_url: string | null;
}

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
  const { movieId, date: dateParam } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { toast } = useToast();
  
  const [movie, setMovie] = useState<Movie | null>(null);
  const [selectedDate, setSelectedDate] = useState<Date>(
    dateParam ? new Date(dateParam) : new Date()
  );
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

    const fetchData = async () => {
      setLoading(true);
      setShowtimes([]);
      setSelectedShowtime(null);

      if (!movieId) {
        console.error("No movie ID provided");
        toast({
          title: "Invalid Movie ID",
          description: "Could not fetch data. No movie ID provided.",
          variant: "destructive",
        });
        setMovie(null);
        setLoading(false);
        return;
      }

      // Check if movieId is a valid UUID
      const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
      if (!uuidRegex.test(movieId)) {
        console.error("Invalid movie ID format:", movieId);
        toast({
          title: "Invalid Movie ID",
          description: "The movie ID format is not valid. Please select a movie from the movies page.",
          variant: "destructive",
        });
        setMovie(null);
        setLoading(false);
        return;
      }
      
      // Fetch movie data if not already loaded or if different movie
      if (!movie || movie.id !== movieId) {
        const { data: movieData, error: movieError } = await supabase
          .from("movies")
          .select('*')
          .eq('id', movieId)
          .single();
        
        if (movieError) {
          console.error("Error fetching movie data:", movieError);
          toast({
            title: "Error",
            description: "Failed to fetch movie details.",
            variant: "destructive",
          });
          setMovie(null);
          setLoading(false);
          return;
        }
        setMovie(movieData as Movie);
      }

      try {
        const targetDate = format(selectedDate, 'yyyy-MM-dd');
        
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
        } else {
          setSelectedShowtime(null);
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

    fetchData();

    // Set up real-time subscription for seat updates
    const channel = supabase
      .channel('seat-updates')
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'showtimes'
        },
        (payload) => {
          console.log('Seat update received:', payload);
          // Refresh the showtime data when seats are updated
          fetchData();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [movieId, selectedDate, user, navigate, toast]);

  const handleBooking = async () => {
    if (!selectedShowtime || selectedSeats.length === 0 || !user) return;

    setBooking(true);
    try {
      const totalAmount = selectedSeats.length * selectedShowtime.movies.price;
      
      // First, optimistically update the seats to prevent double booking
      const updatedAvailableSeats = selectedShowtime.available_seats.filter(
        seat => !selectedSeats.includes(seat)
      );
      const updatedOccupiedSeats = [...selectedShowtime.occupied_seats, ...selectedSeats];

      // Update showtime availability immediately
      const { error: seatUpdateError } = await supabase
        .from("showtimes")
        .update({
          available_seats: updatedAvailableSeats,
          occupied_seats: updatedOccupiedSeats
        })
        .eq("id", selectedShowtime.id);

      if (seatUpdateError) {
        throw new Error("Failed to reserve seats. They might already be taken.");
      }

      // Create the booking
      const { data: bookingData, error: bookingError } = await supabase
        .from("bookings")
        .insert({
          user_id: user.id,
          showtime_id: selectedShowtime.id,
          seats: selectedSeats,
          total_amount: totalAmount,
          booking_status: 'confirmed',
          payment_status: 'completed'
        } as any)
        .select()
        .single();

      if (bookingError) {
        // If booking fails, rollback the seat reservation
        await supabase
          .from("showtimes")
          .update({
            available_seats: selectedShowtime.available_seats,
            occupied_seats: selectedShowtime.occupied_seats
          })
          .eq("id", selectedShowtime.id);
        
        throw bookingError;
      }

      console.log("Booking created successfully:", bookingData);

      // Send booking confirmation email
      try {
        const { data: confirmationData, error: confirmationError } = await supabase.functions.invoke('send-booking-confirmation', {
          body: { bookingId: bookingData.id }
        });

        if (confirmationError) {
          console.error("Booking confirmation email error:", confirmationError);
        } else {
          console.log("Booking confirmation email sent:", confirmationData);
        }
      } catch (emailError) {
        console.error("Failed to send booking confirmation:", emailError);
      }

      // Send e-ticket email
      try {
        const { data: ticketData, error: ticketError } = await supabase.functions.invoke('send-ticket-email', {
          body: { bookingId: bookingData.id }
        });

        if (ticketError) {
          console.error("E-ticket email error:", ticketError);
          toast({
            title: "Booking Confirmed!",
            description: `Successfully booked ${selectedSeats.length} seat(s). Confirmation email sent, but there was an issue with the e-ticket email.`,
          });
        } else {
          console.log("E-ticket email sent successfully:", ticketData);
          toast({
            title: "Booking Confirmed!",
            description: `Successfully booked ${selectedSeats.length} seat(s). Confirmation and e-ticket emails sent!`,
          });
        }
      } catch (emailError) {
        console.error("Failed to send e-ticket email:", emailError);
        toast({
          title: "Booking Confirmed!",
          description: `Successfully booked ${selectedSeats.length} seat(s). Confirmation email sent, but there was an issue with the e-ticket email.`,
        });
      }

      navigate('/my-bookings');
    } catch (error: any) {
      console.error("Error creating booking:", error);
      toast({
        title: "Booking Failed",
        description: error.message || "Failed to create booking. Please try again.",
        variant: "destructive",
      });
    } finally {
      setBooking(false);
    }
  };

  const handleDateChange = (date: Date | undefined) => {
    if (date) {
      setSelectedDate(date);
      setSelectedSeats([]); // Clear selected seats when date changes
      navigate(`/booking/${movieId}/${format(date, "yyyy-MM-dd")}`, { replace: true });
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

  if (!movie && !loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900">
        <Navbar />
        <div className="pt-20 px-8 md:px-16 lg:px-24">
          <div className="text-white text-center">
            <h2 className="text-2xl font-bold mb-4">Movie Not Found</h2>
            <p className="mb-6">The movie you're looking for could not be found. Please select a movie from our collection.</p>
            <Link to="/movies">
              <Button className="bg-red-600 hover:bg-red-700">
                Browse Movies
              </Button>
            </Link>
          </div>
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
              {movie && (
                <CardTitle className="text-white text-2xl mb-4">
                  {movie.title}
                </CardTitle>
              )}
              <div className="flex flex-col md:flex-row gap-4 items-start md:items-center">
                <Popover>
                  <PopoverTrigger asChild>
                    <Button variant={"outline"} className="w-full md:w-[280px] justify-start text-left font-normal bg-slate-700 border-slate-600 text-white hover:bg-slate-600">
                      <CalendarIcon className="mr-2 h-4 w-4" />
                      {selectedDate ? format(selectedDate, "PPP") : <span>Pick a date</span>}
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-auto p-0 bg-slate-800 border-slate-700 text-white" align="start">
                    <Calendar
                      mode="single"
                      selected={selectedDate}
                      onSelect={handleDateChange}
                      initialFocus
                      className="p-3 pointer-events-auto [&_button]:text-white [&_button:hover]:bg-slate-700 [&_[aria-selected]]:bg-red-600 [&_[aria-selected]:hover]:bg-red-700"
                      disabled={(date) => date < new Date(new Date().setHours(0, 0, 0, 0))}
                    />
                  </PopoverContent>
                </Popover>
              </div>
            </CardHeader>
            {selectedShowtime && (
              <CardContent>
                <div className="text-slate-300">
                  <p>{selectedShowtime.theaters.name} - {selectedShowtime.theaters.location}</p>
                  <p>Price: ${selectedShowtime.movies.price} per seat</p>
                </div>
              </CardContent>
            )}
          </Card>

          {!loading && showtimes.length === 0 && (
             <Card className="bg-slate-800/50 border-slate-700 mb-6">
               <CardContent className="pt-6">
                 <p className="text-white text-center">No showtimes available for the selected date.</p>
               </CardContent>
             </Card>
          )}

          {showtimes.length > 0 && selectedShowtime && (
            <>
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
                          className={`${selectedShowtime.id === showtime.id ? 'bg-red-600 hover:bg-red-700' : 'bg-slate-700 hover:bg-slate-600'} border-slate-600 text-white`}
                        >
                          {showtime.show_time}
                        </Button>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              )}

              <Card className="bg-slate-800/50 border-slate-700">
                <CardHeader>
                  <CardTitle className="text-white">Select Your Seats for {selectedShowtime.show_time}</CardTitle>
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
            </>
          )}
        </div>
      </div>
    </div>
  );
};

export default SeatSelection;
