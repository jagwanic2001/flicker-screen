
import { useState, useEffect } from "react";
import { useParams, Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Star, Clock, Calendar, Heart, Play } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { format } from "date-fns";
import Navbar from "@/components/Navbar";

interface Movie {
  id: string;
  title: string;
  year: number;
  genres: string[];
  duration: number;
  rating: number;
  image: string;
  description: string;
  price: number;
}

const MovieDetails = () => {
  const { id } = useParams();
  const [selectedDate, setSelectedDate] = useState(format(new Date(), "yyyy-MM-dd"));
  const [movie, setMovie] = useState<Movie | null>(null);
  const [loading, setLoading] = useState(true);
  
  useEffect(() => {
    const fetchMovie = async () => {
      if (!id) return;
      
      try {
        const { data, error } = await supabase
          .from("movies")
          .select("*")
          .eq("id", id)
          .single();

        if (error) throw error;

        setMovie({
          id: data.id,
          title: data.title,
          year: new Date(data.release_date).getFullYear(),
          genres: data.genre.split(", "),
          duration: data.duration,
          rating: data.rating || 0,
          image: data.poster_url || "/placeholder.svg",
          description: data.description || "No description available.",
          price: data.price
        });
      } catch (error) {
        console.error("Error fetching movie:", error);
      } finally {
        setLoading(false);
      }
    };

    fetchMovie();
  }, [id]);

  const dates = [
    { date: format(new Date(), "yyyy-MM-dd"), day: format(new Date(), "dd"), month: format(new Date(), "MMM") },
    { date: format(new Date(Date.now() + 86400000), "yyyy-MM-dd"), day: format(new Date(Date.now() + 86400000), "dd"), month: format(new Date(Date.now() + 86400000), "MMM") },
    { date: format(new Date(Date.now() + 172800000), "yyyy-MM-dd"), day: format(new Date(Date.now() + 172800000), "dd"), month: format(new Date(Date.now() + 172800000), "MMM") }
  ];

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-900 via-purple-900 to-slate-900">
        <Navbar />
        <div className="pt-32 px-8 md:px-16 lg:px-24 pb-16">
          <div className="text-white text-center">Loading...</div>
        </div>
      </div>
    );
  }

  if (!movie) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-900 via-purple-900 to-slate-900">
        <Navbar />
        <div className="pt-32 px-8 md:px-16 lg:px-24 pb-16">
          <div className="text-white text-center">Movie not found.</div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-purple-900 to-slate-900">
      <Navbar />
      
      <div className="pt-32 px-8 md:px-16 lg:px-24 pb-16">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-12">
          {/* Movie Poster */}
          <div className="lg:col-span-1">
            <Card className="bg-slate-800/50 border-slate-700 overflow-hidden">
              <div className="aspect-[3/4] bg-gradient-to-br from-slate-600 to-slate-800 flex items-center justify-center relative">
                <span className="text-slate-400 text-sm">Movie Poster</span>
                <div className="absolute inset-0 bg-black/40 opacity-0 hover:opacity-100 transition-opacity duration-300 flex items-center justify-center">
                  <Button size="lg" className="rounded-full bg-white/20 backdrop-blur-md hover:bg-white/30 text-white border-white/30">
                    <Play className="w-6 h-6 mr-2" />
                    Watch Trailer
                  </Button>
                </div>
              </div>
            </Card>
          </div>

          {/* Movie Info */}
          <div className="lg:col-span-2 space-y-8">
            <div>
              <Badge variant="destructive" className="mb-4 bg-red-600 hover:bg-red-700">
                NOW SHOWING
              </Badge>
              <h1 className="text-4xl md:text-5xl font-bold text-white mb-4">
                {movie.title}
              </h1>
              <div className="flex items-center gap-1 text-yellow-400 mb-6">
                <Star className="w-5 h-5 fill-current" />
                <span className="text-xl font-medium">{movie.rating}</span>
                <span className="text-gray-400 ml-2">User Rating</span>
              </div>
              
              <div className="flex flex-wrap gap-4 text-gray-300 mb-6">
                <div className="flex items-center gap-2">
                  <Clock className="w-4 h-4" />
                  <span>{Math.floor(movie.duration / 60)}h {movie.duration % 60}m</span>
                </div>
                <span>•</span>
                <span>{movie.genres.join(", ")}</span>
                <span>•</span>
                <span>{movie.year}</span>
                <span>•</span>
                <span>${movie.price} per ticket</span>
              </div>
              
              <p className="text-gray-300 text-lg leading-relaxed mb-8">
                {movie.description}
              </p>
              
              <div className="flex gap-4">
                <Link to={`/booking/${movie.id}`}>
                  <Button size="lg" className="bg-red-600 hover:bg-red-700 text-white px-8 rounded-full">
                    Buy Tickets
                  </Button>
                </Link>
                <Button variant="outline" size="lg" className="border-slate-600 text-white hover:bg-slate-700 rounded-full">
                  <Heart className="w-5 h-5 mr-2" />
                  Add to Favorites
                </Button>
              </div>
            </div>

            {/* Booking Section */}
            <Card className="bg-slate-800/30 border-slate-700 p-8">
              <h3 className="text-2xl font-bold text-white mb-6">Choose Date</h3>
              
              <div className="flex gap-4 mb-8">
                <Button variant="outline" size="icon" className="border-slate-600 text-white hover:bg-slate-700">
                  ←
                </Button>
                {dates.map((date) => (
                  <Button
                    key={date.date}
                    variant={selectedDate === date.date ? "default" : "outline"}
                    className={`flex flex-col h-auto py-3 px-4 ${
                      selectedDate === date.date
                        ? "bg-red-600 hover:bg-red-700 text-white"
                        : "border-slate-600 text-white hover:bg-slate-700"
                    }`}
                    onClick={() => setSelectedDate(date.date)}
                  >
                    <span className="text-lg font-bold">{date.day}</span>
                    <span className="text-sm">{date.month}</span>
                  </Button>
                ))}
                <Button variant="outline" size="icon" className="border-slate-600 text-white hover:bg-slate-700">
                  →
                </Button>
              </div>

              <div className="flex justify-end">
                <Link to={`/booking/${movie.id}/${selectedDate}`}>
                  <Button size="lg" className="bg-red-600 hover:bg-red-700 text-white px-8 rounded-full">
                    Book Now
                  </Button>
                </Link>
              </div>
            </Card>
          </div>
        </div>
      </div>
    </div>
  );
};

export default MovieDetails;
