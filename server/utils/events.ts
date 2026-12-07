import type { Response } from 'express';
import type { Pool } from 'pg';
import { isBatchExpired } from './helpers.ts';

interface SseClient {
  id: number;
  res: Response;
}

const clients = new Set<SseClient>();
let nextClientId = 1;

export function registerSseClient(res: Response): () => void {
  const client: SseClient = { id: nextClientId++, res };
  clients.add(client);
  return () => {
    clients.delete(client);
  };
}

export function broadcastEvent(eventName: string, payload: Record<string, unknown>): void {
  const data = `event: ${eventName}\ndata: ${JSON.stringify(payload)}\n\n`;
  for (const client of clients) {
    try {
      client.res.write(data);
    } catch {
      clients.delete(client);
    }
  }
}

export interface PublicStatisticsPayload {
  verifiedPharmaciesCount: number;
  verifiedStockListingsCount: number;
  districtsCovered: number;
  featuredPharmacy: {
    name: string;
    locality: string;
    district: string;
    inStockCount: number;
  } | null;
  updatedAt: string;
}

export async function getPublicStatistics(db: Pool): Promise<PublicStatisticsPayload> {
  const verifiedResult = await db.query(
      `SELECT id, name, locality, district
       FROM pharmacies
       WHERE verification_status = 'verified' AND is_active = 1
       ORDER BY created_at ASC`
  );
  const verifiedPharmacies = verifiedResult.rows as Array<{ id: string; name: string; locality: string; district: string }>;

  const verifiedIds = new Set(verifiedPharmacies.map((p) => p.id));

  const inventoryResult = await db.query(
      `SELECT pi.pharmacy_id, pi.quantity, pi.expiry_date, pi.availability_status
       FROM pharmacy_inventory pi
       INNER JOIN pharmacies p ON p.id = pi.pharmacy_id
       INNER JOIN medicines m ON m.id = pi.medicine_id
       WHERE pi.is_active = 1
         AND pi.quantity > 0
         AND p.verification_status = 'verified'
         AND p.is_active = 1
         AND m.is_active = 1`
  );
  const inventoryRows = inventoryResult.rows as Array<{
      pharmacy_id: string;
      quantity: number;
      expiry_date: string;
      availability_status: string;
    }>;

  let validStockCount = 0;
  const countsByPharmacy: Record<string, number> = {};

  for (const row of inventoryRows) {
    if (!verifiedIds.has(row.pharmacy_id)) continue;
    if (isBatchExpired(row.expiry_date)) continue;
    validStockCount += 1;
    countsByPharmacy[row.pharmacy_id] = (countsByPharmacy[row.pharmacy_id] || 0) + 1;
  }

  let featuredPharmacy: PublicStatisticsPayload['featuredPharmacy'] = null;
  if (verifiedPharmacies.length > 0) {
    // Prefer pharmacy with the highest active stock count
    const sorted = [...verifiedPharmacies].sort(
      (a, b) => (countsByPharmacy[b.id] || 0) - (countsByPharmacy[a.id] || 0)
    );
    const top = sorted[0];
    featuredPharmacy = {
      name: top.name,
      locality: top.locality,
      district: top.district,
      inStockCount: countsByPharmacy[top.id] || 0,
    };
  }

  return {
    verifiedPharmaciesCount: verifiedPharmacies.length,
    verifiedStockListingsCount: validStockCount,
    districtsCovered: 38,
    featuredPharmacy,
    updatedAt: new Date().toISOString(),
  };
}

export async function broadcastStatsAndRefresh(db: Pool, reason = 'data_changed'): Promise<void> {
  const stats = await getPublicStatistics(db);
  broadcastEvent('stats_updated', { ...stats, reason });
}
