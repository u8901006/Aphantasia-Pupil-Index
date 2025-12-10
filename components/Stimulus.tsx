import React from 'react';
import { Condition, Phase } from '../types';

interface StimulusProps {
  phase: Phase;
  condition: Condition;
}

const Stimulus: React.FC<StimulusProps> = ({ phase, condition }) => {
  // Paper Specification:
  // Background: Grey (26 cd/m2) -> approx #404040 in sRGB
  // Bright Stimuli: White (117 cd/m2) -> #FFFFFF
  // Dark Stimuli: Black (1 cd/m2) -> #000000
  // Fixation: White on Black for Rest, White on Grey for Baseline

  // Tailwind colors:
  // neutral-800 is approx dark grey
  // neutral-950 is black
  
  if (phase === Phase.REST) {
    // Rest Phase: Black screen with fixation cross
    return (
      <div className="w-full h-full bg-black flex items-center justify-center">
        <div className="relative w-8 h-8">
            <div className="absolute top-1/2 left-0 w-full h-1 bg-white -translate-y-1/2"></div>
            <div className="absolute left-1/2 top-0 h-full w-1 bg-white -translate-x-1/2"></div>
        </div>
      </div>
    );
  }

  // Main Background
  return (
    <div className="w-full h-full bg-[#595959] flex items-center justify-center">
      {phase === Phase.BASELINE && (
        <div className="relative w-8 h-8 opacity-50">
            <div className="absolute top-1/2 left-0 w-full h-1 bg-white -translate-y-1/2"></div>
            <div className="absolute left-1/2 top-0 h-full w-1 bg-white -translate-x-1/2"></div>
        </div>
      )}

      {phase === Phase.PERCEPTION && (
        <div className="animate-in fade-in duration-200">
           {/* Single Triangle Stimulus */}
           <svg width="400" height="400" viewBox="0 0 100 100" className="drop-shadow-xl">
              <polygon 
                points="50,15 90,85 10,85" 
                fill={condition === Condition.BRIGHT ? 'white' : 'black'} 
              />
           </svg>
        </div>
      )}

      {phase === Phase.IMAGERY && (
         <div className="text-gray-400 text-sm font-mono absolute bottom-10 animate-pulse">
            imagining...
         </div>
      )}
    </div>
  );
};

export default Stimulus;