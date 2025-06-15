
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

interface SeatSelectorProps {
  availableSeats: string[];
  occupiedSeats: string[];
  onSeatsChange: (selectedSeats: string[]) => void;
  ticketPrice: number;
}

export const SeatSelector = ({ availableSeats, occupiedSeats, onSeatsChange, ticketPrice }: SeatSelectorProps) => {
  const [selectedSeats, setSelectedSeats] = useState<string[]>([]);

  const rows = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J'];
  const seatsPerRow = 9;

  const handleSeatClick = (seatId: string) => {
    if (occupiedSeats.includes(seatId)) return;

    let newSelectedSeats;
    if (selectedSeats.includes(seatId)) {
      newSelectedSeats = selectedSeats.filter(seat => seat !== seatId);
    } else {
      newSelectedSeats = [...selectedSeats, seatId];
    }
    
    setSelectedSeats(newSelectedSeats);
    onSeatsChange(newSelectedSeats);
  };

  const getSeatStatus = (seatId: string) => {
    if (occupiedSeats.includes(seatId)) return 'occupied';
    if (selectedSeats.includes(seatId)) return 'selected';
    if (availableSeats.includes(seatId)) return 'available';
    return 'unavailable';
  };

  const getSeatClass = (status: string) => {
    const baseClass = "w-8 h-8 rounded-t-lg border-2 text-xs font-medium transition-all duration-200 ";
    switch (status) {
      case 'available':
        return baseClass + "bg-gray-200 border-gray-300 hover:bg-blue-100 hover:border-blue-300 cursor-pointer";
      case 'selected':
        return baseClass + "bg-red-500 border-red-600 text-white cursor-pointer";
      case 'occupied':
        return baseClass + "bg-gray-500 border-gray-600 text-white cursor-not-allowed";
      default:
        return baseClass + "bg-gray-100 border-gray-200 cursor-not-allowed opacity-50";
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Select Your Seats</CardTitle>
      </CardHeader>
      <CardContent>
        {/* Screen */}
        <div className="mb-8">
          <div className="w-full h-4 bg-gradient-to-r from-gray-300 via-gray-400 to-gray-300 rounded-full mb-2"></div>
          <p className="text-center text-sm text-gray-600">SCREEN</p>
        </div>

        {/* Seating Chart */}
        <div className="space-y-3 mb-6">
          {rows.map((row) => (
            <div key={row} className="flex items-center justify-center space-x-2">
              <span className="w-6 text-center font-medium text-gray-600">{row}</span>
              <div className="flex space-x-1">
                {Array.from({ length: seatsPerRow }, (_, i) => {
                  const seatId = `${row}${i + 1}`;
                  const status = getSeatStatus(seatId);
                  return (
                    <button
                      key={seatId}
                      className={getSeatClass(status)}
                      onClick={() => handleSeatClick(seatId)}
                      disabled={status === 'occupied' || status === 'unavailable'}
                    >
                      {i + 1}
                    </button>
                  );
                })}
              </div>
              <span className="w-6 text-center font-medium text-gray-600">{row}</span>
            </div>
          ))}
        </div>

        {/* Legend */}
        <div className="flex justify-center space-x-6 mb-6">
          <div className="flex items-center space-x-2">
            <div className="w-4 h-4 bg-gray-200 border border-gray-300 rounded-t"></div>
            <span className="text-sm">Available</span>
          </div>
          <div className="flex items-center space-x-2">
            <div className="w-4 h-4 bg-red-500 border border-red-600 rounded-t"></div>
            <span className="text-sm">Selected</span>
          </div>
          <div className="flex items-center space-x-2">
            <div className="w-4 h-4 bg-gray-500 border border-gray-600 rounded-t"></div>
            <span className="text-sm">Occupied</span>
          </div>
        </div>

        {/* Summary */}
        {selectedSeats.length > 0 && (
          <div className="bg-gray-50 p-4 rounded-lg">
            <div className="flex justify-between items-center">
              <div>
                <p className="font-medium">Selected Seats: {selectedSeats.join(', ')}</p>
                <p className="text-sm text-gray-600">{selectedSeats.length} seat(s)</p>
              </div>
              <div className="text-right">
                <p className="text-2xl font-bold text-red-600">
                  ${(selectedSeats.length * ticketPrice).toFixed(2)}
                </p>
                <p className="text-sm text-gray-600">${ticketPrice} per seat</p>
              </div>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
};
