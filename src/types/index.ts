export interface Coordinates {
  lat: number;
  lng: number;
  accuracy: number;
}

export interface ScaleReference {
  method: "aruco" | "manual";
  pixelsPerMeter: number;
  referenceLabel: string;
  referenceLengthMeters: number;
  referenceLengthUncertaintyMeters: number;
  referencePixels: number;
  referencePixelUncertainty: number;
}

export interface Point2D {
  x: number;
  y: number;
}

export interface Measurement {
  id: string;
  photoId: string;
  pointA: Point2D;
  pointB: Point2D;
  realLengthMeters: number;
  uncertaintyMeters: number;
  label: string;
}

export interface Segment {
  id: string;
  measurementId: string;
  start: Point2D;
  end: Point2D;
  lengthMeters: number;
  uncertaintyMeters: number;
  label: string;
}

export interface Polygon {
  points: Point2D[];
}

export interface Plan {
  walls: Segment[];
  rooms?: Polygon[];
  unit: "m" | "cm";
}

export interface Photo {
  id: string;
  blobKey: string;
  takenAt: number;
  coords: Coordinates | null;
  address: string | null;
  scale?: ScaleReference;
  note?: string;
}

export interface Project {
  id: string;
  name: string;
  createdAt: number;
  photos: Photo[];
  measurements: Measurement[];
  plan?: Plan;
}
