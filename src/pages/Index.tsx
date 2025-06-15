
import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Star, Clock, ArrowRight, Film, Users, Award } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import Navbar from "@/components/Navbar";

interface Movie {
  id: string;
  title: string;
  genre: string;
  duration: number;
  rating: number;
  poster_url: string;
  price: number;
  status: string;
  description: string;
}

const Index = () => {
  const [featuredMovies, setFeaturedMovies] = useState<Movie[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchFeaturedMovies = async () => {
    try {
      const { data, error } = await supabase
        .from("movies")
        .select("*")
        .eq("status", "now_showing")
        .order("rating", { ascending: false })
        .limit(6);

      if (error) throw error;
      setFeaturedMovies(data || []);
    } catch (error) {
      console.error("Error fetching featured movies:", error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchFeaturedMovies();
  }, []);

  const formatDuration = (minutes: number) => {
    const hours = Math.floor(minutes / 60);
    const mins = minutes % 60;
    return `${hours}h ${mins}m`;
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-purple-900 to-slate-900">
      <Navbar />
      
      {/* Hero Section */}
      <section className="pt-32 pb-16 px-8 md:px-16 lg:px-24">
        <div className="text-center mb-16">
          <h1 className="text-5xl md:text-7xl font-bold text-white mb-6">
            Welcome to <span className="text-red-500">QuickShow</span>
          </h1>
          <p className="text-xl text-gray-300 mb-8 max-w-3xl mx-auto">
            Experience the magic of cinema like never before. Book your tickets instantly 
            and enjoy the latest blockbusters in premium comfort.
          </p>
          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <Link to="/movies">
              <Button className="bg-red-600 hover:bg-red-700 text-white px-8 py-3 rounded-full text-lg">
                Browse Movies
                <ArrowRight className="ml-2 w-5 h-5" />
              </Button>
            </Link>
            <Button variant="outline" className="border-white text-white hover:bg-white hover:text-slate-900 px-8 py-3 rounded-full text-lg">
              Learn More
            </Button>
          </div>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8 mb-20">
          <div className="text-center">
            <div className="bg-slate-800/50 p-6 rounded-lg border border-slate-700">
              <Film className="w-12 h-12 text-red-500 mx-auto mb-4" />
              <h3 className="text-3xl font-bold text-white mb-2">50+</h3>
              <p className="text-gray-400">Movies Available</p>
            </div>
          </div>
          <div className="text-center">
            <div className="bg-slate-800/50 p-6 rounded-lg border border-slate-700">
              <Users className="w-12 h-12 text-red-500 mx-auto mb-4" />
              <h3 className="text-3xl font-bold text-white mb-2">10K+</h3>
              <p className="text-gray-400">Happy Customers</p>
            </div>
          </div>
          <div className="text-center">
            <div className="bg-slate-800/50 p-6 rounded-lg border border-slate-700">
              <Award className="w-12 h-12 text-red-500 mx-auto mb-4" />
              <h3 className="text-3xl font-bold text-white mb-2">5★</h3>
              <p className="text-gray-400">Average Rating</p>
            </div>
          </div>
        </div>
      </section>

      {/* Featured Movies */}
      <section className="pb-16 px-8 md:px-16 lg:px-24">
        <div className="flex justify-between items-center mb-12">
          <h2 className="text-3xl font-bold text-white">Featured Movies</h2>
          <Link to="/movies">
            <Button variant="outline" className="border-red-600 text-red-400 hover:bg-red-600 hover:text-white">
              View All Movies
              <ArrowRight className="ml-2 w-4 h-4" />
            </Button>
          </Link>
        </div>

        {loading ? (
          <div className="text-center text-white">Loading featured movies...</div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
            {featuredMovies.map((movie) => (
              <Card key={movie.id} className="bg-slate-800/50 border-slate-700 hover:bg-slate-700/50 transition-all duration-300 group">
                <CardContent className="p-0">
                  <div className="relative overflow-hidden rounded-t-lg">
                    <img 
                      src={movie.poster_url || '/placeholder.svg'} 
                      alt={movie.title}
                      className="w-full h-80 object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                    <div className="absolute top-4 left-4">
                      <Badge className="bg-green-600 text-white">Now Showing</Badge>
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
                      <Link to={`/movie/${movie.id}`}>
                        <Button className="bg-red-600 hover:bg-red-700 text-white rounded-full px-6">
                          Book Now
                        </Button>
                      </Link>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </section>

      {/* Features Section */}
      <section className="pb-16 px-8 md:px-16 lg:px-24">
        <div className="text-center mb-12">
          <h2 className="text-3xl font-bold text-white mb-4">Why Choose QuickShow?</h2>
          <p className="text-gray-400 text-lg">Experience cinema like never before</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          <div className="text-center">
            <div className="bg-red-600/10 w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-4">
              <Film className="w-8 h-8 text-red-500" />
            </div>
            <h3 className="text-xl font-bold text-white mb-2">Premium Quality</h3>
            <p className="text-gray-400">State-of-the-art projection and sound systems for the ultimate viewing experience.</p>
          </div>
          <div className="text-center">
            <div className="bg-red-600/10 w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-4">
              <Users className="w-8 h-8 text-red-500" />
            </div>
            <h3 className="text-xl font-bold text-white mb-2">Comfortable Seating</h3>
            <p className="text-gray-400">Luxurious reclining seats with ample legroom for maximum comfort.</p>
          </div>
          <div className="text-center">
            <div className="bg-red-600/10 w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-4">
              <Award className="w-8 h-8 text-red-500" />
            </div>
            <h3 className="text-xl font-bold text-white mb-2">Easy Booking</h3>
            <p className="text-gray-400">Quick and secure online booking with instant confirmation and e-tickets.</p>
          </div>
        </div>
      </section>
    </div>
  );
};

export default Index;
