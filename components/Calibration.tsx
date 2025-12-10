import React from 'react';
import { RefreshCcw, CheckCircle } from 'lucide-react';

interface CalibrationProps {
  threshold: number;
  setThreshold: (val: number) => void;
  processedImage: string | null;
  pupilArea: number;
  onComplete: () => void;
}

const Calibration: React.FC<CalibrationProps> = ({ 
  threshold, 
  setThreshold, 
  processedImage, 
  pupilArea,
  onComplete 
}) => {
  return (
    <div className="flex flex-col items-center justify-center h-full p-8 space-y-8 max-w-2xl mx-auto">
      <div className="text-center space-y-2">
        <h2 className="text-3xl font-bold text-white">Calibration</h2>
        <p className="text-gray-400">
          We use contrast to detect your pupil. Adjust the slider until the 
          <span className="text-red-500 font-bold mx-1">RED</span> 
          pixels cover <strong>only</strong> your pupil (the dark center of your eye).
        </p>
      </div>

      <div className="flex gap-8 items-start w-full bg-neutral-800 p-6 rounded-xl border border-neutral-700">
        <div className="flex-1 space-y-4">
          <label className="block text-sm font-medium text-gray-300">
            Detection Threshold: {threshold}
          </label>
          <input
            type="range"
            min="0"
            max="150"
            value={threshold}
            onChange={(e) => setThreshold(Number(e.target.value))}
            className="w-full h-2 bg-neutral-600 rounded-lg appearance-none cursor-pointer accent-blue-500"
          />
          <p className="text-xs text-gray-500">
            Lower = stricter (only darkest pixels). Higher = looser.
          </p>
        </div>

        <div className="flex flex-col items-center space-y-2">
          <div className="w-32 h-24 bg-black rounded overflow-hidden border-2 border-neutral-600 relative">
            {processedImage ? (
              <img src={processedImage} alt="Eye analysis" className="w-full h-full object-contain" />
            ) : (
              <div className="flex items-center justify-center h-full text-xs text-gray-500">No Eye Detected</div>
            )}
          </div>
          <div className="font-mono text-xs text-blue-400">
            Area: {pupilArea} px
          </div>
        </div>
      </div>

      <div className="bg-blue-900/30 border border-blue-800 p-4 rounded-lg text-sm text-blue-200">
        <h3 className="font-bold mb-1 flex items-center gap-2">
           <RefreshCcw className="w-4 h-4" /> Important Tips
        </h3>
        <ul className="list-disc pl-5 space-y-1">
            <li>Ensure your face is evenly lit. Avoid strong shadows.</li>
            <li>Position yourself so your eyes are level with the camera.</li>
            <li>Keep your head still during the experiment.</li>
            <li>The experiment takes about 2 minutes.</li>
        </ul>
      </div>

      <button
        onClick={onComplete}
        className="px-8 py-3 bg-white text-black font-bold rounded-full hover:bg-gray-200 transition-colors flex items-center gap-2"
      >
        <CheckCircle className="w-5 h-5" />
        Start Experiment
      </button>
    </div>
  );
};

export default Calibration;