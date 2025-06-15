
import { useState } from "react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Star, Search, Filter } from "lucide-react";
import Navbar from "@/components/Navbar";

const Movies = () => {
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedGenre, setSelectedGenre] = useState("All");

  const movies = [
    {
      id: 1,
      title: "The Accountant²",
      year: "2025",
      genres: ["Crime", "Thriller", "Action"],
      duration: "2h 13m",
      rating: 7.1,
      image: "/placeholder.svg",
      description: "When an old acquaintance is murdered, Wolff is compelled to solve the case."
    },
    {
      id: 2,
      title: "A Minecraft Movie",
      year: "2025",
      genres: ["Family", "Comedy", "Adventure"],
      duration: "1h 41m",
      rating: 6.5,
      image: "/placeholder.svg",
      description: "An adventure in the pixelated world of Minecraft."
    },
    {
      id: 3,
      title: "How to Train Your Dragon",
      year: "2025",
      genres: ["Action", "Family", "Animation"],
      duration: "2h 5m",
      rating: 7.6,
      image: "/placeholder.svg",
      description: "The epic conclusion to the beloved dragon saga."
    },
    {
      id: 4,
      title: "Mission: Impossible - The Final...",
      year: "2025",
      genres: ["Action", "Adventure", "Thriller"],
      duration: "2h 50m",
      rating: 7.2,
      image: "/placeholder.svg",
      description: "Ethan Hunt's most dangerous mission yet."
    },
    {
      id: 5,
      title: "Avatar: The Way of Water",
      year: "2024",
      genres: ["Sci-Fi", "Adventure", "Action"],
      duration: "3h 12m",
      rating: 8.1,
      image: "/placeholder.svg",
      description: "Jake Sully and his family navigate the dangerous waters of Pandora."
    },
    {
      id: 6,
      title: "Black Panther: Wakanda Forever",
      year: "2024",
      genres: ["Action", "Adventure", "Sci-Fi"],
      duration: "2h 41m",
      rating: 7.8,
      image: "/placeholder.svg",
      description: "The kingdom of Wakanda fights to protect their nation."
    }
  ];

  const genres = ["All", "Action", "Adventure", "Comedy", "Crime", "Family", "Sci-Fi", "Thriller", "Animation"];

  const filteredMovies = movies.filter(movie => {
    const matchesSearch = movie.title.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesGenre = selectedGenre === "All" || movie.genres.includes(selectedGenre);
    return matchesSearch && matchesGenre;
  });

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
                <div className="aspect-[3/4] bg-gradient-to-br from-slate-600 to-slate-800 flex items-center justify-center">
                  <span className="text-slate-400 text-sm">Movie Poster</span>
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
                  {movie.duration}
                </p>
                
                <div className="flex justify-between items-center">
                  <Link to={`/movie/${movie.id}`}>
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
