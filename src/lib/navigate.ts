// Directions link: opens Google Maps (app or site); on Android the phone may offer Waze too.
export const directionsUrl = (lat: number, lng: number) =>
  `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`;
