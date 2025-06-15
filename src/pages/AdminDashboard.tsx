
import { useState, useEffect } from "react";
import { useAuth } from "@/hooks/useAuth";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { MovieManagement } from "@/components/admin/MovieManagement";
import { BookingManagement } from "@/components/admin/BookingManagement";
import { Badge } from "@/components/ui/badge";
import Navbar from "@/components/Navbar";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, PieChart, Pie, Cell } from "recharts";
import { Film, Users, DollarSign, Calendar, TrendingUp, Ticket } from "lucide-react";

interface DashboardStats {
  totalMovies: number;
  totalBookings: number;
  totalRevenue: number;
  totalCustomers: number;
  recentBookings: any[];
  movieStats: any[];
  revenueStats: any[];
}

const AdminDashboard = () => {
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  const [stats, setStats] = useState<DashboardStats>({
    totalMovies: 0,
    totalBookings: 0,
    totalRevenue: 0,
    totalCustomers: 0,
    recentBookings: [],
    movieStats: [],
    revenueStats: [],
  });

  useEffect(() => {
    if (!loading && !user) {
      navigate('/auth');
    } else if (user) {
      fetchDashboardStats();
    }
  }, [user, loading, navigate]);

  const fetchDashboardStats = async () => {
    try {
      console.log("Fetching dashboard stats for admin...");
      
      // Fetch total movies - admins can see all movies
      const { count: movieCount, error: movieError } = await supabase
        .from("movies")
        .select("*", { count: "exact", head: true });

      if (movieError) {
        console.error("Movie count error:", movieError);
      }

      // Fetch total bookings - admins can see all bookings with new RLS policies
      const { count: bookingCount, error: bookingError } = await supabase
        .from("bookings")
        .select("*", { count: "exact", head: true });

      if (bookingError) {
        console.error("Booking count error:", bookingError);
      }

      console.log("Booking count result:", { bookingCount, bookingError });

      // Fetch total revenue - admins can see all revenue
      const { data: revenueData, error: revenueError } = await supabase
        .from("bookings")
        .select("total_amount")
        .eq("payment_status", "completed");

      if (revenueError) {
        console.error("Revenue data error:", revenueError);
      }

      const totalRevenue = revenueData?.reduce((sum, booking) => sum + booking.total_amount, 0) || 0;

      // Fetch total customers - admins can see all customer profiles
      const { count: customerCount, error: customerError } = await supabase
        .from("profiles")
        .select("*", { count: "exact", head: true });

      if (customerError) {
        console.error("Customer count error:", customerError);
      }

      // Fetch recent bookings - admins can see all bookings including from other admins
      const { data: recentBookings, error: recentBookingsError } = await supabase
        .from("bookings")
        .select(`
          *,
          profiles:user_id (
            full_name,
            email
          ),
          showtimes:showtime_id (
            show_date,
            show_time,
            movies:movie_id (
              title
            )
          )
        `)
        .order("created_at", { ascending: false })
        .limit(15);

      if (recentBookingsError) {
        console.error("Recent bookings error:", recentBookingsError);
      }

      // Fetch movie booking stats - admins can see all movie statistics
      const { data: movieBookingStats, error: movieStatsError } = await supabase
        .from("bookings")
        .select(`
          showtimes:showtime_id (
            movies:movie_id (
              title
            )
          )
        `);

      if (movieStatsError) {
        console.error("Movie stats error:", movieStatsError);
      }

      const movieStats = movieBookingStats?.reduce((acc: any, booking: any) => {
        const movieTitle = booking.showtimes?.movies?.title;
        if (movieTitle) {
          acc[movieTitle] = (acc[movieTitle] || 0) + 1;
        }
        return acc;
      }, {});

      const movieStatsArray = Object.entries(movieStats || {}).map(([title, bookings]) => ({
        movie: title,
        bookings,
      }));

      // Fetch daily revenue for the last 7 days - admins can see all revenue
      const sevenDaysAgo = new Date();
      sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);

      const { data: revenueByDay, error: revenueDayError } = await supabase
        .from("bookings")
        .select("total_amount, created_at")
        .eq("payment_status", "completed")
        .gte("created_at", sevenDaysAgo.toISOString());

      if (revenueDayError) {
        console.error("Revenue by day error:", revenueDayError);
      }

      const revenueStats = revenueByDay?.reduce((acc: any, booking: any) => {
        const date = new Date(booking.created_at).toLocaleDateString();
        acc[date] = (acc[date] || 0) + booking.total_amount;
        return acc;
      }, {});

      const revenueStatsArray = Object.entries(revenueStats || {}).map(([date, revenue]) => ({
        date,
        revenue,
      }));

      console.log("Final stats:", {
        movieCount,
        bookingCount,
        totalRevenue,
        customerCount,
        recentBookingsCount: recentBookings?.length
      });

      setStats({
        totalMovies: movieCount || 0,
        totalBookings: bookingCount || 0,
        totalRevenue,
        totalCustomers: customerCount || 0,
        recentBookings: recentBookings || [],
        movieStats: movieStatsArray,
        revenueStats: revenueStatsArray,
      });
    } catch (error) {
      console.error("Error fetching dashboard stats:", error);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-900">
        <Navbar />
        <div className="pt-20 flex items-center justify-center">
          <div className="text-white">Loading...</div>
        </div>
      </div>
    );
  }

  const COLORS = ['#dc2626', '#f59e0b', '#10b981', '#3b82f6', '#8b5cf6'];

  return (
    <div className="min-h-screen bg-slate-900">
      <Navbar />
      <div className="pt-20 px-4 md:px-8 lg:px-16 pb-8">
        <div className="flex justify-between items-center mb-8">
          <div>
            <h1 className="text-3xl font-bold text-white">Admin Dashboard</h1>
            <p className="text-gray-400 mt-2">Manage your cinema operations - Full admin access</p>
          </div>
        </div>

        <Tabs defaultValue="overview" className="space-y-6">
          <TabsList className="bg-slate-800 border-slate-700">
            <TabsTrigger value="overview" className="text-white">Overview</TabsTrigger>
            <TabsTrigger value="movies" className="text-white">Movies</TabsTrigger>
            <TabsTrigger value="bookings" className="text-white">All Bookings</TabsTrigger>
          </TabsList>

          <TabsContent value="overview" className="space-y-6">
            {/* Stats Cards */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
              <Card className="bg-slate-800 border-slate-700 text-white">
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium">Total Movies</CardTitle>
                  <Film className="h-4 w-4 text-red-400" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">{stats.totalMovies}</div>
                  <p className="text-xs text-gray-400">Active in catalog</p>
                </CardContent>
              </Card>

              <Card className="bg-slate-800 border-slate-700 text-white">
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium">Total Bookings</CardTitle>
                  <Ticket className="h-4 w-4 text-red-400" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">{stats.totalBookings}</div>
                  <p className="text-xs text-gray-400">All time bookings</p>
                </CardContent>
              </Card>

              <Card className="bg-slate-800 border-slate-700 text-white">
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium">Total Revenue</CardTitle>
                  <DollarSign className="h-4 w-4 text-red-400" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">${stats.totalRevenue.toFixed(2)}</div>
                  <p className="text-xs text-gray-400">All time revenue</p>
                </CardContent>
              </Card>

              <Card className="bg-slate-800 border-slate-700 text-white">
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium">Total Customers</CardTitle>
                  <Users className="h-4 w-4 text-red-400" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">{stats.totalCustomers}</div>
                  <p className="text-xs text-gray-400">Registered users</p>
                </CardContent>
              </Card>
            </div>

            {/* Charts */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <Card className="bg-slate-800 border-slate-700 text-white">
                <CardHeader>
                  <CardTitle>Movie Popularity</CardTitle>
                  <CardDescription className="text-gray-400">Bookings by movie (all users)</CardDescription>
                </CardHeader>
                <CardContent>
                  <ResponsiveContainer width="100%" height={300}>
                    <BarChart data={stats.movieStats}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#374151" />
                      <XAxis dataKey="movie" stroke="#9CA3AF" fontSize={12} />
                      <YAxis stroke="#9CA3AF" />
                      <Tooltip 
                        contentStyle={{ 
                          backgroundColor: '#1f2937', 
                          border: '1px solid #374151',
                          borderRadius: '8px',
                          color: '#fff'
                        }} 
                      />
                      <Bar dataKey="bookings" fill="#dc2626" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </CardContent>
              </Card>

              <Card className="bg-slate-800 border-slate-700 text-white">
                <CardHeader>
                  <CardTitle>Daily Revenue</CardTitle>
                  <CardDescription className="text-gray-400">Last 7 days (all bookings)</CardDescription>
                </CardHeader>
                <CardContent>
                  <ResponsiveContainer width="100%" height={300}>
                    <BarChart data={stats.revenueStats}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#374151" />
                      <XAxis dataKey="date" stroke="#9CA3AF" fontSize={12} />
                      <YAxis stroke="#9CA3AF" />
                      <Tooltip 
                        contentStyle={{ 
                          backgroundColor: '#1f2937', 
                          border: '1px solid #374151',
                          borderRadius: '8px',
                          color: '#fff'
                        }} 
                      />
                      <Bar dataKey="revenue" fill="#10b981" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </CardContent>
              </Card>
            </div>

            {/* Recent Bookings */}
            <Card className="bg-slate-800 border-slate-700 text-white">
              <CardHeader>
                <CardTitle>Recent Bookings</CardTitle>
                <CardDescription className="text-gray-400">Latest customer bookings (all users including admins)</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  {stats.recentBookings.map((booking) => (
                    <div
                      key={booking.id}
                      className="flex items-center justify-between p-4 bg-slate-700 rounded-lg"
                    >
                      <div>
                        <p className="font-medium">{booking.profiles?.full_name || booking.profiles?.email}</p>
                        <p className="text-sm text-gray-400">
                          {booking.showtimes?.movies?.title} • {booking.showtimes?.show_date}
                        </p>
                        <p className="text-xs text-gray-500">
                          Booking ID: {booking.id}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="font-medium">${booking.total_amount}</p>
                        <Badge variant="outline" className="text-xs">
                          {booking.booking_reference}
                        </Badge>
                        <p className="text-xs text-gray-400 mt-1">
                          Status: {booking.booking_status}
                        </p>
                      </div>
                    </div>
                  ))}
                  {stats.recentBookings.length === 0 && (
                    <div className="text-center py-8 text-gray-400">
                      No bookings found
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="movies">
            <MovieManagement />
          </TabsContent>

          <TabsContent value="bookings">
            <BookingManagement />
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
};

export default AdminDashboard;
