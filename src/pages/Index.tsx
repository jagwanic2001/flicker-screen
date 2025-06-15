
import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Search, Star } from "lucide-react";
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
}

const Index = () => {
  const [featuredMovie, setFeaturedMovie] = useState<Movie | null>(null);
  const [nowShowing, setNowShowing] = useState<Movie[]>([]);
  const [loading, setLoading] = useState(true);

  // Movie images for different genres
  const getMovieImage = (genre: string, index: number) => {
    const images = [
      "https://images.unsplash.com/photo-1489599511726-26c2e7b0ceac?w=800&h=1200&fit=crop", // Movie theater
      "https://images.unsplash.com/photo-1440404653325-ab127d49abc1?w=800&h=1200&fit=crop", // Action scene
      "https://images.unsplash.com/photo-1518676590629-3dcbd9c5a5c9?w=800&h=1200&fit=crop", // Sci-fi scene
      "https://images.unsplash.com/photo-1485846234645-a62644f84728?w=800&h=1200&fit=crop", // Drama scene
      "https://images.unsplash.com/photo-1506905925346-21bda4d32df4?w=800&h=1200&fit=crop", // Adventure scene
    ];
    return images[index % images.length];
  };

  useEffect(() => {
    const fetchMovies = async () => {
      try {
        const { data, error } = await supabase
          .from("movies")
          .select("*")
          .eq("status", "now_showing")
          .limit(5);

        if (error) throw error;

        const transformedMovies = data?.map((movie, index) => ({
          id: movie.id,
          title: movie.title,
          year: new Date(movie.release_date).getFullYear(),
          genres: movie.genre.split(", "),
          duration: movie.duration,
          rating: movie.rating || 0,
          image: getMovieImage(movie.genre, index),
          description: movie.description || "No description available."
        })) || [];

        if (transformedMovies.length > 0) {
          setFeaturedMovie(transformedMovies[0]);
          setNowShowing(transformedMovies.slice(1));
        }
      } catch (error) {
        console.error("Error fetching movies:", error);
      } finally {
        setLoading(false);
      }
    };

    fetchMovies();
  }, []);

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-900 via-purple-900 to-slate-900">
        <Navbar />
        <div className="pt-20 px-8 md:px-16 lg:px-24">
          <div className="text-white text-center">Loading...</div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-purple-900 to-slate-900">
      <Navbar />
      
      {/* Hero Section */}
      <div className="relative h-[80vh] flex items-center justify-start pl-8 md:pl-16 lg:pl-24">
        <div className="absolute inset-0 bg-gradient-to-r from-slate-900/90 via-purple-900/70 to-transparent z-10"></div>
        <div 
          className="absolute inset-0 bg-cover bg-center bg-no-repeat opacity-60"
          style={{
            backgroundImage: featuredMovie ? `url('${featuredMovie.image}')` : "url('/placeholder.svg')"
          }}
        ></div>
        
        <div className="relative z-20 max-w-2xl text-white">
          {featuredMovie && (
            <>
              <div className="mb-4">
                <Badge variant="destructive" className="mb-4 bg-red-600 hover:bg-red-700">
                  FEATURED
                </Badge>
              </div>
              
              <h1 className="text-5xl md:text-7xl font-bold mb-6 leading-tight">
                {featuredMovie.title}
              </h1>
              
              <div className="flex items-center gap-4 mb-6 text-gray-300">
                <span>{featuredMovie.genres.join(" | ")}</span>
                <span>📅 {featuredMovie.year}</span>
                <span>⏱️ {Math.floor(featuredMovie.duration / 60)}h {featuredMovie.duration % 60}m</span>
              </div>
              
              <p className="text-lg text-gray-300 mb-8 leading-relaxed">
                {featuredMovie.description}
              </p>
              
              <div className="flex gap-4">
                <Link to="/movies">
                  <Button 
                    size="lg" 
                    className="bg-red-600 hover:bg-red-700 text-white px-8 py-3 rounded-full text-lg font-semibold transition-all duration-300 hover:scale-105"
                  >
                    Explore Movies →
                  </Button>
                </Link>
              </div>
            </>
          )}
        </div>
      </div>

      {/* Now Showing Section */}
      <div className="px-8 md:px-16 lg:px-24 py-16">
        <div className="flex justify-between items-center mb-12">
          <h2 className="text-3xl font-bold text-white">Now Showing</h2>
          <Link to="/movies" className="text-gray-400 hover:text-white transition-colors">
            View All →
          </Link>
        </div>
        
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">
          {nowShowing.map((movie) => (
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
              </div>
              
              <CardContent className="p-6">
                <h3 className="text-white font-semibold text-lg mb-2 truncate">
                  {movie.title}
                </h3>
                <p className="text-gray-400 text-sm mb-3">
                  {movie.year} • {movie.genres.join(" | ")} • {Math.floor(movie.duration / 60)}h {movie.duration % 60}m
                </p>
                
                <div className="flex justify-between items-center mb-4">
                  <Link to={`/booking/${movie.id}`}>
                    <Button 
                      size="sm" 
                      className="bg-red-600 hover:bg-red-700 text-white rounded-full px-6"
                    >
                      Buy Tickets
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
      </div>
    </div>
  );
};

export default Index;
