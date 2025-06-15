
import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Star, Clock, Calendar } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import Navbar from "@/components/Navbar";

interface Movie {
  id: string;
  title: string;
  genre: string;
  duration: number;
  rating: number;
  release_date: string;
  poster_url: string;
  price: number;
  status: string;
  description: string;
}

const Movies = () => {
  const [selectedGenre, setSelectedGenre] = useState("All");
  const [movies, setMovies] = useState<Movie[]>([]);
  const [loading, setLoading] = useState(true);
  const { toast } = useToast();

  const fetchMovies = async () => {
    try {
      const { data, error } = await supabase
        .from("movies")
        .select("*")
        .order("release_date", { ascending: false });

      if (error) throw error;
      setMovies(data || []);
    } catch (error) {
      console.error("Error fetching movies:", error);
      toast({
        title: "Error",
        description: "Failed to fetch movies",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchMovies();
  }, []);

  const genres = ["All", ...Array.from(new Set(movies.map(movie => movie.genre)))];

  const filteredMovies = selectedGenre === "All" 
    ? movies 
    : movies.filter(movie => movie.genre === selectedGenre);

  const formatDuration = (minutes: number) => {
    const hours = Math.floor(minutes / 60);
    const mins = minutes % 60;
    return `${hours}h ${mins}m`;
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-900 via-purple-900 to-slate-900">
        <Navbar />
        <div className="pt-32 flex items-center justify-center">
          <div className="text-white">Loading movies...</div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-purple-900 to-slate-900">
      <Navbar />
      
      <div className="pt-32 px-8 md:px-16 lg:px-24 pb-16">
        {/* Header */}
        <div className="mb-12">
          <h1 className="text-4xl font-bold text-white mb-4">Now Showing</h1>
          <p className="text-gray-400 text-lg">Discover the latest movies in theaters</p>
        </div>

        {/* Genre Filter */}
        <div className="flex flex-wrap gap-3 mb-12">
          {genres.map((genre) => (
            <Button
              key={genre}
              variant={selectedGenre === genre ? "default" : "outline"}
              onClick={() => setSelectedGenre(genre)}
              className={`rounded-full px-6 ${
                selectedGenre === genre
                  ? "bg-red-600 hover:bg-red-700 text-white"
                  : "border-slate-600 text-gray-300 hover:bg-slate-700"
              }`}
            >
              {genre}
            </Button>
          ))}
        </div>

        {/* Movies Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-8">
          {filteredMovies.map((movie) => (
            <Card key={movie.id} className="bg-slate-800/50 border-slate-700 hover:bg-slate-700/50 transition-all duration-300 group">
              <CardContent className="p-0">
                <div className="relative overflow-hidden rounded-t-lg">
                  <img 
                    src={movie.poster_url || '/placeholder.svg'} 
                    alt={movie.title}
                    className="w-full h-80 object-cover group-hover:scale-105 transition-transform duration-300"
                  />
                  <div className="absolute top-4 left-4">
                    <Badge className={`${
                      movie.status === 'now_showing' ? 'bg-green-600' : 'bg-blue-600'
                    } text-white`}>
                      {movie.status === 'now_showing' ? 'Now Showing' : 'Coming Soon'}
                    </Badge>
                  </div>
                  <div className="absolute top-4 right-4">
                    <div className="flex items-center gap-1 bg-black/70 px-2 py-1 rounded-full">
                      <Star className="w-4 h-4 text-yellow-400 fill-current" />
                      <span className="text-white text-sm">{movie.rating}</span>
                    </div>
                  </div>
                </div>
                
                <div className="p-6">
                  <h3 className="text-xl font-bold text-white mb-2 group-hover:text-red-400 transition-colors">
                    {movie.title}
                  </h3>
                  
                  <p className="text-gray-400 text-sm mb-4 line-clamp-2">
                    {movie.description}
                  </p>
                  
                  <div className="flex items-center gap-4 text-sm text-gray-300 mb-4">
                    <div className="flex items-center gap-1">
                      <Clock className="w-4 h-4" />
                      <span>{formatDuration(movie.duration)}</span>
                    </div>
                    <Badge variant="outline" className="border-slate-600 text-gray-300">
                      {movie.genre}
                    </Badge>
                  </div>
                  
                  <div className="flex items-center justify-between">
                    <div className="text-2xl font-bold text-red-400">
                      ${movie.price}
                    </div>
                    {movie.status === 'now_showing' ? (
                      <Link to={`/movie/${movie.id}`}>
                        <Button className="bg-red-600 hover:bg-red-700 text-white rounded-full px-6">
                          Book Now
                        </Button>
                      </Link>
                    ) : (
                      <Button disabled className="bg-gray-600 text-gray-300 rounded-full px-6">
                        Coming Soon
                      </Button>
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>

        {filteredMovies.length === 0 && (
          <div className="text-center py-16">
            <h3 className="text-xl font-semibold text-white mb-2">No movies found</h3>
            <p className="text-gray-400">Try selecting a different genre.</p>
          </div>
        )}
      </div>
    </div>
  );
};

export default Movies;
