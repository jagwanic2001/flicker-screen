
import { useState } from "react";
import { useParams, Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Star, Clock, Calendar, Heart, Play } from "lucide-react";
import Navbar from "@/components/Navbar";

const MovieDetails = () => {
  const { id } = useParams();
  const [selectedDate, setSelectedDate] = useState("2025-11-12");
  
  // Mock movie data - in real app this would come from API
  const movie = {
    id: 1,
    title: "The Accountant²",
    year: "2025",
    genres: ["Crime", "Thriller", "Action"],
    duration: "2h 13m",
    rating: 7.1,
    language: "ENGLISH",
    image: "/placeholder.svg",
    description: "When an old acquaintance is murdered, Wolff is compelled to solve the case. Realizing more extreme measures are necessary, Wolff recruits his estranged and highly lethal brother, Brax, to help. In partnership with Marybeth Medina, they uncover a deadly conspiracy, becoming targets of a ruthless network of killers who will stop at nothing to keep their secrets buried.",
    cast: [
      { name: "Ben Affleck", character: "Christian Wolff" },
      { name: "Jon Bernthal", character: "Brax" },
      { name: "Cynthia Addai-Robinson", character: "Marybeth Medina" },
      { name: "J.K. Simmons", character: "Ray King" },
      { name: "Allison Robertson", character: "Agent King" },
      { name: "Alison Wright", character: "Rita Blackwater" }
    ]
  };

  const dates = [
    { date: "2025-06-10", day: "10", month: "Jun" },
    { date: "2025-11-11", day: "11", month: "Nov" },
    { date: "2025-11-12", day: "12", month: "Nov" }
  ];

  const showtimes = [
    { time: "02:30 PM", available: true },
    { time: "05:30 PM", available: true },
    { time: "08:30 PM", available: false }
  ];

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
                {movie.language}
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
                  <span>{movie.duration}</span>
                </div>
                <span>•</span>
                <span>{movie.genres.join(", ")}</span>
                <span>•</span>
                <span>{movie.year}</span>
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

            {/* Cast */}
            <div>
              <h2 className="text-2xl font-bold text-white mb-6">Your Favorite Cast</h2>
              <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
                {movie.cast.map((actor, index) => (
                  <div key={index} className="text-center">
                    <div className="w-16 h-16 bg-gradient-to-br from-slate-600 to-slate-800 rounded-full mx-auto mb-2 flex items-center justify-center">
                      <span className="text-slate-400 text-xs">Photo</span>
                    </div>
                    <p className="text-white text-sm font-medium">{actor.name}</p>
                    <p className="text-gray-400 text-xs">{actor.character}</p>
                  </div>
                ))}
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

        {/* You May Also Like */}
        <div className="mt-16">
          <h2 className="text-3xl font-bold text-white mb-8">You May Also Like</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">
            {/* Similar movies would be rendered here */}
            {[1, 2, 3, 4].map((item) => (
              <Card key={item} className="bg-slate-800/50 border-slate-700 hover:bg-slate-700/50 transition-all duration-300 hover:scale-105 overflow-hidden">
                <div className="aspect-[3/4] bg-gradient-to-br from-slate-600 to-slate-800 flex items-center justify-center">
                  <span className="text-slate-400 text-sm">Movie Poster</span>
                </div>
                <CardContent className="p-4">
                  <h4 className="text-white font-medium mb-2">Movie Title</h4>
                  <div className="flex justify-between items-center">
                    <Button size="sm" className="bg-red-600 hover:bg-red-700 text-white rounded-full px-4">
                      Buy Tickets
                    </Button>
                    <div className="flex items-center gap-1 text-yellow-400">
                      <Star className="w-4 h-4 fill-current" />
                      <span className="text-sm">7.6</span>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

export default MovieDetails;
