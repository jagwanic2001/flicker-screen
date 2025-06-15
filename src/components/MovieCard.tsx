
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Calendar, Clock } from "lucide-react";
import { Link } from "react-router-dom";

interface Movie {
  id: string;
  title: string;
  description: string;
  poster_url: string;
  duration: number;
  rating: number;
  genre: string;
  release_date: string;
  status: string;
  price: number;
}

interface MovieCardProps {
  movie: Movie;
}

export const MovieCard = ({ movie }: MovieCardProps) => {
  const formatDuration = (minutes: number) => {
    const hours = Math.floor(minutes / 60);
    const mins = minutes % 60;
    return `${hours}h ${mins}m`;
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'now_showing':
        return 'bg-green-600';
      case 'coming_soon':
        return 'bg-blue-600';
      default:
        return 'bg-gray-600';
    }
  };

  const getStatusText = (status: string) => {
    switch (status) {
      case 'now_showing':
        return 'Now Showing';
      case 'coming_soon':
        return 'Coming Soon';
      default:
        return status;
    }
  };

  // Ensure poster URL is valid or use placeholder
  const posterUrl = movie.poster_url && movie.poster_url.trim() !== '' 
    ? movie.poster_url 
    : '/placeholder.svg';

  return (
    <Link to={`/movie/${movie.id}`}>
      <Card className="group cursor-pointer overflow-hidden bg-slate-800/50 border-slate-700 hover:bg-slate-700/50 transition-all duration-300 hover:scale-105">
        <div className="aspect-[2/3] overflow-hidden">
          <img
            src={posterUrl}
            alt={movie.title}
            className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-300"
            onError={(e) => {
              const target = e.target as HTMLImageElement;
              target.src = '/placeholder.svg';
            }}
          />
        </div>
        <CardContent className="p-4">
          <div className="flex items-center justify-between mb-2">
            <Badge className={`${getStatusColor(movie.status)} text-white text-xs`}>
              {getStatusText(movie.status)}
            </Badge>
            <div className="flex items-center text-yellow-400">
              <span className="text-sm">★ {movie.rating}</span>
            </div>
          </div>
          
          <h3 className="text-white font-bold text-lg mb-2 line-clamp-2 group-hover:text-red-400 transition-colors">
            {movie.title}
          </h3>
          
          <p className="text-gray-400 text-sm mb-3 line-clamp-2">
            {movie.description}
          </p>
          
          <div className="flex items-center justify-between text-sm text-gray-400 mb-3">
            <div className="flex items-center gap-1">
              <Clock className="w-4 h-4" />
              <span>{formatDuration(movie.duration)}</span>
            </div>
            <div className="flex items-center gap-1">
              <Calendar className="w-4 h-4" />
              <span>{new Date(movie.release_date).getFullYear()}</span>
            </div>
          </div>
          
          <div className="flex items-center justify-between">
            <span className="text-gray-400 text-sm">{movie.genre}</span>
            <span className="text-white font-bold text-lg">${movie.price}</span>
          </div>
        </CardContent>
      </Card>
    </Link>
  );
};
