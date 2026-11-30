"use client";
import L from "leaflet";
import { MapContainer, Marker, TileLayer } from "react-leaflet";
import markerIcon2x from "leaflet/dist/images/marker-icon-2x.png";  
import markerIcon from "leaflet/dist/images/marker-icon.png";
import markerShadow from "leaflet/dist/images/marker-shadow.png";

delete (L.Icon.Default.prototype as { _getIconUrl?: unknown })._getIconUrl;

const iconRetinaUrl = typeof markerIcon2x === "string" ? markerIcon2x : markerIcon2x.src;
const iconUrl = typeof markerIcon === "string" ? markerIcon : markerIcon.src;
const shadowUrl = typeof markerShadow === "string" ? markerShadow : markerShadow.src;

L.Icon.Default.mergeOptions({
    iconRetinaUrl,
    iconUrl,
    shadowUrl,
});

interface MapProps {
    center?: number[]
}
const Map:React.FC<MapProps> = ({
    center
}) => {
    return ( 
        <MapContainer
        center={(center as L.LatLngExpression) || [16.047, 108.206]}
        zoom={center ? 14 : 5}
        scrollWheelZoom={false}
        className="h-[35vh] rounded-lg"
        >
        <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
            url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        {center && (
        <Marker 
                position={center as L.LatLngExpression} 
                />
         )}
        
        </MapContainer>
     );
}
 
export default Map;