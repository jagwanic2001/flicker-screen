import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Star, Search, Filter } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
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

const Movies = () => {
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedGenre, setSelectedGenre] = useState("All");
  const [movies, setMovies] = useState<Movie[]>([]);
  const [loading, setLoading] = useState(true);

  // Movie images for different genres
  const getMovieImage = (genre: string, index: number) => {
    const images = [
      "https://images.unsplash.com/photo-1489599511726-26c2e7b0ceac?w=400&h=600&fit=crop", // Movie theater
      "https://images.unsplash.com/photo-1440404653325-ab127d49abc1?w=400&h=600&fit=crop", // Action scene
      "https://images.unsplash.com/photo-1518676590629-3dcbd9c5a5c9?w=400&h=600&fit=crop", // Sci-fi scene
      "https://images.unsplash.com/photo-1485846234645-a62644f84728?w=400&h=600&fit=crop", // Drama scene
      "https://images.unsplash.com/photo-1506905925346-21bda4d32df4?w=400&h=600&fit=crop", // Adventure scene
    ];
    return images[index % images.length];
  };

  useEffect(() => {
    const fetchMovies = async () => {
      try {
        const { data, error } = await supabase
          .from("movies")
          .select("*")
          .eq("status", "now_showing");

        if (error) throw error;

        const transformedMovies = data?.map((movie, index) => ({
          id: movie.id,
          title: movie.title,
          year: new Date(movie.release_date).getFullYear(),
          genres: movie.genre.split(", "),
          duration: movie.duration,
          rating: movie.rating || 0,
          image: getMovieImage(movie.genre, index),
          description: movie.description || "No description available.",
          price: movie.price
        })) || [];

        setMovies(transformedMovies);
      } catch (error) {
        console.error("Error fetching movies:", error);
      } finally {
        setLoading(false);
      }
    };

    fetchMovies();
  }, []);

  const genres = ["All", "Action", "Adventure", "Comedy", "Crime", "Family", "Sci-Fi", "Thriller", "Animation"];

  const filteredMovies = movies.filter(movie => {
    const matchesSearch = movie.title.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesGenre = selectedGenre === "All" || movie.genres.some(genre => genre.includes(selectedGenre));
    return matchesSearch && matchesGenre;
  });

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-900 via-purple-900 to-slate-900">
        <Navbar />
        <div className="pt-32 px-8 md:px-16 lg:px-24 pb-16">
          <div className="text-white text-center">Loading movies...</div>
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
          <h1 className="text-4xl md:text-5xl font-bold text-white mb-4">All Movies</h1>
          <p className="text-gray-400 text-lg">Discover and book tickets for the latest movies</p>
        </div>

        {/* Search and Filter */}
        <div className="mb-8 space-y-4 md:space-y-0 md:flex md:items-center md:gap-6">
          <div className="relative flex-1 max-w-md">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />
            <Input
              placeholder="Search movies..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-10 bg-slate-800/50 border-slate-700 text-white placeholder:text-gray-400"
            />
          </div>
          
          <div className="flex gap-2 flex-wrap">
            {genres.map((genre) => (
              <Button
                key={genre}
                variant={selectedGenre === genre ? "default" : "outline"}
                size="sm"
                onClick={() => setSelectedGenre(genre)}
                className={`rounded-full ${
                  selectedGenre === genre
                    ? "bg-red-600 hover:bg-red-700 text-white"
                    : "border-slate-600 text-gray-300 hover:bg-slate-700"
                }`}
              >
                {genre}
              </Button>
            ))}
          </div>
        </div>

        {/* Movies Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-8">
          {filteredMovies.map((movie) => (
            <Card key={movie.id} className="bg-slate-800/50 border-slate-700 hover:bg-slate-700/50 transition-all duration-300 hover:scale-105 overflow-hidden group">
              <div className="relative">
                <div className="aspect-[3/4] overflow-hidden">
                  <img 
                    src={movie.image} 
                    alt={movie.title}
                    className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-110"
                  />
                </div>
                <div className="absolute inset-0 bg-black/0 group-hover:bg-black/20 transition-all duration-300"></div>
                <div className="absolute top-4 right-4">
                  <Badge className="bg-black/70 text-white">
                    {movie.year}
                  </Badge>
                </div>
              </div>
              
              <CardContent className="p-6">
                <h3 className="text-white font-semibold text-lg mb-2 truncate">
                  {movie.title}
                </h3>
                
                <div className="flex flex-wrap gap-1 mb-3">
                  {movie.genres.slice(0, 2).map((genre) => (
                    <Badge key={genre} variant="secondary" className="text-xs bg-slate-700 text-gray-300">
                      {genre}
                    </Badge>
                  ))}
                </div>
                
                <p className="text-gray-400 text-sm mb-3 line-clamp-2">
                  {movie.description}
                </p>
                
                <p className="text-gray-400 text-sm mb-4">
                  {Math.floor(movie.duration / 60)}h {movie.duration % 60}m
                </p>
                
                <div className="flex justify-between items-center">
                  <Link to={`/booking/${movie.id}`}>
                    <Button 
                      size="sm" 
                      className="bg-red-600 hover:bg-red-700 text-white rounded-full px-6"
                    >
                      Book Now
                    </Button>
                  </Link>
                  <div className="flex items-center gap-1 text-yellow-400">
                    <Star className="w-4 h-4 fill-current" />
                    <span className="text-sm font-medium">{movie.rating}</span>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
        
        {filteredMovies.length === 0 && (
          <div className="text-center py-16">
            <p className="text-gray-400 text-lg">No movies found matching your criteria.</p>
          </div>
        )}
      </div>
    </div>
  );
};

export default Movies;
