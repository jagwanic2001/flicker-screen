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
        
        console.log("🔍 Fetching showtimes for movie:", movieId, "date:", targetDate);
        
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

        console.log("📊 Raw showtime data:", data);

        const transformedShowtimes = data?.map(showtime => {
          let availableSeats: string[];
          let occupiedSeats: string[];
          
          // Handle available_seats
          if (Array.isArray(showtime.available_seats)) {
            availableSeats = showtime.available_seats as string[];
          } else if (typeof showtime.available_seats === 'string') {
            try {
              availableSeats = JSON.parse(showtime.available_seats);
            } catch (e) {
              console.error('❌ Error parsing available_seats:', e);
              availableSeats = [];
            }
          } else {
            availableSeats = [];
          }
          
          // Handle occupied_seats
          if (Array.isArray(showtime.occupied_seats)) {
            occupiedSeats = showtime.occupied_seats as string[];
          } else if (typeof showtime.occupied_seats === 'string') {
            try {
              occupiedSeats = JSON.parse(showtime.occupied_seats);
            } catch (e) {
              console.error('❌ Error parsing occupied_seats:', e);
              occupiedSeats = [];
            }
          } else {
            occupiedSeats = [];
          }
          
          // Ensure both are arrays
          if (!Array.isArray(availableSeats)) {
            console.warn('⚠️ availableSeats is not an array:', availableSeats);
            availableSeats = [];
          }
          if (!Array.isArray(occupiedSeats)) {
            console.warn('⚠️ occupiedSeats is not an array:', occupiedSeats);
            occupiedSeats = [];
          }

          // Validate seat data by cross-referencing with actual bookings
          const validateSeatData = async () => {
            try {
              const { data: bookings } = await supabase
                .from("bookings")
                .select("seats")
                .eq("showtime_id", showtime.id)
                .eq("booking_status", "confirmed");

              if (bookings && bookings.length > 0) {
                const actualOccupiedSeats: string[] = [];
                bookings.forEach(booking => {
                  let seats: string[];
                  if (Array.isArray(booking.seats)) {
                    seats = booking.seats as string[];
                  } else if (typeof booking.seats === 'string') {
                    try {
                      seats = JSON.parse(booking.seats);
                    } catch (e) {
                      seats = [];
                    }
                  } else {
                    seats = [];
                  }
                  actualOccupiedSeats.push(...seats);
                });

                const uniqueActualOccupied = [...new Set(actualOccupiedSeats)];
                
                // If there's a mismatch, log it for debugging
                if (JSON.stringify(occupiedSeats.sort()) !== JSON.stringify(uniqueActualOccupied.sort())) {
                  console.warn(`⚠️ Seat data mismatch for showtime ${showtime.id}:`, {
                    storedOccupied: occupiedSeats,
                    actualOccupied: uniqueActualOccupied,
                    difference: uniqueActualOccupied.filter(seat => !occupiedSeats.includes(seat))
                  });
                }
              }
            } catch (error) {
              console.error('❌ Error validating seat data:', error);
            }
          };

          // Run validation in background
          validateSeatData();
          
          console.log(`🎬 Showtime ${showtime.id} (${showtime.show_time}):`, {
            available: availableSeats.length,
            occupied: occupiedSeats.length,
            occupiedSeats: occupiedSeats,
            availableSeats: availableSeats.slice(0, 10) // Show first 10 for debugging
          });
          
          return {
            ...showtime,
            available_seats: availableSeats,
            occupied_seats: occupiedSeats
          };
        }) as Showtime[];

        console.log("🔄 Transformed showtimes:", transformedShowtimes);

        setShowtimes(transformedShowtimes || []);
        if (transformedShowtimes && transformedShowtimes.length > 0) {
          const currentShowtimeId = selectedShowtime?.id;
          const updatedShowtime = transformedShowtimes.find(st => st.id === currentShowtimeId);
          
          if (updatedShowtime) {
            console.log("✅ Updating existing showtime:", updatedShowtime.id);
            setSelectedShowtime(updatedShowtime);
          } else {
            console.log("🆕 Setting first showtime:", transformedShowtimes[0].id);
            setSelectedShowtime(transformedShowtimes[0]);
          }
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

    // Set up real-time subscription for seat updates with improved error handling
    let subscriptionChannel: any = null;
    let fallbackInterval: NodeJS.Timeout | null = null;
    let periodicRefreshInterval: NodeJS.Timeout | null = null;

    const setupRealTimeSubscription = () => {
      console.log('📡 Setting up real-time subscription...');
      
      // Clean up any existing subscription
      if (subscriptionChannel) {
        supabase.removeChannel(subscriptionChannel);
      }

      subscriptionChannel = supabase
        .channel(`seat-updates-${movieId}-${format(selectedDate, 'yyyy-MM-dd')}`)
        .on(
          'postgres_changes',
          {
            event: 'UPDATE',
            schema: 'public',
            table: 'showtimes',
            filter: `movie_id=eq.${movieId}`
          },
          (payload) => {
            console.log('🔄 Seat update received:', payload);
            console.log('📊 Payload new record:', payload.new);
            console.log('📊 Payload old record:', payload.old);
            
            // Check if this update affects our current showtime
            const updatedShowtimeId = payload.new?.id;
            if (selectedShowtime && updatedShowtimeId === selectedShowtime.id) {
              console.log('🎯 Update affects current showtime, refreshing...');
              toast({
                title: "Real-time Update",
                description: "Seat availability has changed. Refreshing data...",
              });
              
              // Refresh the showtime data when seats are updated
              fetchData();
            } else {
              console.log('ℹ️ Update for different showtime, ignoring...');
            }
          }
        )
        .on(
          'postgres_changes',
          {
            event: 'INSERT',
            schema: 'public',
            table: 'bookings',
            filter: `showtime_id=eq.${selectedShowtime?.id}`
          },
          (payload) => {
            console.log('📝 New booking created:', payload);
            // Refresh data when a new booking is created for this showtime
            if (selectedShowtime) {
              fetchData();
            }
          }
        )
        .on(
          'postgres_changes',
          {
            event: 'UPDATE',
            schema: 'public',
            table: 'bookings',
            filter: `showtime_id=eq.${selectedShowtime?.id}`
          },
          (payload) => {
            console.log('📝 Booking updated:', payload);
            // Refresh data when a booking is updated for this showtime
            if (selectedShowtime) {
              fetchData();
            }
          }
        )
        .subscribe((status) => {
          console.log('📡 Real-time subscription status:', status);
          if (status === 'SUBSCRIBED') {
            console.log('✅ Real-time subscription active');
            // Clear fallback interval if subscription is successful
            if (fallbackInterval) {
              clearInterval(fallbackInterval);
              fallbackInterval = null;
            }
          } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
            console.error('❌ Real-time subscription error:', status);
            // Set up fallback refresh every 10 seconds if subscription fails
            if (!fallbackInterval) {
              fallbackInterval = setInterval(() => {
                console.log('🔄 Fallback: refreshing data due to subscription failure');
                fetchData();
              }, 10000);
            }
            // Try to reconnect after 5 seconds
            setTimeout(() => {
              console.log('🔄 Attempting to reconnect real-time subscription...');
              setupRealTimeSubscription();
            }, 5000);
          }
        });

      return subscriptionChannel;
    };

    // Set up the subscription
    const channel = setupRealTimeSubscription();

    // Set up a more frequent periodic refresh as backup (every 20 seconds)
    periodicRefreshInterval = setInterval(() => {
      console.log('🔄 Periodic refresh: updating seat data');
      fetchData();
    }, 20000);

    // Also set up an immediate refresh after 3 seconds to ensure data is loaded
    const immediateRefresh = setTimeout(() => {
      console.log('🔄 Immediate refresh: ensuring data is loaded');
      fetchData();
    }, 3000);

    // Set up a connection health check every 10 seconds
    const healthCheckInterval = setInterval(() => {
      if (subscriptionChannel && subscriptionChannel.subscribe) {
        const status = subscriptionChannel.subscribe((status) => {
          if (status === 'TIMED_OUT' || status === 'CHANNEL_ERROR') {
            console.log('🔄 Health check: reconnecting subscription...');
            setupRealTimeSubscription();
          }
        });
      }
    }, 10000);

    return () => {
      console.log('🔌 Cleaning up real-time subscription and intervals');
      if (subscriptionChannel) {
        supabase.removeChannel(subscriptionChannel);
      }
      if (fallbackInterval) {
        clearInterval(fallbackInterval);
      }
      if (periodicRefreshInterval) {
        clearInterval(periodicRefreshInterval);
      }
      if (healthCheckInterval) {
        clearInterval(healthCheckInterval);
      }
      clearTimeout(immediateRefresh);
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

  // Function to manually sync seat data with bookings
  const syncSeatData = async () => {
    if (!selectedShowtime) return;
    
    setLoading(true);
    try {
      console.log('🔄 Manually syncing seat data...');
      
      // Get all confirmed bookings for this showtime
      const { data: bookings, error: bookingsError } = await supabase
        .from("bookings")
        .select("seats")
        .eq("showtime_id", selectedShowtime.id)
        .eq("booking_status", "confirmed");

      if (bookingsError) {
        console.error('❌ Error fetching bookings:', bookingsError);
        return;
      }

      console.log('📝 Found bookings:', bookings);

      // Collect all occupied seats from bookings
      const allOccupiedSeats: string[] = [];
      bookings.forEach(booking => {
        let seats: string[];
        if (Array.isArray(booking.seats)) {
          seats = booking.seats as string[];
        } else if (typeof booking.seats === 'string') {
          try {
            seats = JSON.parse(booking.seats);
          } catch (e) {
            console.error('❌ Error parsing booking seats:', e);
            seats = [];
          }
        } else {
          seats = [];
        }
        allOccupiedSeats.push(...seats);
      });

      console.log('🪑 All occupied seats from bookings:', allOccupiedSeats);

      // Get all possible seats for this theater
      const allPossibleSeats = selectedShowtime.available_seats.concat(selectedShowtime.occupied_seats);
      console.log('🎬 All possible seats:', allPossibleSeats);

      // Calculate correct available and occupied seats
      const correctOccupiedSeats = allOccupiedSeats;
      const correctAvailableSeats = allPossibleSeats.filter(seat => !correctOccupiedSeats.includes(seat));

      console.log('✅ Correct seat distribution:', {
        available: correctAvailableSeats.length,
        occupied: correctOccupiedSeats.length,
        occupiedSeats: correctOccupiedSeats
      });

      // Update the showtime with correct seat data using explicit column selection
      const { error: updateError } = await supabase
        .from("showtimes")
        .update({
          available_seats: correctAvailableSeats,
          occupied_seats: correctOccupiedSeats
        })
        .eq("id", selectedShowtime.id)
        .select("id, available_seats, occupied_seats");

      if (updateError) {
        console.error('❌ Error updating showtime:', updateError);
        toast({
          title: "Sync Failed",
          description: "Failed to sync seat data with bookings.",
          variant: "destructive",
        });
      } else {
        console.log('✅ Seat data synced successfully');
        toast({
          title: "Seat Data Synced",
          description: "Seat availability has been updated based on actual bookings.",
        });
        
        // Refresh the data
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

        const transformedShowtimes = data?.map(showtime => {
          let availableSeats: string[];
          let occupiedSeats: string[];
          
          // Handle available_seats
          if (Array.isArray(showtime.available_seats)) {
            availableSeats = showtime.available_seats as string[];
          } else if (typeof showtime.available_seats === 'string') {
            try {
              availableSeats = JSON.parse(showtime.available_seats);
            } catch (e) {
              console.error('❌ Error parsing available_seats:', e);
              availableSeats = [];
            }
          } else {
            availableSeats = [];
          }
          
          // Handle occupied_seats
          if (Array.isArray(showtime.occupied_seats)) {
            occupiedSeats = showtime.occupied_seats as string[];
          } else if (typeof showtime.occupied_seats === 'string') {
            try {
              occupiedSeats = JSON.parse(showtime.occupied_seats);
            } catch (e) {
              console.error('❌ Error parsing occupied_seats:', e);
              occupiedSeats = [];
            }
          } else {
            occupiedSeats = [];
          }
          
          // Ensure both are arrays
          if (!Array.isArray(availableSeats)) {
            console.warn('⚠️ availableSeats is not an array:', availableSeats);
            availableSeats = [];
          }
          if (!Array.isArray(occupiedSeats)) {
            console.warn('⚠️ occupiedSeats is not an array:', occupiedSeats);
            occupiedSeats = [];
          }
          
          return {
            ...showtime,
            available_seats: availableSeats,
            occupied_seats: occupiedSeats
          };
        }) as Showtime[];

        setShowtimes(transformedShowtimes || []);
        if (transformedShowtimes && transformedShowtimes.length > 0) {
          const updatedShowtime = transformedShowtimes.find(st => st.id === selectedShowtime.id);
          if (updatedShowtime) {
            setSelectedShowtime(updatedShowtime);
          }
        }
      }
    } catch (error) {
      console.error('❌ Error in syncSeatData:', error);
      toast({
        title: "Sync Failed",
        description: "An error occurred while syncing seat data.",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  // Function to fix all seat data for all showtimes
  const fixAllSeats = async () => {
    setLoading(true);
    try {
      console.log('🔧 Fixing all seat data...');
      
      // Get all showtimes for today
      const { data: showtimes, error: showtimesError } = await supabase
        .from("showtimes")
        .select(`
          *,
          movies (title),
          theaters (name)
        `)
        .eq("show_date", "2025-06-15");

      if (showtimesError) {
        console.error('❌ Error fetching showtimes:', showtimesError);
        return;
      }

      console.log('📊 Found showtimes:', showtimes.length);

      // Process each showtime
      for (const showtime of showtimes) {
        console.log(`🎬 Processing showtime: ${showtime.movies.title} at ${showtime.show_time}`);
        
        // Get all confirmed bookings for this showtime
        const { data: bookings, error: bookingsError } = await supabase
          .from("bookings")
          .select("seats")
          .eq("showtime_id", showtime.id)
          .eq("booking_status", "confirmed");

        if (bookingsError) {
          console.error('❌ Error fetching bookings:', bookingsError);
          continue;
        }

        console.log(`📝 Found ${bookings.length} bookings for this showtime`);

        // Collect all occupied seats from bookings
        const allOccupiedSeats = [];
        bookings.forEach(booking => {
          let seats = [];
          if (Array.isArray(booking.seats)) {
            seats = booking.seats;
          } else if (typeof booking.seats === 'string') {
            try {
              seats = JSON.parse(booking.seats);
            } catch (e) {
              console.error('❌ Error parsing seats:', e);
              seats = [];
            }
          }
          allOccupiedSeats.push(...seats);
        });

        console.log(`🪑 Occupied seats from bookings:`, allOccupiedSeats);

        // Get all possible seats (combine available and occupied)
        const allPossibleSeats = [
          ...(Array.isArray(showtime.available_seats) ? showtime.available_seats : []),
          ...(Array.isArray(showtime.occupied_seats) ? showtime.occupied_seats : [])
        ];

        // If no possible seats found, use default seat configuration
        if (allPossibleSeats.length === 0) {
          const rows = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J'];
          const seatsPerRow = 9;
          for (const row of rows) {
            for (let i = 1; i <= seatsPerRow; i++) {
              allPossibleSeats.push(`${row}${i}`);
            }
          }
        }

        // Calculate correct available and occupied seats
        const correctOccupiedSeats = [...new Set(allOccupiedSeats)]; // Remove duplicates
        const correctAvailableSeats = allPossibleSeats.filter(seat => !correctOccupiedSeats.includes(seat));

        console.log(`✅ Correct distribution for ${showtime.movies.title}:`, {
          available: correctAvailableSeats.length,
          occupied: correctOccupiedSeats.length,
          occupiedSeats: correctOccupiedSeats
        });

        // Update the showtime
        const { error: updateError } = await supabase
          .from("showtimes")
          .update({
            available_seats: correctAvailableSeats,
            occupied_seats: correctOccupiedSeats
          })
          .eq("id", showtime.id);

        if (updateError) {
          console.error(`❌ Error updating showtime ${showtime.id}:`, updateError);
        } else {
          console.log(`✅ Successfully updated showtime ${showtime.id}`);
        }
      }

      console.log('🎉 All seat data fixed!');
      toast({
        title: "Seat Data Fixed",
        description: "All seat availability has been corrected based on actual bookings.",
      });
      
      // Refresh the current data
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

      const transformedShowtimes = data?.map(showtime => {
        let availableSeats: string[];
        let occupiedSeats: string[];
        
        // Handle available_seats
        if (Array.isArray(showtime.available_seats)) {
          availableSeats = showtime.available_seats as string[];
        } else if (typeof showtime.available_seats === 'string') {
          try {
            availableSeats = JSON.parse(showtime.available_seats);
          } catch (e) {
            console.error('❌ Error parsing available_seats:', e);
            availableSeats = [];
          }
        } else {
          availableSeats = [];
        }
        
        // Handle occupied_seats
        if (Array.isArray(showtime.occupied_seats)) {
          occupiedSeats = showtime.occupied_seats as string[];
        } else if (typeof showtime.occupied_seats === 'string') {
          try {
            occupiedSeats = JSON.parse(showtime.occupied_seats);
          } catch (e) {
            console.error('❌ Error parsing occupied_seats:', e);
            occupiedSeats = [];
          }
        } else {
          occupiedSeats = [];
        }
        
        // Ensure both are arrays
        if (!Array.isArray(availableSeats)) {
          console.warn('⚠️ availableSeats is not an array:', availableSeats);
          availableSeats = [];
        }
        if (!Array.isArray(occupiedSeats)) {
          console.warn('⚠️ occupiedSeats is not an array:', occupiedSeats);
          occupiedSeats = [];
        }
        
        return {
          ...showtime,
          available_seats: availableSeats,
          occupied_seats: occupiedSeats
        };
      }) as Showtime[];

      setShowtimes(transformedShowtimes || []);
      if (transformedShowtimes && transformedShowtimes.length > 0) {
        const updatedShowtime = transformedShowtimes.find(st => st.id === selectedShowtime?.id);
        if (updatedShowtime) {
          setSelectedShowtime(updatedShowtime);
        }
      }
      
    } catch (error) {
      console.error('❌ Error in fixAllSeats:', error);
      toast({
        title: "Fix Failed",
        description: "An error occurred while fixing seat data.",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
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
              {/* Always show 14:30, 18:00, 20:00 as time slots for all days */}
              <Card className="bg-slate-800/50 border-slate-700 mb-6">
                <CardHeader>
                  <CardTitle className="text-white">Select Showtime</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="flex gap-2 flex-wrap">
                    {["14:30", "18:00", "20:00"].map((slot) => {
                      // Find a showtime for this slot (with or without seconds)
                      const showtime = showtimes.find(st => {
                        const t = st.show_time.trim();
                        return t === slot || t === slot + ":00";
                      });
                      return (
                        <Button
                          key={slot}
                          variant={showtime && selectedShowtime && selectedShowtime.id === showtime.id ? "default" : "outline"}
                          onClick={() => {
                            if (showtime) {
                              setSelectedShowtime(showtime);
                              setSelectedSeats([]);
                            }
                          }}
                          className={`${showtime && selectedShowtime && selectedShowtime.id === showtime.id ? 'bg-red-600 hover:bg-red-700' : 'bg-slate-700 hover:bg-slate-600'} border-slate-600 text-white`}
                          disabled={!showtime}
                        >
                          {slot} {showtime ? '' : '(Unavailable)'}
                        </Button>
                      );
                    })}
                  </div>
                </CardContent>
              </Card>

              <Card className="bg-slate-800/50 border-slate-700">
                <CardHeader>
                  <div className="flex justify-between items-center">
                    <CardTitle className="text-white">Select Your Seats for {selectedShowtime.show_time}</CardTitle>
                    <div className="flex gap-2">
                      <Button
                        onClick={syncSeatData}
                        className="bg-green-600 hover:bg-green-700 text-white"
                        size="sm"
                        disabled={loading}
                      >
                        🔄 Sync Seats
                      </Button>
                      <Button
                        onClick={() => {
                          setLoading(true);
                          // Force refresh the data
                          const refreshData = async () => {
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
                                const updatedShowtime = transformedShowtimes.find(st => st.id === selectedShowtime.id);
                                if (updatedShowtime) {
                                  setSelectedShowtime(updatedShowtime);
                                }
                              }
                            } catch (error) {
                              console.error("Error refreshing data:", error);
                            } finally {
                              setLoading(false);
                            }
                          };
                          refreshData();
                        }}
                        className="bg-blue-600 hover:bg-blue-700 text-white"
                        size="sm"
                        disabled={loading}
                      >
                        🔄 Refresh Seats
                      </Button>
                      <Button
                        onClick={fixAllSeats}
                        className="bg-purple-600 hover:bg-purple-700 text-white"
                        size="sm"
                        disabled={loading}
                      >
                        🔧 Fix All Seats
                      </Button>
                    </div>
                  </div>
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
