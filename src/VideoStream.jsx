import React, { useState, useEffect, useRef } from "react";
import axios from "axios";
import Draggable from "react-draggable";
import "./VideoStream.css";

function VideoStream() {
  const [sourceUrl, setSourceUrl] = useState("");
  const [streaming, setStreaming] = useState(false);
  const [isPaused, setIsPaused] = useState(true);
  const [volume, setVolume] = useState(0.5);
  const [overlays, setOverlays] = useState([]);
  const [newOverlay, setNewOverlay] = useState({
    type: "text",
    content: "",
    position: { x: 0, y: 0 },
    size: { w: 100, h: 50 },
  });

  const overlayRefs = useRef({});
  const videoRef = useRef(null);
  const lastFrameRef = useRef(null); // Store last MJPEG frame

  const isDirectVideo = sourceUrl.toLowerCase().endsWith(".mp4");

  useEffect(() => {
    fetchOverlays();
  }, []);
  // useEffect(() => {
  //   setSourceUrl(`http://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4`);
  // }, []);
  // useEffect(() => {
  //   setSourceUrl(`rtsp://admin:admin@192.168.1.22:1935`);
  // }, []);

  const fetchOverlays = async () => {
    try {
      const res = await axios.get("http://localhost:5000/overlays");
      const validOverlays = res.data.filter(
        (o) =>
          o.id &&
          o.position?.x !== undefined &&
          o.position?.y !== undefined &&
          o.size?.w !== undefined &&
          o.size?.h !== undefined
      );
      setOverlays(validOverlays);
    } catch (error) {
      console.error("Error fetching overlays:", error);
      alert("Failed to fetch overlays");
    }
  };

  const addOverlay = async () => {
    try {
      if (!newOverlay.content) {
        alert("Please enter overlay content");
        return;
      }
      await axios.post("http://localhost:5000/overlays", newOverlay);
      fetchOverlays();
      setNewOverlay({
        type: "text",
        content: "",
        position: { x: 0, y: 0 },
        size: { w: 100, h: 50 },
      });
    } catch (error) {
      console.error("Error adding overlay:", error);
      alert("Failed to add overlay");
    }
  };

  const updateOverlay = async (id, updated) => {
    try {
      await axios.put(`http://localhost:5000/overlays/${id}`, updated);
      fetchOverlays();
    } catch (error) {
      console.error("Error updating overlay:", error);
      alert("Failed to update overlay");
    }
  };

  const deleteOverlay = async (id) => {
    try {
      await axios.delete(`http://localhost:5000/overlays/${id}`, {
        headers: {
          "Content-Type": "application/json",
        },
      });
      fetchOverlays();
    } catch (error) {
      console.error("Error deleting overlay:", error);
      alert("Failed to delete overlay");
    }
  };

  const handleDrag = (id, _, data) => {
    const overlay = overlays.find((o) => o.id === id);
    if (!overlay) return;
    updateOverlay(id, { ...overlay, position: { x: data.x, y: data.y } });
  };

  const handleResize = (id) => {
    const overlay = overlays.find((o) => o.id === id);
    if (!overlay) return;
    const node = overlayRefs.current[id];
    if (!node) return;
    updateOverlay(id, {
      ...overlay,
      size: { w: node.offsetWidth, h: node.offsetHeight },
    });
  };

  const toggleStream = () => {
    const video = videoRef.current;
    if (!sourceUrl) {
      alert("Please enter a valid URL");
      return;
    }
    if (!streaming) {
      setStreaming(true);
      setIsPaused(false);
      if (isDirectVideo && video) {
        video
          .play()
          .then(() => setIsPaused(false))
          .catch((err) => {
            console.warn("Autoplay blocked:", err);
            setIsPaused(true);
            alert("Autoplay blocked; click Play again");
          });
      }
    } else {
      setIsPaused(!isPaused);
      if (video && isDirectVideo) {
        if (isPaused) {
          video.play().catch((err) => {
            console.warn("Play failed:", err);
            setIsPaused(true);
          });
        } else {
          video.pause();
        }
      }
    }
  };

  const handleVolumeChange = (e) => {
    const v = parseFloat(e.target.value);
    setVolume(v);
    if (videoRef.current && isDirectVideo) {
      videoRef.current.volume = v;
      videoRef.current.muted = v === 0;
    }
  };

  useEffect(() => {
    const video = videoRef.current;
    if (video && isDirectVideo) {
      video.volume = volume;
      video.muted = volume === 0;

      const handlePlay = () => {
        setIsPaused(false);
        setStreaming(true);
      };

      const handlePause = () => {
        setIsPaused(true);
      };

      const handleVolumeChangeEvent = () => {
        setVolume(video.volume);
        if (video.muted && video.volume !== 0) {
          setVolume(0);
        } else if (!video.muted && video.volume === 0) {
          setVolume(0.5);
        }
      };

      video.addEventListener("play", handlePlay);
      video.addEventListener("pause", handlePause);
      video.addEventListener("volumechange", handleVolumeChangeEvent);

      return () => {
        video.removeEventListener("play", handlePlay);
        video.removeEventListener("pause", handlePause);
        video.removeEventListener("volumechange", handleVolumeChangeEvent);
      };
    }
  }, [isDirectVideo, volume]);

  // Capture last MJPEG frame for pause
  const handleImageLoad = (e) => {
    if (!isPaused) {
      lastFrameRef.current = e.target.src;
    }
  };

  return (
    <div className="video-stream-container">
      <h1>Livestream App</h1>

      <div className="controls">
        <input
          type="text"
          placeholder="Enter RTSP URL, movie.mp4, or video URL"
          value={sourceUrl}
          onChange={(e) => setSourceUrl(e.target.value)}
        />
        <button onClick={toggleStream} disabled={!sourceUrl}>
          {isPaused ? "▶️ Play" : "⏸ Pause"}
        </button>
        <div className="volume-control">
          <label>Volume: </label>
          <input
            type="range"
            min="0"
            max="1"
            step="0.01"
            value={volume}
            onChange={handleVolumeChange}
            disabled={!isDirectVideo}
            title={
              isDirectVideo
                ? "Adjust volume"
                : "Volume unavailable for RTSP/MJPEG"
            }
          />
        </div>
      </div>

      <div className="video-container">
        {streaming && sourceUrl && (
          <>
            {isDirectVideo ? (
              <video
                ref={videoRef}
                src={sourceUrl}
                muted={volume === 0}
                autoPlay={!isPaused}
                style={{ width: "640px", height: "480px" }}
              />
            ) : (
              <img
                src={
                  isPaused
                    ? lastFrameRef.current || ""
                    : `http://localhost:5000/video_feed?url=${encodeURIComponent(
                        sourceUrl
                      )}`
                }
                alt="Video Stream"
                style={{ width: "640px", height: "480px" }}
                onLoad={handleImageLoad}
              />
            )}
            {overlays.map((overlay) => (
              <Draggable
                key={overlay.id}
                defaultPosition={{
                  x: overlay.position?.x || 0,
                  y: overlay.position?.y || 0,
                }}
                onStop={(e, data) => handleDrag(overlay.id, e, data)}
                nodeRef={
                  overlayRefs.current[overlay.id] ||
                  (overlayRefs.current[overlay.id] = React.createRef())
                }
              >
                <div
                  ref={overlayRefs.current[overlay.id]}
                  style={{
                    position: "absolute",
                    width: `${overlay.size?.w || 100}px`,
                    height: `${overlay.size?.h || 50}px`,
                    background:
                      overlay.type === "logo"
                        ? `url(${overlay.content})`
                        : "rgba(0,0,0,0.5)",
                    backgroundSize: "cover",
                    color: overlay.type === "text" ? "white" : "transparent",
                    border: "1px solid white",
                    resize: "both",
                    overflow: "auto",
                    cursor: "move",
                  }}
                  onMouseUp={() => handleResize(overlay.id)}
                >
                  {overlay.type === "text" && overlay.content}
                </div>
              </Draggable>
            ))}
          </>
        )}
      </div>

      <div className="overlay-management">
        <h2>Manage Overlays</h2>
        <select
          value={newOverlay.type}
          onChange={(e) =>
            setNewOverlay({ ...newOverlay, type: e.target.value })
          }
        >
          <option value="text">Text</option>
          <option value="logo">Logo (Image URL)</option>
        </select>
        <input
          type="text"
          placeholder="Content (text or image URL)"
          value={newOverlay.content}
          onChange={(e) =>
            setNewOverlay({ ...newOverlay, content: e.target.value })
          }
        />
        <button onClick={addOverlay}>Add Overlay</button>
        <h3>Saved Overlays</h3>
        <ul>
          {overlays.map((o) => (
            <li key={o.id}>
              {o.type}: {o.content.slice(0, 10)} — Pos ({o.position?.x || 0},{" "}
              {o.position?.y || 0}) Size ({o.size?.w || 100}, {o.size?.h || 50})
              <button onClick={() => deleteOverlay(o.id)}>Delete</button>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

export default VideoStream;
