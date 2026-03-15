import React, { useState, useCallback, useRef, useEffect } from 'react';
import { MapContainer, TileLayer, Marker, Popup, useMap } from 'react-leaflet';
import L from 'leaflet';
import ExifReader from 'exifreader';
import { Upload, Image as ImageIcon, MapPin, X, Layers, Info, ChevronRight, ChevronLeft } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

// Fix Leaflet default icon issue
import markerIcon from 'leaflet/dist/images/marker-icon.png';
import markerIcon2x from 'leaflet/dist/images/marker-icon-2x.png';
import markerShadow from 'leaflet/dist/images/marker-shadow.png';

const DefaultIcon = L.icon({
  iconUrl: markerIcon,
  iconRetinaUrl: markerIcon2x,
  shadowUrl: markerShadow,
  iconSize: [25, 41],
  iconAnchor: [12, 41],
  popupAnchor: [1, -34],
  shadowSize: [41, 41]
});

L.Marker.prototype.options.icon = DefaultIcon;

interface PhotoData {
  id: string;
  url: string;
  name: string;
  lat: number;
  lng: number;
  timestamp?: string;
  make?: string;
  model?: string;
}

// Component to update map view when a photo is selected
function ChangeView({ center }: { center: [number, number] }) {
  const map = useMap();
  useEffect(() => {
    map.setView(center, 13);
  }, [center, map]);
  return null;
}

export default function App() {
  const [photos, setPhotos] = useState<PhotoData[]>([]);
  const [rejectedPhotos, setRejectedPhotos] = useState<{ name: string; reason: string }[]>([]);
  const [selectedPhoto, setSelectedPhoto] = useState<PhotoData | null>(null);
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  const [isUploading, setIsUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = event.target.files;
    if (!files) return;

    setIsUploading(true);
    setRejectedPhotos([]);
    const newPhotos: PhotoData[] = [];
    const skipped: { name: string; reason: string }[] = [];

    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      
      // Basic check for HEIC which might not display in all browsers
      const isHEIC = file.name.toLowerCase().endsWith('.heic') || file.name.toLowerCase().endsWith('.heif');

      try {
        const tags = await ExifReader.load(file);
        
        if (tags.GPSLatitude && tags.GPSLongitude) {
          const decimalLat = parseFloat(tags.GPSLatitude.description);
          const decimalLng = parseFloat(tags.GPSLongitude.description);

          if (!isNaN(decimalLat) && !isNaN(decimalLng)) {
            const reader = new FileReader();
            const url = await new Promise<string>((resolve) => {
              reader.onload = (e) => resolve(e.target?.result as string);
              reader.readAsDataURL(file);
            });

            newPhotos.push({
              id: Math.random().toString(36).substr(2, 9),
              url,
              name: file.name,
              lat: decimalLat,
              lng: decimalLng,
              timestamp: tags.DateTimeOriginal?.description,
              make: tags.Make?.description,
              model: tags.Model?.description,
            });
          } else {
            skipped.push({ name: file.name, reason: 'Invalid GPS format' });
          }
        } else {
          skipped.push({ name: file.name, reason: 'No GPS data found' });
        }
      } catch (error) {
        console.error(`Error processing ${file.name}:`, error);
        skipped.push({ name: file.name, reason: 'Could not read file metadata' });
      }
    }

    setPhotos((prev) => [...prev, ...newPhotos]);
    setRejectedPhotos(skipped);
    setIsUploading(false);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const addDemoPhoto = () => {
    const demo: PhotoData = {
      id: 'demo-1',
      url: 'https://picsum.photos/seed/taipei/800/600',
      name: 'Taipei 101 (Demo)',
      lat: 25.033976,
      lng: 121.564421,
      timestamp: '2024-01-01 12:00:00',
      make: 'Apple',
      model: 'iPhone 15 Pro'
    };
    setPhotos(prev => [...prev, demo]);
    setSelectedPhoto(demo);
  };

  const removePhoto = (id: string) => {
    setPhotos((prev) => prev.filter((p) => p.id !== id));
    if (selectedPhoto?.id === id) setSelectedPhoto(null);
  };

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-zinc-950 font-sans text-zinc-100">
      {/* Sidebar */}
      <motion.aside
        initial={false}
        animate={{ width: isSidebarOpen ? 350 : 0 }}
        className="relative flex flex-col border-r border-zinc-800 bg-zinc-900 shadow-2xl z-20"
      >
        <div className="flex items-center justify-between p-6 border-b border-zinc-800">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-emerald-500/10 rounded-lg">
              <MapPin className="w-6 h-6 text-emerald-400" />
            </div>
            <h1 className="text-xl font-semibold tracking-tight">Photo Map</h1>
          </div>
          <button 
            onClick={() => setIsSidebarOpen(false)}
            className="p-1 hover:bg-zinc-800 rounded-md transition-colors"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {/* Upload Section */}
          <div 
            onClick={() => fileInputRef.current?.click()}
            className="group relative flex flex-col items-center justify-center p-8 border-2 border-dashed border-zinc-700 rounded-2xl hover:border-emerald-500/50 hover:bg-emerald-500/5 transition-all cursor-pointer"
          >
            <input 
              type="file" 
              ref={fileInputRef} 
              onChange={handleFileUpload} 
              multiple 
              accept="image/*" 
              className="hidden" 
            />
            <div className="p-4 bg-zinc-800 rounded-full group-hover:bg-emerald-500/20 transition-colors">
              <Upload className="w-8 h-8 text-zinc-400 group-hover:text-emerald-400" />
            </div>
            <p className="mt-4 text-sm font-medium text-zinc-300">Click to upload photos</p>
            <p className="mt-1 text-xs text-zinc-500 text-center px-4">Supports JPG/PNG with EXIF GPS data</p>
          </div>

          <button
            onClick={addDemoPhoto}
            className="w-full py-2 px-4 bg-zinc-800 hover:bg-zinc-700 border border-zinc-700 rounded-xl text-xs font-medium flex items-center justify-center gap-2 transition-colors"
          >
            <Layers className="w-4 h-4 text-emerald-400" />
            Try with Demo Photo
          </button>

          {/* Rejected Photos Warning */}
          <AnimatePresence>
            {rejectedPhotos.length > 0 && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                className="bg-red-500/10 border border-red-500/30 rounded-xl p-3"
              >
                <div className="flex items-center gap-2 text-red-400 mb-2">
                  <Info className="w-4 h-4" />
                  <span className="text-xs font-bold uppercase tracking-tight">Skipped {rejectedPhotos.length} files</span>
                </div>
                <div className="max-h-24 overflow-y-auto space-y-1">
                  {rejectedPhotos.map((p, i) => (
                    <div key={i} className="flex justify-between text-[10px] text-zinc-400">
                      <span className="truncate max-w-[150px]">{p.name}</span>
                      <span className="text-red-400/70">{p.reason}</span>
                    </div>
                  ))}
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Photo List */}
          <div className="space-y-2">
            <h2 className="text-xs font-bold uppercase tracking-widest text-zinc-500 px-2 mb-4">
              Your Photos ({photos.length})
            </h2>
            <AnimatePresence mode="popLayout">
              {photos.map((photo) => (
                <motion.div
                  key={photo.id}
                  layout
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.95 }}
                  onClick={() => setSelectedPhoto(photo)}
                  className={`group relative flex items-center gap-3 p-3 rounded-xl cursor-pointer transition-all ${
                    selectedPhoto?.id === photo.id 
                      ? 'bg-emerald-500/10 border border-emerald-500/30' 
                      : 'hover:bg-zinc-800 border border-transparent'
                  }`}
                >
                  <div className="relative w-14 h-14 rounded-lg overflow-hidden bg-zinc-800 flex-shrink-0">
                    <img 
                      src={photo.url} 
                      alt={photo.name} 
                      className="w-full h-full object-cover"
                      referrerPolicy="no-referrer"
                    />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium truncate text-zinc-200">{photo.name}</p>
                    <p className="text-xs text-zinc-500 mt-0.5">
                      {photo.lat.toFixed(4)}, {photo.lng.toFixed(4)}
                    </p>
                  </div>
                  <button 
                    onClick={(e) => {
                      e.stopPropagation();
                      removePhoto(photo.id);
                    }}
                    className="opacity-0 group-hover:opacity-100 p-1.5 hover:bg-red-500/20 hover:text-red-400 rounded-md transition-all"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </motion.div>
              ))}
            </AnimatePresence>
            {photos.length === 0 && !isUploading && (
              <div className="flex flex-col items-center justify-center py-12 text-zinc-600">
                <ImageIcon className="w-12 h-12 mb-3 opacity-20" />
                <p className="text-sm">No photos added yet</p>
              </div>
            )}
            {isUploading && (
              <div className="flex items-center justify-center py-8 gap-3 text-emerald-400">
                <div className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin" />
                <span className="text-sm font-medium">Processing...</span>
              </div>
            )}
          </div>
        </div>

        <div className="p-4 border-t border-zinc-800 bg-zinc-900/50">
          <div className="flex items-center gap-2 text-[10px] text-zinc-500 uppercase tracking-tighter">
            <Info className="w-3 h-3" />
            <span>Photos must contain GPS tags to appear on map</span>
          </div>
        </div>
      </motion.aside>

      {/* Main Content */}
      <main className="relative flex-1 h-full">
        {!isSidebarOpen && (
          <button 
            onClick={() => setIsSidebarOpen(true)}
            className="absolute top-6 left-6 z-[1000] p-3 bg-zinc-900 border border-zinc-800 rounded-xl shadow-xl hover:bg-zinc-800 transition-colors"
          >
            <ChevronRight className="w-6 h-6" />
          </button>
        )}

        {/* Map Container */}
        <div className="absolute inset-0 z-0">
          <MapContainer 
            center={[23.5, 121]} 
            zoom={7} 
            className="h-full w-full"
            zoomControl={false}
          >
            <TileLayer
              attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions">CARTO</a>'
              url="https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png"
            />
            {photos.map((photo) => (
              <Marker 
                key={photo.id} 
                position={[photo.lat, photo.lng]}
                eventHandlers={{
                  click: () => setSelectedPhoto(photo),
                }}
              >
                <Popup className="custom-popup">
                  <div className="p-1 min-w-[200px]">
                    <img 
                      src={photo.url} 
                      alt={photo.name} 
                      className="w-full h-32 object-cover rounded-lg mb-2"
                      referrerPolicy="no-referrer"
                    />
                    <h3 className="font-bold text-zinc-900 truncate">{photo.name}</h3>
                    <div className="text-xs text-zinc-600 mt-1 space-y-0.5">
                      {photo.timestamp && <p>Taken: {photo.timestamp}</p>}
                      {photo.make && <p>Device: {photo.make} {photo.model}</p>}
                      <p className="font-mono mt-1">{photo.lat.toFixed(6)}, {photo.lng.toFixed(6)}</p>
                    </div>
                  </div>
                </Popup>
              </Marker>
            ))}
            {selectedPhoto && <ChangeView center={[selectedPhoto.lat, selectedPhoto.lng]} />}
          </MapContainer>
        </div>

        {/* Floating Stats */}
        <div className="absolute bottom-6 right-6 z-[1000] flex flex-col gap-2">
          <div className="bg-zinc-900/90 backdrop-blur-md border border-zinc-800 p-4 rounded-2xl shadow-2xl">
            <div className="flex items-center gap-4">
              <div className="flex flex-col">
                <span className="text-[10px] uppercase tracking-widest text-zinc-500 font-bold">Total Locations</span>
                <span className="text-2xl font-mono font-bold text-emerald-400">{photos.length}</span>
              </div>
              <div className="w-px h-8 bg-zinc-800" />
              <div className="flex flex-col">
                <span className="text-[10px] uppercase tracking-widest text-zinc-500 font-bold">Map Style</span>
                <span className="text-sm font-medium">Dark Matter</span>
              </div>
            </div>
          </div>
        </div>
      </main>

      <style>{`
        .leaflet-popup-content-wrapper {
          background: white;
          border-radius: 12px;
          padding: 0;
          overflow: hidden;
        }
        .leaflet-popup-content {
          margin: 8px;
        }
        .leaflet-popup-tip {
          background: white;
        }
      `}</style>
    </div>
  );
}
