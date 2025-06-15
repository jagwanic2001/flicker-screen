
import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { 
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell, LineChart, Line
} from "recharts";
import { 
  Users, Film, Calendar, DollarSign, TrendingUp, 
  Clock, MapPin, Star, Plus, Edit, Trash2 
} from "lucide-react";
import Navbar from "@/components/Navbar";

const AdminDashboard = () => {
  const [activeTab, setActiveTab] = useState("overview");

  // Mock data for charts
  const revenueData = [
    { month: "Jan", revenue: 45000 },
    { month: "Feb", revenue: 52000 },
    { month: "Mar", revenue: 48000 },
    { month: "Apr", revenue: 61000 },
    { month: "May", revenue: 55000 },
    { month: "Jun", revenue: 67000 }
  ];

  const moviePerformance = [
    { name: "The Accountant²", bookings: 450, revenue: 23500 },
    { name: "Minecraft Movie", bookings: 380, revenue: 19800 },
    { name: "Train Your Dragon", bookings: 320, revenue: 16700 },
    { name: "Mission Impossible", bookings: 290, revenue: 15100 }
  ];

  const genreData = [
    { name: "Action", value: 35, color: "#ef4444" },
    { name: "Comedy", value: 25, color: "#f97316" },
    { name: "Drama", value: 20, color: "#eab308" },
    { name: "Sci-Fi", value: 15, color: "#22c55e" },
    { name: "Horror", value: 5, color: "#8b5cf6" }
  ];

  const movies = [
    {
      id: 1,
      title: "The Accountant²",
      genre: "Action/Thriller",
      duration: "2h 13m",
      rating: 7.1,
      status: "Now Showing",
      bookings: 450,
      revenue: 23500
    },
    {
      id: 2,
      title: "A Minecraft Movie",
      genre: "Family/Comedy",
      duration: "1h 41m",
      rating: 6.5,
      status: "Now Showing",
      bookings: 380,
      revenue: 19800
    },
    {
      id: 3,
      title: "How to Train Your Dragon",
      genre: "Action/Family",
      duration: "2h 5m",
      rating: 7.6,
      status: "Coming Soon",
      bookings: 0,
      revenue: 0
    }
  ];

  const bookings = [
    {
      id: 1,
      customer: "John Doe",
      movie: "The Accountant²",
      date: "2025-06-15",
      time: "7:30 PM",
      seats: ["A1", "A2"],
      amount: 46,
      status: "Confirmed"
    },
    {
      id: 2,
      customer: "Jane Smith",
      movie: "Minecraft Movie",
      date: "2025-06-16",
      time: "5:30 PM",
      seats: ["C3", "C4", "C5"],
      amount: 69,
      status: "Pending"
    }
  ];

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-purple-900 to-slate-900">
      <Navbar />
      
      <div className="pt-32 px-8 md:px-16 lg:px-24 pb-16">
        <div className="mb-8">
          <h1 className="text-4xl font-bold text-white mb-4">Admin Dashboard</h1>
          <p className="text-gray-400 text-lg">Manage your cinema operations and analytics</p>
        </div>

        <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-8">
          <TabsList className="bg-slate-800/50 border-slate-700 p-1 rounded-lg">
            <TabsTrigger value="overview" className="data-[state=active]:bg-red-600 data-[state=active]:text-white">
              Overview
            </TabsTrigger>
            <TabsTrigger value="movies" className="data-[state=active]:bg-red-600 data-[state=active]:text-white">
              Movies
            </TabsTrigger>
            <TabsTrigger value="bookings" className="data-[state=active]:bg-red-600 data-[state=active]:text-white">
              Bookings
            </TabsTrigger>
            <TabsTrigger value="analytics" className="data-[state=active]:bg-red-600 data-[state=active]:text-white">
              Analytics
            </TabsTrigger>
          </TabsList>

          <TabsContent value="overview" className="space-y-8">
            {/* Key Metrics */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
              <Card className="bg-slate-800/50 border-slate-700">
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium text-gray-400">Total Revenue</CardTitle>
                  <DollarSign className="h-4 w-4 text-green-500" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold text-white">$67,421</div>
                  <p className="text-xs text-green-500">+12.5% from last month</p>
                </CardContent>
              </Card>

              <Card className="bg-slate-800/50 border-slate-700">
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium text-gray-400">Total Bookings</CardTitle>
                  <Calendar className="h-4 w-4 text-blue-500" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold text-white">1,420</div>
                  <p className="text-xs text-blue-500">+8.2% from last month</p>
                </CardContent>
              </Card>

              <Card className="bg-slate-800/50 border-slate-700">
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium text-gray-400">Active Movies</CardTitle>
                  <Film className="h-4 w-4 text-purple-500" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold text-white">12</div>
                  <p className="text-xs text-purple-500">3 coming soon</p>
                </CardContent>
              </Card>

              <Card className="bg-slate-800/50 border-slate-700">
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium text-gray-400">Customers</CardTitle>
                  <Users className="h-4 w-4 text-orange-500" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold text-white">2,845</div>
                  <p className="text-xs text-orange-500">+15.3% from last month</p>
                </CardContent>
              </Card>
            </div>

            {/* Recent Activity */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
              <Card className="bg-slate-800/50 border-slate-700">
                <CardHeader>
                  <CardTitle className="text-white">Recent Bookings</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-4">
                    {bookings.slice(0, 5).map((booking) => (
                      <div key={booking.id} className="flex items-center justify-between py-2 border-b border-slate-700 last:border-b-0">
                        <div>
                          <p className="text-white font-medium">{booking.customer}</p>
                          <p className="text-gray-400 text-sm">{booking.movie}</p>
                        </div>
                        <div className="text-right">
                          <p className="text-white font-medium">${booking.amount}</p>
                          <Badge 
                            variant={booking.status === "Confirmed" ? "default" : "secondary"}
                            className={booking.status === "Confirmed" ? "bg-green-600" : "bg-yellow-600"}
                          >
                            {booking.status}
                          </Badge>
                        </div>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>

              <Card className="bg-slate-800/50 border-slate-700">
                <CardHeader>
                  <CardTitle className="text-white">Top Performing Movies</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-4">
                    {moviePerformance.map((movie, index) => (
                      <div key={index} className="flex items-center justify-between py-2">
                        <div>
                          <p className="text-white font-medium">{movie.name}</p>
                          <p className="text-gray-400 text-sm">{movie.bookings} bookings</p>
                        </div>
                        <div className="text-right">
                          <p className="text-white font-medium">${movie.revenue.toLocaleString()}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            </div>
          </TabsContent>

          <TabsContent value="movies" className="space-y-6">
            <div className="flex justify-between items-center">
              <h2 className="text-2xl font-bold text-white">Movie Management</h2>
              <Button className="bg-red-600 hover:bg-red-700 text-white">
                <Plus className="w-4 h-4 mr-2" />
                Add New Movie
              </Button>
            </div>

            <div className="grid gap-6">
              {movies.map((movie) => (
                <Card key={movie.id} className="bg-slate-800/50 border-slate-700">
                  <CardContent className="p-6">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-4">
                        <div className="w-16 h-20 bg-gradient-to-br from-slate-600 to-slate-800 rounded-lg flex items-center justify-center">
                          <span className="text-slate-400 text-xs">Poster</span>
                        </div>
                        <div>
                          <h3 className="text-xl font-bold text-white mb-1">{movie.title}</h3>
                          <p className="text-gray-400 mb-2">{movie.genre} • {movie.duration}</p>
                          <div className="flex items-center gap-4">
                            <div className="flex items-center gap-1 text-yellow-400">
                              <Star className="w-4 h-4 fill-current" />
                              <span className="text-sm">{movie.rating}</span>
                            </div>
                            <Badge 
                              variant={movie.status === "Now Showing" ? "default" : "secondary"}
                              className={movie.status === "Now Showing" ? "bg-green-600" : "bg-yellow-600"}
                            >
                              {movie.status}
                            </Badge>
                          </div>
                        </div>
                      </div>
                      
                      <div className="text-right">
                        <div className="mb-2">
                          <p className="text-white font-semibold">{movie.bookings} bookings</p>
                          <p className="text-gray-400">${movie.revenue.toLocaleString()} revenue</p>
                        </div>
                        <div className="flex gap-2">
                          <Button variant="outline" size="sm" className="border-slate-600 text-white hover:bg-slate-700">
                            <Edit className="w-4 h-4" />
                          </Button>
                          <Button variant="outline" size="sm" className="border-red-600 text-red-400 hover:bg-red-600/20">
                            <Trash2 className="w-4 h-4" />
                          </Button>
                        </div>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          </TabsContent>

          <TabsContent value="bookings" className="space-y-6">
            <div className="flex justify-between items-center">
              <h2 className="text-2xl font-bold text-white">Booking Management</h2>
              <div className="flex gap-2">
                <Button variant="outline" className="border-slate-600 text-white hover:bg-slate-700">
                  Export Data
                </Button>
              </div>
            </div>

            <Card className="bg-slate-800/50 border-slate-700">
              <CardContent className="p-0">
                <div className="overflow-x-auto">
                  <table className="w-full">
                    <thead className="border-b border-slate-700">
                      <tr className="text-left">
                        <th className="p-4 text-gray-400 font-medium">Customer</th>
                        <th className="p-4 text-gray-400 font-medium">Movie</th>
                        <th className="p-4 text-gray-400 font-medium">Date & Time</th>
                        <th className="p-4 text-gray-400 font-medium">Seats</th>
                        <th className="p-4 text-gray-400 font-medium">Amount</th>
                        <th className="p-4 text-gray-400 font-medium">Status</th>
                        <th className="p-4 text-gray-400 font-medium">Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {bookings.map((booking) => (
                        <tr key={booking.id} className="border-b border-slate-700 last:border-b-0">
                          <td className="p-4 text-white">{booking.customer}</td>
                          <td className="p-4 text-white">{booking.movie}</td>
                          <td className="p-4 text-gray-300">{booking.date} {booking.time}</td>
                          <td className="p-4 text-gray-300">{booking.seats.join(", ")}</td>
                          <td className="p-4 text-white font-medium">${booking.amount}</td>
                          <td className="p-4">
                            <Badge 
                              variant={booking.status === "Confirmed" ? "default" : "secondary"}
                              className={booking.status === "Confirmed" ? "bg-green-600" : "bg-yellow-600"}
                            >
                              {booking.status}
                            </Badge>
                          </td>
                          <td className="p-4">
                            <div className="flex gap-2">
                              <Button variant="outline" size="sm" className="border-slate-600 text-white hover:bg-slate-700">
                                View
                              </Button>
                              <Button variant="outline" size="sm" className="border-red-600 text-red-400 hover:bg-red-600/20">
                                Cancel
                              </Button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="analytics" className="space-y-8">
            <h2 className="text-2xl font-bold text-white">Analytics & Reports</h2>
            
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
              <Card className="bg-slate-800/50 border-slate-700">
                <CardHeader>
                  <CardTitle className="text-white">Monthly Revenue</CardTitle>
                </CardHeader>
                <CardContent>
                  <ResponsiveContainer width="100%" height={300}>
                    <BarChart data={revenueData}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#374151" />
                      <XAxis dataKey="month" stroke="#9CA3AF" />
                      <YAxis stroke="#9CA3AF" />
                      <Tooltip 
                        contentStyle={{ 
                          backgroundColor: '#1F2937', 
                          border: '1px solid #374151',
                          borderRadius: '8px',
                          color: '#FFFFFF'
                        }} 
                      />
                      <Bar dataKey="revenue" fill="#EF4444" />
                    </BarChart>
                  </ResponsiveContainer>
                </CardContent>
              </Card>

              <Card className="bg-slate-800/50 border-slate-700">
                <CardHeader>
                  <CardTitle className="text-white">Genre Distribution</CardTitle>
                </CardHeader>
                <CardContent>
                  <ResponsiveContainer width="100%" height={300}>
                    <PieChart>
                      <Pie
                        data={genreData}
                        cx="50%"
                        cy="50%"
                        innerRadius={60}
                        outerRadius={120}
                        paddingAngle={5}
                        dataKey="value"
                      >
                        {genreData.map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={entry.color} />
                        ))}
                      </Pie>
                      <Tooltip 
                        contentStyle={{ 
                          backgroundColor: '#1F2937', 
                          border: '1px solid #374151',
                          borderRadius: '8px',
                          color: '#FFFFFF'
                        }} 
                      />
                    </PieChart>
                  </ResponsiveContainer>
                </CardContent>
              </Card>
            </div>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
};

export default AdminDashboard;
