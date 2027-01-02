import type { MetadataRoute } from 'next';
import { VEHICLE_REGISTRY } from '../data/vehicleRegistry';
import type { VehicleRecord } from '../types/vehicle';
import { absolute } from '../seo/site';
import { lastChecked } from '../utils/carFacts';

export default function sitemap(): MetadataRoute.Sitemap {
  const pages = ['/', '/garage', '/compare', '/coding-system', '/about'].map((path) => ({ url: absolute(path) }));
  const cars = (Object.values(VEHICLE_REGISTRY) as unknown as VehicleRecord[]).flatMap((v) => [
    { url: absolute(`/car/${v.id}`) },
    { url: absolute(`/car/${v.id}/specs`), lastModified: lastChecked(v) },
    { url: absolute(`/drive/${v.id}`) },
  ]);
  return [...pages, ...cars];
}
