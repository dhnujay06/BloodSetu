export function getGoogleMapsDirectionsUrl(params: {
  lat?: number | null;
  lng?: number | null;
  address?: string;
}): string {
  if (params.lat != null && params.lng != null) {
    return `https://www.google.com/maps/dir/?api=1&destination=${params.lat},${params.lng}`;
  }
  const q = encodeURIComponent(params.address || "India");
  return `https://www.google.com/maps/search/?api=1&query=${q}`;
}

export function isGoogleMapsJsConfigured(): boolean {
  return Boolean(process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY);
}
