
import { useState } from "react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Calendar, Clock, MapPin, User } from "lucide-react";
import Navbar from "@/components/Navbar";

const MyBookings = () => {
  const [activeTab, setActiveTab] = useState("upcoming");

  const bookings = [
    {
      id: 1,
      movie: "K.O.",
      duration: "1h 24m",
      date: "Mon, November 10 at 5:30 PM",
      price: 46,
      tickets: 2,
      seats: ["A1", "A2"],
      status: "confirmed",
      poster: "/placeholder.svg",
      paymentStatus: "pending"
    },
    {
      id: 2,
      movie: "The Accountant²",
      duration: "2h 13m",
      date: "Tue, June 10 at 11:30 PM",
      price: 58,
      tickets: 2,
      seats: ["C1", "C2"],
      status: "confirmed",
      poster: "/placeholder.svg",
      paymentStatus: "paid"
    },
    {
      id: 3,
      movie: "A Minecraft Movie",
      duration: "1h 41m",
      date: "Tue, June 17 at 1:38 AM",
      price: 796,
      tickets: 4,
      seats: ["G1", "G2", "G3", "G4"],
      status: "confirmed",
      poster: "/placeholder.svg",
      paymentStatus: "paid"
    },
    {
      id: 4,
      movie: "A Minecraft Movie",
      duration: "1h 41m",
      date: "Tue, June 17 at 1:38 AM",
      price: 398,
      tickets: 2,
      seats: ["E1", "E2"],
      status: "confirmed",
      poster: "/placeholder.svg",
      paymentStatus: "paid"
    }
  ];

  const upcomingBookings = bookings.filter(booking => booking.status === "confirmed");
  const pastBookings = bookings.filter(booking => booking.status === "completed");

  const currentBookings = activeTab === "upcoming" ? upcomingBookings : pastBookings;

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-purple-900 to-slate-900">
      <Navbar />
      
      <div className="pt-32 px-8 md:px-16 lg:px-24 pb-16">
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-4xl font-bold text-white mb-4">My Bookings</h1>
          <p className="text-gray-400 text-lg">Manage your movie tickets and bookings</p>
        </div>

        {/* Navigation Tabs */}
        <div className="flex gap-4 mb-8">
          <Button
            variant={activeTab === "upcoming" ? "default" : "outline"}
            onClick={() => setActiveTab("upcoming")}
            className={`rounded-full px-6 ${
              activeTab === "upcoming"
                ? "bg-red-600 hover:bg-red-700 text-white"
                : "border-slate-600 text-gray-300 hover:bg-slate-700"
            }`}
          >
            Upcoming
          </Button>
          <Button
            variant={activeTab === "past" ? "default" : "outline"}
            onClick={() => setActiveTab("past")}
            className={`rounded-full px-6 ${
              activeTab === "past"
                ? "bg-red-600 hover:bg-red-700 text-white"
                : "border-slate-600 text-gray-300 hover:bg-slate-700"
            }`}
          >
            Past Bookings
          </Button>
        </div>

        {/* Bookings List */}
        <div className="space-y-6">
          {currentBookings.map((booking) => (
            <Card key={booking.id} className="bg-slate-800/50 border-slate-700 hover:bg-slate-700/50 transition-all duration-300">
              <CardContent className="p-6">
                <div className="flex flex-col md:flex-row gap-6">
                  {/* Movie Poster */}
                  <div className="w-24 h-32 bg-gradient-to-br from-slate-600 to-slate-800 rounded-lg flex items-center justify-center flex-shrink-0">
                    <span className="text-slate-400 text-xs">Poster</span>
                  </div>

                  {/* Booking Details */}
                  <div className="flex-1 space-y-4">
                    <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-4">
                      <div>
                        <h3 className="text-xl font-bold text-white mb-2">{booking.movie}</h3>
                        <p className="text-gray-400 mb-3">{booking.duration}</p>
                        
                        <div className="flex flex-col gap-2 text-sm text-gray-300">
                          <div className="flex items-center gap-2">
                            <Calendar className="w-4 h-4" />
                            <span>{booking.date}</span>
                          </div>
                        </div>
                      </div>

                      <div className="text-right">
                        <div className="text-2xl font-bold text-white mb-2">
                          ${booking.price}
                        </div>
                        {booking.paymentStatus === "pending" && (
                          <Button className="bg-red-600 hover:bg-red-700 text-white rounded-full px-6">
                            Pay Now
                          </Button>
                        )}
                        {booking.paymentStatus === "paid" && (
                          <Badge className="bg-green-600 text-white">Paid</Badge>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-col md:flex-row gap-4 text-sm text-gray-300">
                      <div>
                        <span className="font-medium">Total Tickets: </span>
                        <span>{booking.tickets}</span>
                      </div>
                      <div>
                        <span className="font-medium">Seat Number: </span>
                        <span>{booking.seats.join(", ")}</span>
                      </div>
                    </div>

                    {activeTab === "upcoming" && (
                      <div className="flex gap-3 pt-2">
                        <Button 
                          variant="outline" 
                          size="sm"
                          className="border-slate-600 text-gray-300 hover:bg-slate-700"
                        >
                          Download Ticket
                        </Button>
                        <Button 
                          variant="outline" 
                          size="sm"
                          className="border-red-600 text-red-400 hover:bg-red-600/20"
                        >
                          Cancel Booking
                        </Button>
                      </div>
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>

        {currentBookings.length === 0 && (
          <div className="text-center py-16">
            <div className="w-24 h-24 bg-slate-800 rounded-full flex items-center justify-center mx-auto mb-6">
              <User className="w-12 h-12 text-gray-400" />
            </div>
            <h3 className="text-xl font-semibold text-white mb-2">
              No {activeTab} bookings found
            </h3>
            <p className="text-gray-400 mb-6">
              {activeTab === "upcoming" 
                ? "You don't have any upcoming movie bookings yet."
                : "You don't have any past bookings to show."
              }
            </p>
            <Link to="/movies">
              <Button className="bg-red-600 hover:bg-red-700 text-white rounded-full px-8">
                Browse Movies
              </Button>
            </Link>
          </div>
        )}
      </div>
    </div>
  );
};

export default MyBookings;
