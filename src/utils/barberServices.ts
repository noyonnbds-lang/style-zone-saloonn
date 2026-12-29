import {
  BarberProfile,
  BarberReview,
  BarberServiceItem,
  RatingStats,
  SalonService,
} from '../types/salon';
import { AVAILABLE_SKILLS } from '../data/seedData';

export const RATING_LABELS: Record<number, string> = {
  1: 'Poor',
  2: 'Fair',
  3: 'Good',
  4: 'Very Good',
  5: 'Excellent',
};

export const DEFAULT_SERVICE_DURATIONS: Record<string, number> = {
  Haircut: 45,
  'Skin Fade': 45,
  'Classic Taper': 45,
  'Beard Trim': 30,
  'Hot Towel Shave': 30,
  'Hair Styling': 30,
  'Hair Wash': 20,
  Facial: 45,
  'Hair Coloring': 60,
  'Kids Cut': 30,
};

export function makeBarberServiceId(name: string): string {
  const slug = name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  return `bsvc-${slug || 'service'}`;
}

export function getBarberRatingStats(
  barberId: string,
  reviews: BarberReview[]
): RatingStats {
  const matched = reviews.filter((r) => r.barberId === barberId);
  if (matched.length === 0) return { average: 0, count: 0 };
  const sum = matched.reduce((acc, r) => acc + Number(r.rating || 0), 0);
  return {
    average: Number((sum / matched.length).toFixed(1)),
    count: matched.length,
  };
}

export function sanitizeServiceMenu(
  items: BarberServiceItem[] | undefined
): BarberServiceItem[] {
  if (!Array.isArray(items)) return [];
  const seen = new Set<string>();
  const out: BarberServiceItem[] = [];
  for (const item of items) {
    if (!item || typeof item.name !== 'string') continue;
    const name = item.name.trim().slice(0, 60);
    if (!name) continue;
    const key = name.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    const rawId =
      typeof item.id === 'string' && /^[a-zA-Z0-9_-]+$/.test(item.id)
        ? item.id.slice(0, 64)
        : makeBarberServiceId(name);
    const price = Math.min(100000, Math.max(0, Math.round(Number(item.price) || 0)));
    const durationMinutes = Math.min(
      480,
      Math.max(
        5,
        Math.round(Number(item.durationMinutes) || DEFAULT_SERVICE_DURATIONS[name] || 30)
      )
    );
    out.push({ id: rawId, name, price, durationMinutes });
    if (out.length >= 15) break;
  }
  return out;
}

export interface ExtendedBarberServiceItem extends BarberServiceItem {
  description?: string;
  imageUrl?: string;
  category?: string;
  isActive?: boolean;
  isOwnedDoc?: boolean;
}

/**
 * Returns the selectable ACTIVE services + QAR prices for a specific barber.
 * Priority:
 * 1) Barber-owned documents in `/services` (`s.barberId === barber.id`) — full CRUD in "My Services".
 *    (If a barber has created owned docs, strictly return their active owned docs.)
 * 2) Otherwise legacy `barber.serviceMenu` configured on `barbers_public`.
 * 3) Otherwise derives from `barber.skills` using `barber.rateQar` (or matching global service).
 * 4) Otherwise active global Admin services (`!s.barberId`).
 */
export function getBarberServices(
  barber: BarberProfile | undefined | null,
  allServices: SalonService[]
): ExtendedBarberServiceItem[] {
  const activeGlobal = allServices.filter((s) => !s.barberId && s.isActive);
  if (!barber) {
    return activeGlobal.map((s) => ({
      id: s.id,
      name: s.name,
      price: s.price,
      durationMinutes: s.durationMinutes,
      description: s.description,
      imageUrl: s.imageUrl,
      category: s.category,
      isActive: s.isActive,
    }));
  }

  const ownedDocs = allServices.filter((s) => s.barberId === barber.id);
  if (ownedDocs.length > 0) {
    return ownedDocs
      .filter((s) => s.isActive)
      .sort((a, b) => a.price - b.price)
      .map((s) => ({
        id: s.id,
        name: s.name,
        price: s.price,
        durationMinutes: s.durationMinutes,
        description: s.description,
        imageUrl: s.imageUrl,
        category: s.category,
        isActive: s.isActive,
        isOwnedDoc: true,
      }));
  }

  if (barber.serviceMenu && barber.serviceMenu.length > 0) {
    return sanitizeServiceMenu(barber.serviceMenu).map((item) => {
      const globalMatch = activeGlobal.find(
        (g) => g.name.toLowerCase() === item.name.toLowerCase()
      );
      return {
        ...item,
        description: globalMatch?.description,
        imageUrl: globalMatch?.imageUrl,
        category: globalMatch?.category,
        isActive: true,
      };
    });
  }

  const baseRate = Math.max(0, Number(barber.rateQar) || 30);
  const skills = (barber.skills || []).filter((s) => typeof s === 'string' && s.trim());
  if (skills.length > 0) {
    return sanitizeServiceMenu(
      skills.map((skillName) => {
        const clean = skillName.trim();
        const match = activeGlobal.find(
          (g) => g.name.toLowerCase() === clean.toLowerCase()
        );
        return {
          id: match ? match.id : makeBarberServiceId(clean),
          name: clean,
          price: match ? match.price : baseRate,
          durationMinutes:
            match?.durationMinutes || DEFAULT_SERVICE_DURATIONS[clean] || 30,
        };
      })
    ).map((item) => ({ ...item, isActive: true }));
  }

  return activeGlobal.map((s) => ({
    id: s.id,
    name: s.name,
    price: s.price,
    durationMinutes: s.durationMinutes,
    description: s.description,
    imageUrl: s.imageUrl,
    category: s.category,
    isActive: true,
  }));
}

export interface ServiceCatalogEntry {
  key: string;
  serviceId: string;
  name: string;
  description: string;
  category: string;
  minPrice: number;
  maxPrice: number;
  durationMinutes: number;
  imageUrl?: string;
  primaryBarberId?: string;
  providers: {
    barberId: string;
    barberName: string;
    serviceId: string;
    price: number;
    durationMinutes: number;
  }[];
}

/**
 * Builds a unified catalog of services offered across all approved barbers
 * (plus any active global Admin services) so Homepage & Customer Portal always
 * show what services exist, their QAR prices, and which barber offers them.
 */
export function buildServiceCatalog(
  approvedBarbers: BarberProfile[],
  allServices: SalonService[]
): ServiceCatalogEntry[] {
  const activeGlobal = allServices.filter((s) => !s.barberId && s.isActive);
  const map = new Map<string, ServiceCatalogEntry>();

  for (const svc of activeGlobal) {
    const key = svc.name.trim().toLowerCase();
    map.set(key, {
      key,
      serviceId: svc.id,
      name: svc.name,
      description: svc.description,
      category: svc.category,
      minPrice: svc.price,
      maxPrice: svc.price,
      durationMinutes: svc.durationMinutes,
      imageUrl: svc.imageUrl,
      providers: [],
    });
  }

  for (const barber of approvedBarbers) {
    const offered = getBarberServices(barber, allServices);
    for (const item of offered) {
      const key = item.name.trim().toLowerCase();
      const existing = map.get(key);
      const provider = {
        barberId: barber.id,
        barberName: barber.fullName,
        serviceId: item.id,
        price: item.price,
        durationMinutes: item.durationMinutes,
      };
      if (existing) {
        if (existing.providers.length === 0) {
          existing.minPrice = item.price;
          existing.maxPrice = item.price;
          existing.primaryBarberId = barber.id;
          existing.serviceId = item.id;
          existing.durationMinutes = item.durationMinutes;
          if (!existing.imageUrl && item.imageUrl) existing.imageUrl = item.imageUrl;
          if (!existing.description && item.description) existing.description = item.description;
        } else {
          existing.minPrice = Math.min(existing.minPrice, item.price);
          existing.maxPrice = Math.max(existing.maxPrice, item.price);
          if (!existing.imageUrl && item.imageUrl) existing.imageUrl = item.imageUrl;
        }
        existing.providers.push(provider);
      } else {
        map.set(key, {
          key,
          serviceId: item.id,
          name: item.name,
          description:
            item.description ||
            `Offered by ${barber.fullName} — professional ${item.name.toLowerCase()} service priced in QAR.`,
          category: item.category || 'Barber Service',
          minPrice: item.price,
          maxPrice: item.price,
          durationMinutes: item.durationMinutes,
          imageUrl: item.imageUrl,
          primaryBarberId: barber.id,
          providers: [provider],
        });
      }
    }
  }

  return Array.from(map.values()).sort((a, b) => a.minPrice - b.minPrice);
}

/**
 * Returns initial serviceMenu rows for a barber profile form.
 */
export function getInitialServiceMenuForForm(
  barber: BarberProfile | null | undefined
): BarberServiceItem[] {
  if (!barber) {
    return [
      { id: makeBarberServiceId('Haircut'), name: 'Haircut', price: 30, durationMinutes: 45 },
      { id: makeBarberServiceId('Beard Trim'), name: 'Beard Trim', price: 20, durationMinutes: 30 },
    ];
  }
  if (barber.serviceMenu && barber.serviceMenu.length > 0) {
    return sanitizeServiceMenu(barber.serviceMenu);
  }
  const baseRate = Math.max(0, Number(barber.rateQar) || 30);
  const skills = (barber.skills || []).filter((s) => s.trim());
  const list = skills.length > 0 ? skills : ['Haircut', 'Beard Trim'];
  return sanitizeServiceMenu(
    list.map((name) => ({
      id: makeBarberServiceId(name),
      name,
      price: baseRate,
      durationMinutes: DEFAULT_SERVICE_DURATIONS[name] || 30,
    }))
  );
}

export function getSuggestedServiceNames(existing: BarberServiceItem[]): string[] {
  const taken = new Set(existing.map((s) => s.name.toLowerCase()));
  return AVAILABLE_SKILLS.filter((name) => !taken.has(name.toLowerCase()));
}
