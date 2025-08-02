
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

interface SeatSelectorProps {
  availableSeats: string[];
  occupiedSeats: string[];
  selectedSeats: string[];
  onSeatsChange: (selectedSeats: string[]) => void;
  ticketPrice: number;
}

export const SeatSelector = ({ availableSeats, occupiedSeats, selectedSeats, onSeatsChange, ticketPrice }: SeatSelectorProps) => {
  const rows = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J']; // Only A-J rows
  const seatsPerRow = 9;

  // Debug logging
  console.log("🎬 SeatSelector received data:", {
    availableSeats: availableSeats?.length || 0,
    occupiedSeats: occupiedSeats?.length || 0,
    selectedSeats: selectedSeats?.length || 0,
    occupiedSeatsList: occupiedSeats,
    availableSeatsList: availableSeats
  });

  const handleSeatClick = (seatId: string) => {
    // Validate seat ID format (only A-J rows)
    const row = seatId[0];
    if (row < 'A' || row > 'J') {
      console.warn(`⚠️ Invalid seat row: ${seatId}`);
      return;
    }

    if (occupiedSeats.includes(seatId)) return;
    if (!availableSeats.includes(seatId)) return;

    let newSelectedSeats;
    if (selectedSeats.includes(seatId)) {
      newSelectedSeats = selectedSeats.filter(seat => seat !== seatId);
    } else {
      newSelectedSeats = [...selectedSeats, seatId];
    }
    
    onSeatsChange(newSelectedSeats);
  };

  const getSeatStatus = (seatId: string) => {
    // Validate seat ID format
    const row = seatId[0];
    if (row < 'A' || row > 'J') {
      return 'unavailable'; // Invalid seat
    }

    if (occupiedSeats.includes(seatId)) return 'occupied';
    if (selectedSeats.includes(seatId)) return 'selected';
    if (availableSeats.includes(seatId)) return 'available';
    return 'unavailable';
  };

  const getSeatClass = (status: string) => {
    const baseClass = "w-10 h-10 rounded-lg border-2 text-xs font-medium transition-all duration-200 flex items-center justify-center ";
    switch (status) {
      case 'available':
        return baseClass + "bg-slate-600 border-slate-500 text-slate-300 hover:bg-slate-500 hover:border-slate-400 cursor-pointer hover:scale-105";
      case 'selected':
        return baseClass + "bg-red-600 border-red-500 text-white cursor-pointer shadow-lg shadow-red-600/30";
      case 'occupied':
        return baseClass + "bg-slate-400 border-slate-300 text-slate-600 cursor-not-allowed";
      default:
        return baseClass + "bg-slate-700 border-slate-600 cursor-not-allowed opacity-50";
    }
  };

  return (
    <div className="bg-slate-800/50 border border-slate-700 rounded-lg p-6" data-seat-selector="true">
      {/* Screen */}
      <div className="mb-12">
        <div className="w-full max-w-4xl mx-auto">
          <div className="h-6 bg-gradient-to-r from-transparent via-slate-300 to-transparent rounded-full mb-4 relative">
            <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white to-transparent opacity-50 rounded-full"></div>
          </div>
          <p className="text-center text-sm text-slate-300 font-medium">SCREEN</p>
        </div>
      </div>

      {/* Seating Chart */}
      <div className="space-y-4 mb-8">
        {rows.map((row) => (
          <div key={row} className="flex items-center justify-center gap-4">
            <span className="w-8 text-center font-bold text-slate-300 text-lg">{row}</span>
            <div className="flex gap-2">
              {Array.from({ length: Math.floor(seatsPerRow / 2) }, (_, i) => {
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
            {/* Aisle gap */}
            <div className="w-8"></div>
            <div className="flex gap-2">
              {Array.from({ length: Math.ceil(seatsPerRow / 2) }, (_, i) => {
                const seatIndex = Math.floor(seatsPerRow / 2) + i + 1;
                const seatId = `${row}${seatIndex}`;
                const status = getSeatStatus(seatId);
                return (
                  <button
                    key={seatId}
                    className={getSeatClass(status)}
                    onClick={() => handleSeatClick(seatId)}
                    disabled={status === 'occupied' || status === 'unavailable'}
                  >
                    {seatIndex}
                  </button>
                );
              })}
            </div>
            <span className="w-8 text-center font-bold text-slate-300 text-lg">{row}</span>
          </div>
        ))}
      </div>

      {/* Legend */}
      <div className="flex justify-center gap-8 mb-6 flex-wrap">
        <div className="flex items-center gap-2">
          <div className="w-6 h-6 bg-slate-600 border border-slate-500 rounded-lg"></div>
          <span className="text-sm text-slate-300">Available</span>
        </div>
        <div className="flex items-center gap-2">
          <div className="w-6 h-6 bg-red-600 border border-red-500 rounded-lg"></div>
          <span className="text-sm text-slate-300">Selected</span>
        </div>
        <div className="flex items-center gap-2">
          <div className="w-6 h-6 bg-slate-400 border border-slate-300 rounded-lg"></div>
          <span className="text-sm text-slate-300">Occupied</span>
        </div>
      </div>

      {/* Summary */}
      {selectedSeats.length > 0 && (
        <div className="bg-slate-700/50 border border-slate-600 p-6 rounded-lg">
          <div className="flex justify-between items-center">
            <div>
              <p className="font-semibold text-white text-lg">Selected Seats: {selectedSeats.join(', ')}</p>
              <p className="text-sm text-slate-300">{selectedSeats.length} seat(s) selected</p>
            </div>
            <div className="text-right">
              <p className="text-3xl font-bold text-red-400">
                ${(selectedSeats.length * ticketPrice).toFixed(2)}
              </p>
              <p className="text-sm text-slate-300">${ticketPrice} per seat</p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
