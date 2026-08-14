/**
 * Reverse geocode coordinates into a human readable address.
 * Uses Google Maps Geocoding API if key provided, otherwise falls back to OpenStreetMap Nominatim.
 */
export async function reverseGeocode(lat, lng, apiKey = "") {
  if (apiKey) {
    try {
      const res = await fetch(
        `https://maps.googleapis.com/maps/api/geocode/json?latlng=${lat},${lng}&key=${apiKey}`
      );
      const data = await res.json();
      if (data.status === "OK" && data.results?.[0]) {
        return data.results[0].formatted_address;
      }
    } catch (err) {
      console.warn("Google reverse geocode failed, using fallback:", err);
    }
  }

  // Fallback to OpenStreetMap Nominatim API
  try {
    const res = await fetch(
      `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}`,
      { headers: { "Accept-Language": "id,en" } }
    );
    const data = await res.json();
    if (data && data.display_name) {
      return data.display_name;
    }
  } catch (err) {
    console.warn("OSM Nominatim reverse geocode error:", err);
  }

  return `Koordinat: ${lat.toFixed(6)}, ${lng.toFixed(6)}`;
}

/**
 * Render a map inside the given container element.
 */
export function renderMap(container, { lat, lng, title = "Lokasi", apiKey = "" }) {
  if (!container) return;

  container.innerHTML = "";

  const wrapper = document.createElement("div");
  wrapper.style.width = "100%";
  wrapper.style.height = "100%";
  wrapper.style.position = "relative";

  if (apiKey) {
    const iframe = document.createElement("iframe");
    iframe.style.width = "100%";
    iframe.style.height = "100%";
    iframe.style.border = "0";
    iframe.loading = "lazy";
    iframe.allowFullscreen = true;
    iframe.src = `https://www.google.com/maps/embed/v1/place?key=${apiKey}&q=${lat},${lng}&zoom=16`;
    wrapper.appendChild(iframe);
  } else {
    const bboxDelta = 0.005;
    const left = lng - bboxDelta;
    const bottom = lat - bboxDelta;
    const right = lng + bboxDelta;
    const top = lat + bboxDelta;

    const iframe = document.createElement("iframe");
    iframe.style.width = "100%";
    iframe.style.height = "100%";
    iframe.style.border = "0";
    iframe.loading = "lazy";
    iframe.src = `https://www.openstreetmap.org/export/embed.html?bbox=${left}%2C${bottom}%2C${right}%2C${top}&layer=mapnik&marker=${lat}%2C${lng}`;

    wrapper.appendChild(iframe);
  }

  container.appendChild(wrapper);
}
