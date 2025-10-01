import { useState, useRef } from "react";
import { Button } from "./button";
import { Card, CardContent } from "./card";
import { Play, Pause, Volume2, VolumeX } from "lucide-react";
import { useAuth } from "@/lib/auth";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";

interface VideoPlayerProps {
  title: string;
  description: string;
  thumbnailUrl: string;
  videoUrl: string;
  points: number;
  onComplete?: () => void;
}

export function VideoPlayer({ 
  title, 
  description, 
  thumbnailUrl, 
  videoUrl, 
  points, 
  onComplete 
}: VideoPlayerProps) {
  const [isPlaying, setIsPlaying] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [hasWatched, setHasWatched] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [canPlay, setCanPlay] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);
  const { refreshProfile } = useAuth();
  const { toast } = useToast();

  const handlePlay = async () => {
    if (!videoRef.current || !canPlay) return;
    
    try {
      if (isPlaying) {
        // Pause the video
        videoRef.current.pause();
        setIsPlaying(false);
      } else {
        // Play the video and await the promise
        await videoRef.current.play();
        setIsPlaying(true);
      }
    } catch (error) {
      // Handle play() promise rejection (e.g., user interaction required)
      console.error("Video play failed:", error);
      toast({
        title: "Playback Error",
        description: "Unable to play video. Please try clicking the play button again.",
        variant: "destructive"
      });
      setIsPlaying(false);
    }
  };

  const handleMute = () => {
    if (videoRef.current) {
      videoRef.current.muted = !isMuted;
      setIsMuted(!isMuted);
    }
  };

  const handleVideoEnd = async () => {
    setIsPlaying(false);
    setHasWatched(true);
    
    if (!hasWatched) {
      setIsLoading(true);
      try {
        await apiRequest("POST", "/api/profile/points", {
          points,
          action: "video_watch",
          description: `Watched: ${title}`
        });
        
        await refreshProfile();
        
        toast({
          title: "Points Earned!",
          description: `You earned ${points} points for watching the video.`,
        });
        
        onComplete?.();
      } catch (error) {
        toast({
          title: "Error",
          description: "Failed to award points. Please try again.",
          variant: "destructive"
        });
      } finally {
        setIsLoading(false);
      }
    }
  };

  return (
    <Card className="glass-card bg-card/50 backdrop-blur-sm border border-border/50" data-testid="card-video-player">
      <CardContent className="p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-lg font-semibold" data-testid="text-video-title">{title}</h3>
          <span className="bg-primary text-primary-foreground text-xs px-2 py-1 rounded-full" data-testid="text-video-points">
            +{points} pts
          </span>
        </div>
        
        {/* Video Player */}
        <div className="relative aspect-video bg-secondary rounded-lg overflow-hidden">
          <video
            ref={videoRef}
            className="w-full h-full object-cover"
            poster={thumbnailUrl}
            onCanPlay={() => setCanPlay(true)}
            onLoadedData={() => setCanPlay(true)}
            onEnded={handleVideoEnd}
            onPlay={() => setIsPlaying(true)}
            onPause={() => setIsPlaying(false)}
            data-testid="video-player"
          >
            <source src={videoUrl} type="video/mp4" />
            Your browser does not support the video tag.
          </video>
          
          {/* Video Controls */}
          <div className="absolute inset-0 flex items-center justify-center bg-black/30 opacity-0 hover:opacity-100 transition-opacity">
            <div className="flex items-center space-x-4">
              <Button
                size="lg"
                onClick={handlePlay}
                className="w-16 h-16 rounded-full bg-primary hover:bg-primary/90"
                data-testid="button-play-pause"
              >
                {isPlaying ? <Pause className="h-6 w-6" /> : <Play className="h-6 w-6 ml-1" />}
              </Button>
              
              <Button
                size="sm"
                variant="secondary"
                onClick={handleMute}
                className="rounded-full"
                data-testid="button-mute-unmute"
              >
                {isMuted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
              </Button>
            </div>
          </div>
          
          {/* Duration overlay */}
          <div className="absolute bottom-3 left-3 bg-black/70 text-white px-2 py-1 rounded text-xs">
            15:30
          </div>
          
          {hasWatched && (
            <div className="absolute top-3 right-3 bg-primary text-primary-foreground px-2 py-1 rounded text-xs">
              ✓ Completed
            </div>
          )}
        </div>
        
        <p className="text-sm text-muted-foreground" data-testid="text-video-description">
          {description}
        </p>
        
        <Button 
          onClick={handlePlay}
          className="w-full matrix-glow"
          disabled={isLoading}
          data-testid="button-watch-earn"
        >
          {isLoading ? "Processing..." : hasWatched ? "Watch Again" : `Watch & Earn ${points} Points`}
        </Button>
      </CardContent>
    </Card>
  );
}
