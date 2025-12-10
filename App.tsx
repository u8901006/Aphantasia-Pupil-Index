import React, { useState, useEffect, useRef, useCallback } from 'react';
import Webcam from 'react-webcam';
import { AppState, Phase, Condition, PupilDataPoint, TrialResult } from './types';
import { calculatePupilMetric } from './services/pupilService';
import Calibration from './components/Calibration';
import Stimulus from './components/Stimulus';
import ResultsChart from './components/ResultsChart';
import { Eye, Play, SkipForward, AlertTriangle } from 'lucide-react';

// Use global types for MediaPipe libraries loaded via script tags
declare global {
  interface Window {
    Camera: any;
    FaceMesh: any;
  }
}

const TRIALS_PER_CONDITION = 3; // Kept low for demo purposes. Real experiment uses more.

function App() {
  // State
  const [appState, setAppState] = useState<AppState>(AppState.INTRO);
  const [phase, setPhase] = useState<Phase>(Phase.IDLE);
  const [currentCondition, setCurrentCondition] = useState<Condition>(Condition.BRIGHT);
  const [trialCount, setTrialCount] = useState(0);
  const [threshold, setThreshold] = useState(40);
  
  // Data
  const [pupilArea, setPupilArea] = useState(0);
  const [processedEyeImg, setProcessedEyeImg] = useState<string | null>(null);
  const [currentTrialData, setCurrentTrialData] = useState<PupilDataPoint[]>([]);
  const [results, setResults] = useState<TrialResult[]>([]);
  
  // Refs
  const webcamRef = useRef<Webcam>(null);
  const faceMeshRef = useRef<any>(null);
  const cameraRef = useRef<any>(null);
  const audioContextRef = useRef<AudioContext | null>(null);

  // Audio Beep Helper
  const playBeep = useCallback(() => {
    if (!audioContextRef.current) {
      audioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)();
    }
    const ctx = audioContextRef.current;
    if (ctx.state === 'suspended') ctx.resume();

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    
    osc.type = 'sine';
    osc.frequency.setValueAtTime(800, ctx.currentTime);
    gain.gain.setValueAtTime(0.1, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.15);
    
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.2);
  }, []);

  // MediaPipe Setup
  useEffect(() => {
    // Access global FaceMesh from the script tag
    const FaceMeshClass = (window as any).FaceMesh;
    const CameraClass = (window as any).Camera;

    if (!FaceMeshClass || !CameraClass) {
      console.error("MediaPipe libraries not loaded");
      return;
    }

    const faceMesh = new FaceMeshClass({
      // IMPORTANT: Must match the version in index.html exactly to avoid WASM errors
      locateFile: (file: string) => `https://cdn.jsdelivr.net/npm/@mediapipe/face_mesh@0.4.1633559619/${file}`,
    });

    faceMesh.setOptions({
      maxNumFaces: 1,
      refineLandmarks: true,
      minDetectionConfidence: 0.5,
      minTrackingConfidence: 0.5,
    });

    faceMesh.onResults((results: any) => {
      if (webcamRef.current && webcamRef.current.video) {
        const video = webcamRef.current.video;
        const metric = calculatePupilMetric(video, results, threshold);
        
        setPupilArea(metric.area);
        // Only update image preview during calibration to save performance
        if (appState === AppState.CALIBRATION) {
          setProcessedEyeImg(metric.processedImage);
        }

        // Record Data if Experimenting
        if (appState === AppState.EXPERIMENT && phase !== Phase.IDLE && phase !== Phase.RATING) {
           setCurrentTrialData(prev => [...prev, {
             timestamp: Date.now(),
             pupilArea: metric.area,
             phase,
             condition: currentCondition
           }]);
        }
      }
    });

    faceMeshRef.current = faceMesh;

    if (webcamRef.current && webcamRef.current.video && !cameraRef.current) {
      const camera = new CameraClass(webcamRef.current.video, {
        onFrame: async () => {
          // Add safety check for video readiness
          if (
            webcamRef.current?.video && 
            webcamRef.current.video.readyState === 4 &&
            faceMeshRef.current
          ) {
            try {
              await faceMeshRef.current.send({ image: webcamRef.current.video });
            } catch (error) {
              // Silently catch frame errors to prevent crash loops
              console.warn("Frame processing skipped", error);
            }
          }
        },
        width: 640,
        height: 480,
      });
      camera.start();
      cameraRef.current = camera;
    }

    // Cleanup function
    return () => {
       // We don't stop the camera here to avoid re-initialization lag, 
       // but in a full app you might want to.
    };
  }, [threshold, appState, phase, currentCondition]);

  // Experiment Logic
  useEffect(() => {
    if (appState !== AppState.EXPERIMENT) return;

    let timeout: ReturnType<typeof setTimeout>;

    const runTrial = async () => {
       // 1. BASELINE (1s)
       setPhase(Phase.BASELINE);
       await new Promise(r => setTimeout(r, 1000));

       // 2. PERCEPTION (5s)
       setPhase(Phase.PERCEPTION);
       await new Promise(r => setTimeout(r, 5000));

       // 3. REST (8s)
       setPhase(Phase.REST);
       await new Promise(r => setTimeout(r, 8000));

       // 4. IMAGERY (6s)
       playBeep(); // Beep 1
       await new Promise(r => setTimeout(r, 1000)); // Paper says beep at 1s into imagery period? Or before?
       // Paper: "Cued via two auditory beeps... 1s into the grey screen period"
       // We will cue at start of Imagery phase.
       setPhase(Phase.IMAGERY);
       
       await new Promise(r => setTimeout(r, 5000)); // 5s of pure imagery

       // 5. RATING
       setPhase(Phase.RATING);
    };

    if (phase === Phase.IDLE) {
       setCurrentTrialData([]);
       // Determine condition
       const isBright = Math.random() > 0.5;
       setCurrentCondition(isBright ? Condition.BRIGHT : Condition.DARK);
       runTrial();
    }

    return () => clearTimeout(timeout);
  }, [appState, phase, playBeep]);

  const handleRating = (rating: number) => {
    setResults(prev => [...prev, {
      id: trialCount,
      condition: currentCondition,
      vividness: rating,
      data: currentTrialData
    }]);

    if (trialCount + 1 >= TRIALS_PER_CONDITION * 2) {
      setAppState(AppState.RESULTS);
    } else {
      setTrialCount(prev => prev + 1);
      setPhase(Phase.IDLE);
    }
  };

  return (
    <div className="min-h-screen bg-[#1a1a1a] text-white flex flex-col">
      {/* Hidden Webcam for processing */}
      <Webcam
        ref={webcamRef}
        className="absolute opacity-0 pointer-events-none"
        width={640}
        height={480}
        screenshotFormat="image/jpeg"
        videoConstraints={{ facingMode: "user" }}
      />

      {/* Main Content Area */}
      <main className="flex-1 relative">
        
        {/* Intro Screen */}
        {appState === AppState.INTRO && (
          <div className="flex flex-col items-center justify-center h-full p-6 text-center max-w-2xl mx-auto space-y-6">
            <div className="bg-blue-600 p-4 rounded-full mb-4">
              <Eye className="w-12 h-12 text-white" />
            </div>
            <h1 className="text-4xl font-bold tracking-tight">Aphantasia Pupil Index</h1>
            <p className="text-gray-400 text-lg">
              This experiment uses your webcam to replicate the 2022 study by Kay et al. 
              We will measure how your pupils respond when you <em>imagine</em> bright and dark objects.
            </p>
            
            <div className="bg-neutral-800 p-6 rounded-lg text-left w-full space-y-4 border border-neutral-700">
               <h3 className="font-bold text-blue-400">Requirements:</h3>
               <ul className="list-disc pl-5 space-y-2 text-sm text-gray-300">
                 <li>A working webcam.</li>
                 <li>Consistent room lighting (dim is better).</li>
                 <li>Keep your head steady.</li>
                 <li>Permissions to use camera.</li>
               </ul>
            </div>

            <button 
              onClick={() => setAppState(AppState.CALIBRATION)}
              className="bg-white text-black px-8 py-3 rounded-full font-bold text-lg hover:bg-gray-200 transition-colors flex items-center gap-2"
            >
              Start Calibration <Play className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Calibration Screen */}
        {appState === AppState.CALIBRATION && (
          <Calibration
            threshold={threshold}
            setThreshold={setThreshold}
            processedImage={processedEyeImg}
            pupilArea={pupilArea}
            onComplete={() => {
              setAppState(AppState.EXPERIMENT);
              setPhase(Phase.IDLE);
            }}
          />
        )}

        {/* Experiment Screen */}
        {appState === AppState.EXPERIMENT && (
          <div className="w-full h-full relative">
            {phase === Phase.RATING ? (
              <div className="absolute inset-0 bg-neutral-900 flex flex-col items-center justify-center space-y-8 z-50">
                <h2 className="text-2xl font-bold">How vivid was that image?</h2>
                <div className="grid grid-cols-4 gap-4">
                  {[1, 2, 3, 4].map(r => (
                    <button
                      key={r}
                      onClick={() => handleRating(r)}
                      className="w-24 h-24 rounded-xl bg-neutral-800 border-2 border-neutral-700 hover:border-blue-500 hover:bg-neutral-700 text-2xl font-bold transition-all"
                    >
                      {r}
                    </button>
                  ))}
                </div>
                <div className="flex justify-between w-full max-w-md text-sm text-gray-500 px-4">
                  <span>No Image</span>
                  <span>Perfectly Clear</span>
                </div>
              </div>
            ) : (
              <Stimulus phase={phase} condition={currentCondition} />
            )}

            {/* Status Overlay */}
            <div className="absolute top-4 right-4 bg-black/50 px-4 py-2 rounded-full text-xs font-mono border border-white/10">
               Trial: {trialCount + 1} | Phase: {phase} | Pupil: {pupilArea}
            </div>
          </div>
        )}

        {/* Results Screen */}
        {appState === AppState.RESULTS && (
           <div className="flex flex-col items-center min-h-screen p-8 max-w-4xl mx-auto space-y-8">
             <h1 className="text-3xl font-bold">Your Results</h1>
             
             <ResultsChart results={results} />

             <div className="grid md:grid-cols-2 gap-6 w-full">
               <div className="bg-neutral-800 p-6 rounded-xl border border-neutral-700">
                  <h3 className="font-bold text-lg mb-2">The Theory</h3>
                  <p className="text-sm text-gray-400">
                    <strong>Phantasia (Visualizers):</strong> Pupils typically constrict when imagining bright objects and dilate when imagining dark objects, similar to actually seeing them.
                  </p>
                  <div className="h-4"></div>
                  <p className="text-sm text-gray-400">
                    <strong>Aphantasia (Non-visualizers):</strong> Research suggests pupils do not change size based on the <em>content</em> of the imagery, as the visual cortex is not simulating the light.
                  </p>
               </div>

               <div className="bg-neutral-800 p-6 rounded-xl border border-neutral-700">
                  <h3 className="font-bold text-lg mb-2">Interpretation</h3>
                  <div className="flex items-start gap-3">
                    <AlertTriangle className="w-6 h-6 text-yellow-500 flex-shrink-0" />
                    <p className="text-xs text-gray-400">
                      <strong>Webcam Limitation:</strong> Standard webcams have low resolution and no infrared. This tool estimates pupil size based on visible light contrast (the "darkness" of your eye). It is much noisier than the lab equipment used in the Kay et al. study.
                    </p>
                  </div>
                  <p className="mt-4 text-sm">
                    If your lines overlap significantly, it could indicate Aphantasia OR that the lighting/camera wasn't precise enough to capture the micro-movements.
                  </p>
               </div>
             </div>

             <button
               onClick={() => window.location.reload()}
               className="flex items-center gap-2 text-gray-400 hover:text-white transition-colors"
             >
               <SkipForward className="w-4 h-4" /> Restart
             </button>
           </div>
        )}
      </main>
    </div>
  );
}

export default App;