
import { useState } from "react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Search, Star } from "lucide-react";
import Navbar from "@/components/Navbar";

const Index = () => {
  const [searchTerm, setSearchTerm] = useState("");

  const featuredMovie = {
    id: 1,
    title: "Guardians of the Galaxy",
    subtitle: "Marvel Studios",
    description: "In a post-apocalyptic world where cities ride on wheels and consume each other to survive, two people meet in London and try to stop a conspiracy.",
    year: "2018",
    duration: "2h 8m",
    genres: ["Action", "Adventure", "Sci-Fi"],
    rating: 8.5,
    image: "/placeholder.svg"
  };

  const nowShowing = [
    {
      id: 1,
      title: "The Accountant²",
      year: "2025",
      genres: ["Crime", "Thriller"],
      duration: "2h 13m",
      rating: 7.1,
      image: "/placeholder.svg"
    },
    {
      id: 2,
      title: "A Minecraft Movie",
      year: "2025",
      genres: ["Family", "Comedy"],
      duration: "1h 41m",
      rating: 6.5,
      image: "/placeholder.svg"
    },
    {
      id: 3,
      title: "How to Train Your Dragon",
      year: "2025",
      genres: ["Action", "Family"],
      duration: "2h 5m",
      rating: 7.6,
      image: "/placeholder.svg"
    },
    {
      id: 4,
      title: "Mission: Impossible - The Final...",
      year: "2025",
      genres: ["Action", "Adventure"],
      duration: "2h 50m",
      rating: 7.2,
      image: "/placeholder.svg"
    }
  ];

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-purple-900 to-slate-900">
      <Navbar />
      
      {/* Hero Section */}
      <div className="relative h-[80vh] flex items-center justify-start pl-8 md:pl-16 lg:pl-24">
        <div className="absolute inset-0 bg-gradient-to-r from-slate-900/90 via-purple-900/70 to-transparent z-10"></div>
        <div 
          className="absolute inset-0 bg-cover bg-center bg-no-repeat opacity-60"
          style={{
            backgroundImage: "url('/placeholder.svg')"
          }}
        ></div>
        
        <div className="relative z-20 max-w-2xl text-white">
          <div className="mb-4">
            <Badge variant="destructive" className="mb-4 bg-red-600 hover:bg-red-700">
              MARVEL STUDIOS
            </Badge>
          </div>
          
          <h1 className="text-5xl md:text-7xl font-bold mb-6 leading-tight">
            {featuredMovie.title}
          </h1>
          
          <div className="flex items-center gap-4 mb-6 text-gray-300">
            <span>{featuredMovie.genres.join(" | ")}</span>
            <span>📅 {featuredMovie.year}</span>
            <span>⏱️ {featuredMovie.duration}</span>
          </div>
          
          <p className="text-lg text-gray-300 mb-8 leading-relaxed">
            {featuredMovie.description}
          </p>
          
          <div className="flex gap-4">
            <Button 
              size="lg" 
              className="bg-red-600 hover:bg-red-700 text-white px-8 py-3 rounded-full text-lg font-semibold transition-all duration-300 hover:scale-105"
            >
              Explore Movies →
            </Button>
          </div>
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
                <div className="aspect-[3/4] bg-gradient-to-br from-slate-600 to-slate-800 flex items-center justify-center">
                  <span className="text-slate-400 text-sm">Movie Poster</span>
                </div>
                <div className="absolute inset-0 bg-black/0 group-hover:bg-black/20 transition-all duration-300"></div>
              </div>
              
              <CardContent className="p-6">
                <h3 className="text-white font-semibold text-lg mb-2 truncate">
                  {movie.title}
                </h3>
                <p className="text-gray-400 text-sm mb-3">
                  {movie.year} • {movie.genres.join(" | ")} • {movie.duration}
                </p>
                
                <div className="flex justify-between items-center mb-4">
                  <Button 
                    size="sm" 
                    className="bg-red-600 hover:bg-red-700 text-white rounded-full px-6"
                  >
                    Buy Tickets
                  </Button>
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
