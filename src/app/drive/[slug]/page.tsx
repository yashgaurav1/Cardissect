import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { VEHICLE_REGISTRY } from '../../../data/vehicleRegistry';
import { buildDrivingConfig } from '../../../driving/vehicleConfig';
import { getVehicleAudioConfig } from '../../../audio/EngineAudio';
import { DriveClient } from '../../../components/drive/DriveClient';

const REGISTRY = VEHICLE_REGISTRY as Record<string, any>;

export function generateStaticParams() {
  return Object.keys(REGISTRY).map((slug) => ({ slug }));
}

export function generateMetadata({ params }: { params: { slug: string } }): Metadata {
  const v = REGISTRY[params.slug];
  if (!v) return {};
  const title = `Drive the ${v.make} ${v.model} in your browser · Car Dissect`;
  const description = `Drive the ${v.make} ${v.model} on a three kilometre circuit, alone or against three cars of similar pace. Its weight, power and gearing come from its record.`;
  return { title, description, alternates: { canonical: `/drive/${params.slug}` }, openGraph: { title, description, images: [{ url: `/og/${params.slug}.jpg`, width: 1200, height: 630 }] } };
}

/** The three cars closest in pace: similar launch and similar power for their weight, from other makers where possible. */
function rivalsFor(slug: string): string[] {
  const pace = (s: string) => {
    const c = buildDrivingConfig(REGISTRY[s]);
    return { to100: REGISTRY[s].performance?.acceleration0to100KMH?.value ?? 4, push: c.peakPowerKW / c.massKG };
  };
  const me = pace(slug);
  const near = Object.keys(REGISTRY)
    .filter((s) => s !== slug)
    .map((s) => ({ s, make: REGISTRY[s].make as string, far: Math.abs(pace(s).to100 - me.to100) + Math.abs(Math.log(pace(s).push / me.push)) * 2 }))
    .sort((a, b) => a.far - b.far);
  const picked: typeof near = [];
  for (const c of near) if (picked.length < 3 && c.make !== REGISTRY[slug].make && !picked.some((x) => x.make === c.make)) picked.push(c);
  return picked.map((c) => c.s);
}

export default function DrivePage({ params }: { params: { slug: string } }) {
  const vehicle = REGISTRY[params.slug];
  if (!vehicle) notFound();
  return (
    <DriveClient
      slug={params.slug}
      playerCfg={buildDrivingConfig(vehicle)}
      playerRecord={vehicle}
      audioCfg={getVehicleAudioConfig(params.slug, vehicle)}
      rivals={rivalsFor(params.slug).map((s) => ({ cfg: buildDrivingConfig(REGISTRY[s]), record: REGISTRY[s] }))}
    />
  );
}
