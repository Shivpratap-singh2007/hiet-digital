import { QR_CONFIG } from '@/config/constants';

export interface GeoPoint {
  lat: number;
  lng: number;
}

const EARTH_RADIUS_METERS = 6_371_000;

function toRadians(deg: number): number {
  return (deg * Math.PI) / 180;
}

/**
 * Computes great-circle distance in meters using the Haversine formula.
 */
export function calculateHaversineMeters(origin: GeoPoint, target: GeoPoint): number {
  const dLat = toRadians(target.lat - origin.lat);
  const dLng = toRadians(target.lng - origin.lng);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRadians(origin.lat)) *
      Math.cos(toRadians(target.lat)) *
      Math.sin(dLng / 2) ** 2;
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(EARTH_RADIUS_METERS * c * 100) / 100;
}

export function isWithinAttendanceProximity(
  teacherOrigin: GeoPoint,
  studentPoint: GeoPoint,
  maxRadiusMeters: number = QR_CONFIG.defaultRadiusMeters
): { allowed: boolean; distanceMeters: number; radiusMeters: number } {
  const clampedRadius = Math.min(
    QR_CONFIG.maxRadiusMeters,
    Math.max(QR_CONFIG.minRadiusMeters, maxRadiusMeters)
  );
  const distanceMeters = calculateHaversineMeters(teacherOrigin, studentPoint);
  return {
    allowed: distanceMeters <= clampedRadius,
    distanceMeters,
    radiusMeters: clampedRadius,
  };
}
