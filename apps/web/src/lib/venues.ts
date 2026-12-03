export interface CategoryVisual {
  photo: string;
  pastelBg: string;
  iconColor: string;
  shortLabel: string;
}

const CATEGORY_VISUALS: Record<string, CategoryVisual> = {
  bakery: {
    photo: '/venues/bakery.jpg',
    pastelBg: 'var(--ql-pastel-bakery)',
    iconColor: '#C25E1A',
    shortLabel: 'Fırın',
  },
  barber: {
    photo: '/venues/barber.jpg',
    pastelBg: 'var(--ql-pastel-barber)',
    iconColor: '#6D28D9',
    shortLabel: 'Berber',
  },
  cafe: {
    photo: '/venues/cafe.jpg',
    pastelBg: 'var(--ql-pastel-cafe)',
    iconColor: '#D94326',
    shortLabel: 'Kafe',
  },
  restaurant: {
    photo: '/venues/bakery.jpg',
    pastelBg: 'var(--ql-pastel-restaurant)',
    iconColor: '#D94326',
    shortLabel: 'Restoran',
  },
  repair: {
    photo: '/venues/repair.jpg',
    pastelBg: 'var(--ql-pastel-repair)',
    iconColor: '#1D4ED8',
    shortLabel: 'Servis',
  },
  clinic: {
    photo: '/venues/cafe.jpg',
    pastelBg: 'var(--ql-pastel-clinic)',
    iconColor: '#047857',
    shortLabel: 'Klinik',
  },
  dentist: {
    photo: '/venues/cafe.jpg',
    pastelBg: 'var(--ql-pastel-clinic)',
    iconColor: '#0369A1',
    shortLabel: 'Diş',
  },
  vet: {
    photo: '/venues/cafe.jpg',
    pastelBg: 'var(--ql-pastel-clinic)',
    iconColor: '#15803D',
    shortLabel: 'Veteriner',
  },
  pharmacy: {
    photo: '/venues/cafe.jpg',
    pastelBg: 'var(--ql-pastel-cafe)',
    iconColor: '#B91C1C',
    shortLabel: 'Eczane',
  },
};

const SLUG_PHOTO_OVERRIDES: Record<string, string> = {
  'hafize-firin': '/venues/bakery.jpg',
  'mahmut-berber': '/venues/barber.jpg',
  'usta-tamirci': '/venues/repair.jpg',
};

export function getVenuePhoto(slug?: string | null, categorySlug?: string | null): string {
  if (slug && SLUG_PHOTO_OVERRIDES[slug]) {
    return SLUG_PHOTO_OVERRIDES[slug];
  }
  if (categorySlug && CATEGORY_VISUALS[categorySlug]) {
    return CATEGORY_VISUALS[categorySlug].photo;
  }
  return '/venues/cafe.jpg';
}

export function getCategoryVisual(categorySlug?: string | null): CategoryVisual {
  if (categorySlug && CATEGORY_VISUALS[categorySlug]) {
    return CATEGORY_VISUALS[categorySlug];
  }
  return {
    photo: '/venues/cafe.jpg',
    pastelBg: 'var(--ql-bg-subtle)',
    iconColor: 'var(--ql-text-primary)',
    shortLabel: '',
  };
}
