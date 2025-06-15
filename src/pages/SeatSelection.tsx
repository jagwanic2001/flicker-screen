
import { useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import Navbar from "@/components/Navbar";
import { toast } from "sonner";

const SeatSelection = () => {
  const { movieId, date, time } = useParams();
  const navigate = useNavigate();
  const [selectedSeats, setSelectedSeats] = useState<string[]>([]);

  const seatPrice = 23; // $23 per seat

  // Generate seat layout
  const generateSeats = () => {
    const rows = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J'];
    const seatsPerRow = 9;
    const seats = [];

    for (let row of rows) {
      for (let seatNum = 1; seatNum <= seatsPerRow; seatNum++) {
        const seatId = `${row}${seatNum}`;
        const isOccupied = Math.random() < 0.2; // 20% chance of being occupied
        seats.push({
          id: seatId,
          row,
          number: seatNum,
          isOccupied,
          isSelected: selectedSeats.includes(seatId)
        });
      }
    }
    return seats;
  };

  const seats = generateSeats();
  const availableTimings = [
    { time: "02:30 PM", available: true },
    { time: "05:30 PM", available: true }
  ];

  const handleSeatClick = (seatId: string, isOccupied: boolean) => {
    if (isOccupied) return;

    setSelectedSeats(prev => {
      if (prev.includes(seatId)) {
        return prev.filter(id => id !== seatId);
      } else {
        return [...prev, seatId];
      }
    });
  };

  const handleBooking = () => {
    if (selectedSeats.length === 0) {
      toast.error("Please select at least one seat");
      return;
    }
    
    toast.success(`Booking confirmed for seats: ${selectedSeats.join(", ")}`);
    navigate("/my-bookings");
  };

  const totalPrice = selectedSeats.length * seatPrice;

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-purple-900 to-slate-900">
      <Navbar />
      
      <div className="pt-32 px-8 md:px-16 lg:px-24 pb-16">
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-8">
          {/* Seat Selection */}
          <div className="lg:col-span-3">
            <div className="mb-8">
              <h1 className="text-3xl font-bold text-white mb-2">Select your seat</h1>
              <p className="text-gray-400">Choose your preferred seats for the best movie experience</p>
            </div>

            {/* Screen */}
            <div className="mb-8">
              <div className="w-full h-4 bg-gradient-to-r from-transparent via-red-600 to-transparent rounded-full mb-2"></div>
              <p className="text-center text-gray-400 text-sm">SCREEN SIDE</p>
            </div>

            {/* Seat Map */}
            <div className="bg-slate-800/30 p-8 rounded-lg">
              <div className="grid grid-cols-9 gap-2 max-w-2xl mx-auto">
                {seats.map((seat) => (
                  <button
                    key={seat.id}
                    onClick={() => handleSeatClick(seat.id, seat.isOccupied)}
                    disabled={seat.isOccupied}
                    className={`
                      w-8 h-8 rounded text-xs font-medium transition-all duration-200
                      ${seat.isOccupied 
                        ? 'bg-gray-600 text-gray-400 cursor-not-allowed' 
                        : seat.isSelected
                          ? 'bg-red-600 text-white scale-110'
                          : 'bg-slate-700 text-white hover:bg-slate-600 hover:scale-105'
                      }
                    `}
                  >
                    {seat.id}
                  </button>
                ))}
              </div>

              {/* Legend */}
              <div className="flex justify-center gap-8 mt-8 text-sm">
                <div className="flex items-center gap-2">
                  <div className="w-4 h-4 bg-slate-700 rounded"></div>
                  <span className="text-gray-300">Available</span>
                </div>
                <div className="flex items-center gap-2">
                  <div className="w-4 h-4 bg-red-600 rounded"></div>
                  <span className="text-gray-300">Selected</span>
                </div>
                <div className="flex items-center gap-2">
                  <div className="w-4 h-4 bg-gray-600 rounded"></div>
                  <span className="text-gray-300">Occupied</span>
                </div>
              </div>
            </div>
          </div>

          {/* Booking Summary */}
          <div className="lg:col-span-1">
            <Card className="bg-slate-800/50 border-slate-700 sticky top-8">
              <CardContent className="p-6">
                <h3 className="text-xl font-bold text-white mb-4">Available Timings</h3>
                
                <div className="space-y-3 mb-6">
                  {availableTimings.map((timing) => (
                    <Button
                      key={timing.time}
                      variant="outline"
                      className="w-full justify-start border-slate-600 text-white hover:bg-slate-700"
                    >
                      <span className="mr-2">🕐</span>
                      {timing.time}
                    </Button>
                  ))}
                </div>

                <div className="border-t border-slate-700 pt-6">
                  <h4 className="text-lg font-semibold text-white mb-4">Booking Summary</h4>
                  
                  <div className="space-y-3 text-sm">
                    <div className="flex justify-between text-gray-300">
                      <span>Movie:</span>
                      <span>The Accountant²</span>
                    </div>
                    <div className="flex justify-between text-gray-300">
                      <span>Date:</span>
                      <span>Tue, June 10</span>
                    </div>
                    <div className="flex justify-between text-gray-300">
                      <span>Time:</span>
                      <span>11:30 PM</span>
                    </div>
                    <div className="flex justify-between text-gray-300">
                      <span>Total Tickets:</span>
                      <span>{selectedSeats.length}</span>
                    </div>
                    {selectedSeats.length > 0 && (
                      <div className="flex justify-between text-gray-300">
                        <span>Seat Numbers:</span>
                        <span>{selectedSeats.join(", ")}</span>
                      </div>
                    )}
                  </div>

                  <div className="border-t border-slate-700 mt-4 pt-4">
                    <div className="flex justify-between text-white font-semibold text-lg">
                      <span>Total:</span>
                      <span>${totalPrice}</span>
                    </div>
                  </div>

                  <Button 
                    onClick={handleBooking}
                    disabled={selectedSeats.length === 0}
                    className="w-full mt-6 bg-red-600 hover:bg-red-700 text-white py-3 rounded-full font-semibold disabled:opacity-50"
                  >
                    Book Now
                  </Button>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </div>
  );
};

export default SeatSelection;
