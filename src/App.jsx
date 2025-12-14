import React, { useState, useRef, useEffect } from 'react';
import { Video, Mic, Square, Download, Play, Pause, Trash2, Monitor } from 'lucide-react';

export default function App() {
  const [isRecording, setIsRecording] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [recordedVideoURL, setRecordedVideoURL] = useState(null);
  const [recordingTime, setRecordingTime] = useState(0);
  const [stream, setStream] = useState(null);
  
  const mediaRecorderRef = useRef(null);
  const chunksRef = useRef([]);
  const timerRef = useRef(null);
  const videoPreviewRef = useRef(null);
  const livePreviewRef = useRef(null);

  useEffect(() => {
    return () => {
      if (stream) {
        stream.getTracks().forEach(track => track.stop());
      }
      if (timerRef.current) {
        clearInterval(timerRef.current);
      }
    };
  }, [stream]);

  const startRecording = async () => {
    try {
      chunksRef.current = [];
      setRecordedVideoURL(null);
      
      const screenStream = await navigator.mediaDevices.getDisplayMedia({
        video: { 
          mediaSource: 'screen',
          width: { ideal: 1920 },
          height: { ideal: 1080 }
        },
        audio: true
      });

      let audioStream;
      try {
        audioStream = await navigator.mediaDevices.getUserMedia({
          audio: {
            echoCancellation: true,
            noiseSuppression: true,
            sampleRate: 44100
          }
        });
      } catch (audioErr) {
        console.warn('Microphone access denied, continuing with screen audio only');
      }

      const tracks = [...screenStream.getVideoTracks()];
      
      if (screenStream.getAudioTracks().length > 0) {
        tracks.push(...screenStream.getAudioTracks());
      }
      
      if (audioStream && audioStream.getAudioTracks().length > 0) {
        tracks.push(...audioStream.getAudioTracks());
      }

      const combinedStream = new MediaStream(tracks);
      setStream(combinedStream);

      if (livePreviewRef.current) {
        livePreviewRef.current.srcObject = combinedStream;
      }

      const options = { mimeType: 'video/webm;codecs=vp9,opus' };
      if (!MediaRecorder.isTypeSupported(options.mimeType)) {
        options.mimeType = 'video/webm;codecs=vp8,opus';
      }
      if (!MediaRecorder.isTypeSupported(options.mimeType)) {
        options.mimeType = 'video/webm';
      }

      mediaRecorderRef.current = new MediaRecorder(combinedStream, options);

      mediaRecorderRef.current.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) {
          chunksRef.current.push(event.data);
        }
      };

      mediaRecorderRef.current.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: 'video/webm' });
        const url = URL.createObjectURL(blob);
        setRecordedVideoURL(url);
        
        combinedStream.getTracks().forEach(track => track.stop());
        setStream(null);
        
        if (livePreviewRef.current) {
          livePreviewRef.current.srcObject = null;
        }
      };

      screenStream.getVideoTracks()[0].onended = () => {
        stopRecording();
      };

      mediaRecorderRef.current.start(1000);
      setIsRecording(true);
      setRecordingTime(0);

      timerRef.current = setInterval(() => {
        setRecordingTime(prev => prev + 1);
      }, 1000);

    } catch (error) {
      console.error('Error starting recording:', error);
      alert('Failed to start recording. Please ensure you grant screen and microphone permissions.');
    }
  };

  const pauseRecording = () => {
    if (mediaRecorderRef.current && isRecording && !isPaused) {
      mediaRecorderRef.current.pause();
      setIsPaused(true);
      clearInterval(timerRef.current);
    }
  };

  const resumeRecording = () => {
    if (mediaRecorderRef.current && isRecording && isPaused) {
      mediaRecorderRef.current.resume();
      setIsPaused(false);
      timerRef.current = setInterval(() => {
        setRecordingTime(prev => prev + 1);
      }, 1000);
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.stop();
      setIsRecording(false);
      setIsPaused(false);
      clearInterval(timerRef.current);
    }
  };

  const downloadRecording = () => {
    if (recordedVideoURL) {
      const a = document.createElement('a');
      a.href = recordedVideoURL;
      a.download = `clueso-recording-${Date.now()}.webm`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
    }
  };

  const deleteRecording = () => {
    if (recordedVideoURL) {
      URL.revokeObjectURL(recordedVideoURL);
      setRecordedVideoURL(null);
      setRecordingTime(0);
    }
  };

  const formatTime = (seconds) => {
    const hrs = Math.floor(seconds / 3600);
    const mins = Math.floor((seconds % 3600) / 60);
    const secs = seconds % 60;
    return `${hrs.toString().padStart(2, '0')}:${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-purple-50 via-blue-50 to-pink-50 p-4 md:p-8">
      <div className="max-w-5xl mx-auto">
        <div className="text-center mb-8">
          <div className="flex items-center justify-center gap-3 mb-3">
            <Video className="w-10 h-10 text-purple-600" />
            <h1 className="text-4xl font-bold bg-gradient-to-r from-purple-600 to-blue-600 bg-clip-text text-transparent">
              Clueso Clone
            </h1>
          </div>
          <p className="text-gray-600 text-lg">Screen & Voice Recording Tool</p>
        </div>

        <div className="bg-white rounded-2xl shadow-xl p-6 md:p-8 mb-6">
          <div className="relative bg-gray-900 rounded-xl overflow-hidden mb-6" style={{ aspectRatio: '16/9' }}>
            {isRecording ? (
              <>
                <video
                  ref={livePreviewRef}
                  autoPlay
                  muted
                  playsInline
                  className="w-full h-full object-contain"
                />
                <div className="absolute top-4 right-4 flex items-center gap-3">
                  <div className="bg-red-500 text-white px-4 py-2 rounded-full font-semibold flex items-center gap-2 animate-pulse">
                    <div className="w-3 h-3 bg-white rounded-full" />
                    REC {formatTime(recordingTime)}
                  </div>
                </div>
              </>
            ) : recordedVideoURL ? (
              <video
                ref={videoPreviewRef}
                src={recordedVideoURL}
                controls
                className="w-full h-full object-contain"
              />
            ) : (
              <div className="flex items-center justify-center h-full">
                <div className="text-center text-gray-400">
                  <Monitor className="w-20 h-20 mx-auto mb-4 opacity-50" />
                  <p className="text-xl">No recording yet</p>
                  <p className="text-sm mt-2">Click "Start Recording" to begin</p>
                </div>
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-center gap-3">
            {!isRecording && !recordedVideoURL && (
              <button
                onClick={startRecording}
                className="flex items-center gap-2 bg-gradient-to-r from-purple-600 to-blue-600 text-white px-8 py-4 rounded-xl font-semibold text-lg hover:shadow-lg transform hover:scale-105 transition-all"
              >
                <Video className="w-6 h-6" />
                Start Recording
              </button>
            )}

            {isRecording && (
              <>
                {!isPaused ? (
                  <button
                    onClick={pauseRecording}
                    className="flex items-center gap-2 bg-yellow-500 text-white px-6 py-3 rounded-xl font-semibold hover:bg-yellow-600 transition-all"
                  >
                    <Pause className="w-5 h-5" />
                    Pause
                  </button>
                ) : (
                  <button
                    onClick={resumeRecording}
                    className="flex items-center gap-2 bg-green-500 text-white px-6 py-3 rounded-xl font-semibold hover:bg-green-600 transition-all"
                  >
                    <Play className="w-5 h-5" />
                    Resume
                  </button>
                )}
                
                <button
                  onClick={stopRecording}
                  className="flex items-center gap-2 bg-red-500 text-white px-6 py-3 rounded-xl font-semibold hover:bg-red-600 transition-all"
                >
                  <Square className="w-5 h-5" />
                  Stop
                </button>
              </>
            )}

            {recordedVideoURL && (
              <>
                <button
                  onClick={downloadRecording}
                  className="flex items-center gap-2 bg-gradient-to-r from-green-600 to-emerald-600 text-white px-6 py-3 rounded-xl font-semibold hover:shadow-lg transform hover:scale-105 transition-all"
                >
                  <Download className="w-5 h-5" />
                  Download
                </button>
                
                <button
                  onClick={deleteRecording}
                  className="flex items-center gap-2 bg-gray-500 text-white px-6 py-3 rounded-xl font-semibold hover:bg-gray-600 transition-all"
                >
                  <Trash2 className="w-5 h-5" />
                  Delete
                </button>
                
                <button
                  onClick={() => {
                    deleteRecording();
                    startRecording();
                  }}
                  className="flex items-center gap-2 bg-gradient-to-r from-purple-600 to-blue-600 text-white px-6 py-3 rounded-xl font-semibold hover:shadow-lg transition-all"
                >
                  <Video className="w-5 h-5" />
                  Record Again
                </button>
              </>
            )}
          </div>
        </div>

        <div className="grid md:grid-cols-3 gap-4">
          <div className="bg-white rounded-xl shadow-md p-6 text-center">
            <Monitor className="w-12 h-12 mx-auto mb-3 text-purple-600" />
            <h3 className="font-semibold text-gray-800 mb-2">Screen Recording</h3>
            <p className="text-sm text-gray-600">Capture your entire screen or specific window</p>
          </div>
          
          <div className="bg-white rounded-xl shadow-md p-6 text-center">
            <Mic className="w-12 h-12 mx-auto mb-3 text-blue-600" />
            <h3 className="font-semibold text-gray-800 mb-2">Voice Recording</h3>
            <p className="text-sm text-gray-600">Record microphone audio with your screen</p>
          </div>
          
          <div className="bg-white rounded-xl shadow-md p-6 text-center">
            <Download className="w-12 h-12 mx-auto mb-3 text-green-600" />
            <h3 className="font-semibold text-gray-800 mb-2">Download Video</h3>
            <p className="text-sm text-gray-600">Save recordings in WebM format</p>
          </div>
        </div>

        <div className="mt-6 bg-blue-50 border border-blue-200 rounded-xl p-6">
          <h3 className="font-semibold text-blue-900 mb-3 flex items-center gap-2">
            <Video className="w-5 h-5" />
            How to Use
          </h3>
          <ol className="text-sm text-blue-800 space-y-2 ml-4">
            <li>1. Click "Start Recording" and select the screen/window to record</li>
            <li>2. Allow microphone access for voice recording (optional)</li>
            <li>3. Use Pause/Resume to control recording</li>
            <li>4. Click "Stop" when finished</li>
            <li>5. Preview your recording and download it</li>
          </ol>
        </div>
      </div>
    </div>
  );
}