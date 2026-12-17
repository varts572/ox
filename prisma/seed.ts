import { Prisma, PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const r = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  const km = 2 * r * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(km * 10) / 10;
}

function estimateDriveMinutes(distanceKm: number): number {
  return Math.max(3, Math.round((distanceKm / 26) * 60) + 2);
}

function daysAgo(days: number, hoursOffset = 0): Date {
  return new Date(
    Date.now() - days * 24 * 60 * 60 * 1000 - hoursOffset * 60 * 60 * 1000,
  );
}

async function main() {
  const [adminHash, agentHash, customerHash] = await Promise.all([
    bcrypt.hash('AdminOxa2026!', 12),
    bcrypt.hash('AgenOxa2026!', 12),
    bcrypt.hash('CustomerOxa2026!', 12),
  ]);

  const admin = await prisma.user.upsert({
    where: { email: 'admin@oxanoble.id' },
    update: { name: 'Rendra Wijaya', role: 'admin', phone: '628118880101' },
    create: {
      name: 'Rendra Wijaya',
      email: 'admin@oxanoble.id',
      passwordHash: adminHash,
      phone: '628118880101',
      role: 'admin',
      promoOptIn: false,
    },
  });

  const agent1 = await prisma.user.upsert({
    where: { email: 'hendra@oxanoble.id' },
    update: { name: 'Hendra Gunawan', role: 'agen', phone: '628118880201' },
    create: {
      name: 'Hendra Gunawan',
      email: 'hendra@oxanoble.id',
      passwordHash: agentHash,
      phone: '628118880201',
      role: 'agen',
      promoOptIn: false,
    },
  });

  const agent2 = await prisma.user.upsert({
    where: { email: 'nadia@oxanoble.id' },
    update: { name: 'Nadia Kusuma', role: 'agen', phone: '628118880202' },
    create: {
      name: 'Nadia Kusuma',
      email: 'nadia@oxanoble.id',
      passwordHash: agentHash,
      phone: '628118880202',
      role: 'agen',
      promoOptIn: false,
    },
  });

  const customer1 = await prisma.user.upsert({
    where: { email: 'budi.santoso@gmail.com' },
    update: { name: 'Budi Santoso', role: 'customer', phone: '6281299001122' },
    create: {
      name: 'Budi Santoso',
      email: 'budi.santoso@gmail.com',
      passwordHash: customerHash,
      phone: '6281299001122',
      role: 'customer',
      promoOptIn: true,
    },
  });

  const customer2 = await prisma.user.upsert({
    where: { email: 'ratna.dewi@gmail.com' },
    update: { name: 'Ratna Dewi', role: 'customer', phone: '6281388002211', promoOptIn: true },
    create: {
      name: 'Ratna Dewi',
      email: 'ratna.dewi@gmail.com',
      passwordHash: customerHash,
      phone: '6281388002211',
      role: 'customer',
      promoOptIn: true,
    },
  });

  await prisma.user.upsert({
    where: { email: 'susanto.lim@gmail.com' },
    update: { name: 'Susanto Lim', role: 'customer', phone: '6281199004455', promoOptIn: true },
    create: {
      name: 'Susanto Lim',
      email: 'susanto.lim@gmail.com',
      passwordHash: customerHash,
      phone: '6281199004455',
      role: 'customer',
      promoOptIn: true,
    },
  });

  const hotspotSeeds = [
    {
      name: 'PIK Avenue Mall',
      category: 'Mal & Kuliner',
      area: 'PIK 1',
      latitude: -6.1095,
      longitude: 106.7405,
    },
    {
      name: 'Aloha Pasir Putih PIK 2',
      category: 'Mal & Kuliner',
      area: 'PIK 2',
      latitude: -6.0468,
      longitude: 106.7052,
    },
    {
      name: 'Tzu Chi School PIK',
      category: 'Sekolah',
      area: 'PIK 1',
      latitude: -6.1066,
      longitude: 106.7368,
    },
    {
      name: 'St. Johannes Berchmans School PIK 2',
      category: 'Sekolah',
      area: 'PIK 2',
      latitude: -6.0585,
      longitude: 106.701,
    },
    {
      name: 'RS Pantai Indah Kapuk',
      category: 'Rumah Sakit',
      area: 'PIK 1',
      latitude: -6.1116,
      longitude: 106.7528,
    },
    {
      name: 'RS Hermina PIK 2',
      category: 'Rumah Sakit',
      area: 'PIK 2',
      latitude: -6.063,
      longitude: 106.7045,
    },
    {
      name: 'Gerbang Tol Kamal Muara (Sedyatmo)',
      category: 'Akses Tol',
      area: 'PIK 1',
      latitude: -6.1165,
      longitude: 106.729,
    },
    {
      name: 'Interchange Tol Kataraja PIK 2',
      category: 'Akses Tol',
      area: 'PIK 2',
      latitude: -6.0695,
      longitude: 106.6975,
    },
  ];

  const hotspots = [];
  for (const item of hotspotSeeds) {
    const hs = await prisma.hotspot.upsert({
      where: { name_area: { name: item.name, area: item.area } },
      update: {
        category: item.category,
        latitude: item.latitude,
        longitude: item.longitude,
      },
      create: item,
    });
    hotspots.push(hs);
  }

  const propertySeeds: Array<{
    title: string;
    slug: string;
    area: string;
    clusterName: string;
    category: string;
    status: string;
    price: bigint;
    landArea: number;
    buildingArea: number | null;
    floors: number | null;
    bedrooms: number | null;
    bathrooms: number | null;
    condition: string;
    description: string;
    metaTitle: string | null;
    metaDescription: string | null;
    extraSpecs: Prisma.InputJsonValue | null;
    facilities: string[];
    images: string[];
    latitude: number;
    longitude: number;
    agentId: string;
  }> = [
    {
      title: 'Rumah Mewah 3 Lantai View Taman Bukit Golf PIK 1',
      slug: 'rumah-mewah-3-lantai-bukit-golf-pik-1',
      area: 'PIK 1',
      clusterName: 'Bukit Golf Mediterania',
      category: 'Rumah',
      status: 'Tersedia',
      price: BigInt('12500000000'),
      landArea: 300,
      buildingArea: 460,
      floors: 3,
      bedrooms: 5,
      bathrooms: 5,
      condition: 'Siap Huni — Semi Furnished',
      description:
        'Hunian luas berarsitektur tropis kontemporer di koridor tenang Bukit Golf Mediterania PIK 1. Dilengkapi kamar tidur lantai dasar untuk kenyamanan orang tua, tata ruang terang dengan bukaan jendela besar, dapur bersih dan kotor terpisah, serta garasi dan carport untuk 3 mobil.',
      metaTitle: 'Rumah Mewah 3 Lantai Bukit Golf PIK 1 — 5 KT Siap Huni',
      metaDescription:
        'Rumah mewah 3 lantai di Bukit Golf Mediterania PIK 1, LT 300 m², 5 KT lengkap kamar lantai dasar & taman privat. Jadwalkan survei resmi Oxa Noble.',
      extraSpecs: null,
      facilities: [
        'Kamar Tidur Lantai 1',
        'Keamanan 24 Jam & One Gate System',
        'Taman Belakang Privat',
        'Garasi & Carport 3 Mobil',
        'Listrik 11.000 VA',
        'Bebas Banjir',
      ],
      images: [
        'https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?auto=format&fit=crop&w=1400&q=80',
        'https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=1400&q=80',
        'https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?auto=format&fit=crop&w=1400&q=80',
        'https://images.unsplash.com/photo-1600566753376-12c8ab7fb75b?auto=format&fit=crop&w=1400&q=80',
      ],
      latitude: -6.1048,
      longitude: 106.7432,
      agentId: agent1.id,
    },
    {
      title: 'Rumah Pasir Putih Residences Hadap Utara PIK 2',
      slug: 'rumah-pasir-putih-residences-hadap-utara-pik-2',
      area: 'PIK 2',
      clusterName: 'Pasir Putih Residences',
      category: 'Rumah',
      status: 'Tersedia',
      price: BigInt('6800000000'),
      landArea: 180,
      buildingArea: 245,
      floors: 2,
      bedrooms: 4,
      bathrooms: 4,
      condition: 'Baru — Unfurnished',
      description:
        'Unit baru 2 lantai dengan sirkulasi udara silang dan pencahayaan alami maksimal di kawasan Pasir Putih Residences PIK 2. Berjalan kaki menuju taman danau pasir putih, jalur jogging, serta clubhouse eksklusif penghuni dengan sistem keamanan 24 jam.',
      metaTitle: 'Rumah Baru Pasir Putih Residences PIK 2 — Hadap Utara',
      metaDescription:
        'Rumah baru 2 lantai di Pasir Putih Residences PIK 2, LT 180 m², 4 KT, dekat danau & clubhouse eksklusif. Konsultasi dan survei langsung bersama Oxa Noble.',
      extraSpecs: null,
      facilities: [
        'Clubhouse & Kolam Renang Cluster',
        'Jogging Track Tepian Danau',
        'Keamanan 24 Jam & CCTV',
        'Row Jalan Lebar 10 Meter',
        'Smart Door Lock',
        'Carport 2 Mobil',
      ],
      images: [
        'https://images.unsplash.com/photo-1600585154526-990dced4db0d?auto=format&fit=crop&w=1400&q=80',
        'https://images.unsplash.com/photo-1600566753376-12c8ab7fb75b?auto=format&fit=crop&w=1400&q=80',
        'https://images.unsplash.com/photo-1600566753190-17f0baa2a6c3?auto=format&fit=crop&w=1400&q=80',
        'https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?auto=format&fit=crop&w=1400&q=80',
      ],
      latitude: -6.0532,
      longitude: 106.7068,
      agentId: agent2.id,
    },
    {
      title: 'Rumah Minimalis 2 Lantai Cluster Okinawa PIK 2',
      slug: 'rumah-minimalis-cluster-okinawa-pik-2',
      area: 'PIK 2',
      clusterName: 'Cluster Okinawa',
      category: 'Rumah',
      status: 'Terjual',
      price: BigInt('4200000000'),
      landArea: 120,
      buildingArea: 158,
      floors: 2,
      bedrooms: 3,
      bathrooms: 3,
      condition: 'Siap Huni — Full Furnished',
      description:
        'Rumah keluarga bergaya Jepang hangat dengan interior kayu oak natural, dapur bersih terpisah, dan akses cepat menuju jalur boulevard utama PIK 2.',
      metaTitle: null,
      metaDescription: null,
      extraSpecs: null,
      facilities: [
        'Taman Komunal Jepang',
        'Keamanan 24 Jam',
        'Full Kitchen Set',
        'Carport 2 Mobil',
      ],
      images: [
        'https://images.unsplash.com/photo-1600047509807-ba8f99d2cdde?auto=format&fit=crop&w=1400&q=80',
        'https://images.unsplash.com/photo-1600210492486-724fe5c67fb0?auto=format&fit=crop&w=1400&q=80',
      ],
      latitude: -6.0615,
      longitude: 106.7094,
      agentId: agent2.id,
    },
    {
      title: 'Apartemen Gold Coast 3BR Sea View Lantai Tinggi PIK 1',
      slug: 'apartemen-gold-coast-3br-sea-view-pik-1',
      area: 'PIK 1',
      clusterName: 'Gold Coast PIK',
      category: 'Apartemen',
      status: 'Tersedia',
      price: BigInt('3600000000'),
      landArea: 112,
      buildingArea: 112,
      floors: 1,
      bedrooms: 3,
      bathrooms: 2,
      condition: 'Siap Huni — Full Furnished',
      description:
        'Unit sudut 3 kamar tidur dengan panorama laut lepas dan sunset langsung dari balkon utama di Gold Coast PIK 1. Dilengkapi akses privat lift, dekat PIK Avenue Mall, serta fasilitas kolam renang indoor, sauna, dan gym lengkap bagi keluarga.',
      metaTitle: 'Apartemen Gold Coast PIK 1 — 3BR Sea View Full Furnished',
      metaDescription:
        'Unit corner 3BR luas 112 m² di Apartemen Gold Coast PIK 1 dengan pemandangan laut, private access lift, dan lokasi strategis dekat PIK Avenue Mall.',
      extraSpecs: null,
      facilities: [
        'Balkon Panorama Laut',
        'Kolam Renang Indoor & Outdoor',
        'Private Access Card Lift',
        'Pusat Kebugaran & Sauna',
        'Parkir Khusus Penghuni',
        'Keamanan 24 Jam',
      ],
      images: [
        'https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?auto=format&fit=crop&w=1400&q=80',
        'https://images.unsplash.com/photo-1502672260266-1c1ef2d93688?auto=format&fit=crop&w=1400&q=80',
        'https://images.unsplash.com/photo-1560448204-e02f11c3d0e2?auto=format&fit=crop&w=1400&q=80',
        'https://images.unsplash.com/photo-1484154218962-a197022b5858?auto=format&fit=crop&w=1400&q=80',
      ],
      latitude: -6.1072,
      longitude: 106.7421,
      agentId: agent1.id,
    },
    {
      title: 'Apartemen Tokyo Riverside 2BR Corner Tower Akihabara',
      slug: 'apartemen-tokyo-riverside-2br-corner-pik-2',
      area: 'PIK 2',
      clusterName: 'Tokyo Riverside Apartment',
      category: 'Apartemen',
      status: 'Tersedia',
      price: BigInt('850000000'),
      landArea: 38,
      buildingArea: 38,
      floors: 1,
      bedrooms: 2,
      bathrooms: 1,
      condition: 'Baru — Semi Furnished',
      description:
        'Unit sudut 2 kamar tidur yang rapi dan fungsional di kawasan pendidikan dan kuliner PIK 2.',
      metaTitle: null,
      metaDescription: null,
      extraSpecs: null,
      facilities: [
        'Tokyo Hub Lifestyle Mall',
        'Shuttle Bus Kawasan PIK 2',
        'Taman Refleksi & Jogging Track',
        'Keamanan 24 Jam & Access Card',
      ],
      images: [
        'https://images.unsplash.com/photo-1560448204-e02f11c3d0e2?auto=format&fit=crop&w=1400&q=80',
        'https://images.unsplash.com/photo-1484154218962-a197022b5858?auto=format&fit=crop&w=1400&q=80',
      ],
      latitude: -6.0562,
      longitude: 106.7024,
      agentId: agent2.id,
    },
    {
      title: 'Ruko Cordoba Boulevard 4 Lantai Hadap Jalan Utama PIK 1',
      slug: 'ruko-cordoba-boulevard-4-lantai-pik-1',
      area: 'PIK 1',
      clusterName: 'Ruko Cordoba',
      category: 'Ruko',
      status: 'Tersedia',
      price: BigInt('7900000000'),
      landArea: 90,
      buildingArea: 340,
      floors: 4,
      bedrooms: null,
      bathrooms: 4,
      condition: 'Siap Pakai — Terawat',
      description:
        'Ruko komersial 4 lantai di titik ramai kuliner dan perkantoran PIK 1 dengan visibilitas tinggi menghadap boulevard utama. Parkir depan luas, cocok untuk klinik, kantor akuntan, showroom, maupun restoran premium.',
      metaTitle: 'Ruko Cordoba Boulevard PIK 1 — 4 Lantai Hadap Jalan Utama',
      metaDescription:
        'Ruko 4 lantai siap pakai di Ruko Cordoba Boulevard PIK 1, LB 340 m², parkir luas dan trafik tinggi. Cocok untuk restoran, klinik, atau kantor.',
      extraSpecs: null,
      facilities: [
        'Parkir Depan Luas',
        'Hadap Boulevard Utama',
        'Listrik 16.500 VA',
        'Akses Loading Belakang',
        'Area Ramai Pejalan Kaki',
      ],
      images: [
        'https://images.unsplash.com/photo-1486406146926-c627a92ad1ab?auto=format&fit=crop&w=1400&q=80',
        'https://images.unsplash.com/photo-1497366216548-37526070297c?auto=format&fit=crop&w=1400&q=80',
        'https://images.unsplash.com/photo-1497366811353-6870744d04b2?auto=format&fit=crop&w=1400&q=80',
      ],
      latitude: -6.1108,
      longitude: 106.7458,
      agentId: agent1.id,
    },
    {
      title: 'Ruko La Riviera Riverview 3 Lantai Konsep Eropa',
      slug: 'ruko-la-riviera-riverview-3-lantai-pik-2',
      area: 'PIK 2',
      clusterName: 'La Riviera PIK 2',
      category: 'Ruko',
      status: 'Tersedia',
      price: BigInt('5400000000'),
      landArea: 75,
      buildingArea: 215,
      floors: 3,
      bedrooms: null,
      bathrooms: 3,
      condition: 'Baru — Siap Pakai',
      description:
        'Ruko 3 lantai berfasad klasik Belanda menghadap kanal wisata La Riviera PIK 2.',
      metaTitle: null,
      metaDescription: null,
      extraSpecs: null,
      facilities: [
        'Hadap Kanal Wisata La Riviera',
        'Area Alfresco Dining',
        'Parkir Komunal Luas',
        'Keamanan Kawasan 24 Jam',
      ],
      images: [
        'https://images.unsplash.com/photo-1555396273-367ea4eb4db5?auto=format&fit=crop&w=1400&q=80',
        'https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?auto=format&fit=crop&w=1400&q=80',
      ],
      latitude: -6.0598,
      longitude: 106.7126,
      agentId: agent2.id,
    },
    {
      title: 'Rukan The Broadway PIK 4 Lantai Lift Siap Kantor',
      slug: 'rukan-the-broadway-pik-4-lantai-lift-pik-1',
      area: 'PIK 1',
      clusterName: 'The Broadway PIK',
      category: 'Rukan',
      status: 'Tersedia',
      price: BigInt('9200000000'),
      landArea: 108,
      buildingArea: 410,
      floors: 4,
      bedrooms: null,
      bathrooms: 4,
      condition: 'Siap Pakai — Dilengkapi Lift',
      description:
        'Rumah kantor representatif 4 lantai di The Broadway PIK 1 dengan lift penumpang internal berkapasitas 6 orang. Sangat nyaman bagi jajaran direksi maupun klien senior tanpa perlu naik tangga, dekat akses tol bandara.',
      metaTitle: 'Rukan The Broadway PIK 1 — 4 Lantai dengan Lift Internal',
      metaDescription:
        'Rukan 4 lantai representatif di The Broadway PIK 1, LB 410 m², dilengkapi lift internal dan parkir 4 mobil. Akses cepat tol bandara Soekarno-Hatta.',
      extraSpecs: null,
      facilities: [
        'Lift Penumpang Internal',
        'Lobi Resepsionis Marmer',
        'Listrik 23.000 VA',
        'Parkir Khusus 4 Mobil',
        'Dekat Akses Tol Bandara',
      ],
      images: [
        'https://images.unsplash.com/photo-1497366811353-6870744d04b2?auto=format&fit=crop&w=1400&q=80',
        'https://images.unsplash.com/photo-1497366754035-f200968a6e72?auto=format&fit=crop&w=1400&q=80',
        'https://images.unsplash.com/photo-1497215842964-222b430dc094?auto=format&fit=crop&w=1400&q=80',
        'https://images.unsplash.com/photo-1486406146926-c627a92ad1ab?auto=format&fit=crop&w=1400&q=80',
      ],
      latitude: -6.1084,
      longitude: 106.7386,
      agentId: agent1.id,
    },
    {
      title: 'Rukan Soho The Bund 3 Lantai CBD PIK 2',
      slug: 'rukan-soho-the-bund-cbd-pik-2',
      area: 'PIK 2',
      clusterName: 'CBD The Bund PIK 2',
      category: 'Rukan',
      status: 'Tersedia',
      price: BigInt('6100000000'),
      landArea: 84,
      buildingArea: 252,
      floors: 3,
      bedrooms: null,
      bathrooms: 3,
      condition: 'Baru — Bare Unit',
      description:
        'Rukan modern di distrik bisnis CBD PIK 2 dengan langit-langit tinggi 4,2 meter di lantai dasar.',
      metaTitle: null,
      metaDescription: null,
      extraSpecs: null,
      facilities: [
        'Row Jalan Boulevard 30 Meter',
        'High Ceiling Lantai Dasar 4,2m',
        'Jaringan Fiber Optic Bisnis',
        'Parkir Basement & Surface',
      ],
      images: [
        'https://images.unsplash.com/photo-1545324418-cc1a3fa10c00?auto=format&fit=crop&w=1400&q=80',
        'https://images.unsplash.com/photo-1497215842964-222b430dc094?auto=format&fit=crop&w=1400&q=80',
      ],
      latitude: -6.0652,
      longitude: 106.7012,
      agentId: agent2.id,
    },
    {
      title: 'Gudang Multiguna Bizpark PIK 2 Akses Kontainer 40ft',
      slug: 'gudang-multiguna-bizpark-pik-2',
      area: 'PIK 2',
      clusterName: 'Bizpark PIK 2 Logistik',
      category: 'Gudang',
      status: 'Tersedia',
      price: BigInt('8500000000'),
      landArea: 450,
      buildingArea: 360,
      floors: 1,
      bedrooms: null,
      bathrooms: null,
      condition: 'Baru — Bebas Kuli Bongkar',
      description:
        'Gudang modern 3-in-1 (gudang, kantor mezzanine, dan showroom) berplafon tinggi 9 meter dengan lantai beton bertulang kuat menahan beban berat 3 ton/m². Akses mulus kontainer 40 feet serta dekat bandara Soekarno-Hatta dan interchange tol Kataraja.',
      metaTitle: 'Gudang Bizpark PIK 2 — Plafon 9m Akses Kontainer 40ft',
      metaDescription:
        'Gudang multiguna 3-in-1 di Bizpark PIK 2, LT 450 m², LB 360 m², plafon 9m, lantai 3 ton/m², bebas kuli bongkar & akses kontainer 40ft.',
      extraSpecs: {
        ceilingHeight: '9m',
        accessRoad: 'Kontainer 40ft (Row 18m)',
      },
      facilities: [
        'Plafon 9m',
        'Kontainer 40ft',
        'Lantai Beton 3 Ton/m2',
        'Bebas Pungli & Kuli Bongkar',
        'Keamanan Estate 24 Jam',
        'Row Jalan 18 Meter',
      ],
      images: [
        'https://images.unsplash.com/photo-1586528116311-ad8dd3c8310d?auto=format&fit=crop&w=1400&q=80',
        'https://images.unsplash.com/photo-1553413077-190dd305871c?auto=format&fit=crop&w=1400&q=80',
        'https://images.unsplash.com/photo-1486406146926-c627a92ad1ab?auto=format&fit=crop&w=1400&q=80',
      ],
      latitude: -6.0714,
      longitude: 106.6938,
      agentId: agent1.id,
    },
    {
      title: 'Kavling Hook Long Beach PIK 1 Siap Bangun',
      slug: 'kavling-hook-long-beach-pik-1',
      area: 'PIK 1',
      clusterName: 'Long Beach PIK 1',
      category: 'Kavling',
      status: 'Tersedia',
      price: BigInt('15000000000'),
      landArea: 450,
      buildingArea: null,
      floors: null,
      bedrooms: null,
      bathrooms: null,
      condition: 'Tanah Matang — SHM',
      description:
        'Tanah kavling posisi sudut (hook) berbentuk kotak sempurna di lingkungan hunian paling mapan di PIK 1. Bebas mendesain rumah impian dengan akses cepat ke sekolah Tzu Chi dan PIK Avenue Mall, dilengkapi sertifikat SHM.',
      metaTitle: 'Kavling Hook Long Beach PIK 1 — LT 450 m² SHM Siap Bangun',
      metaDescription:
        'Kavling hook 15x30m (450 m²) di Long Beach PIK 1, hadap Utara-Timur, sertifikat SHM di cluster mapan dekat Tzu Chi School & PIK Avenue.',
      extraSpecs: {
        dimensions: '15×30m',
        facing: 'Utara-Timur',
        shape: 'Kotak Hook',
      },
      facilities: [
        'Dimensi 15×30m',
        'Hadap Utara-Timur',
        'Bentuk Kotak Hook',
        'Sertifikat Hak Milik (SHM)',
        'Lingkungan Cluster Terbentuk',
        'Saluran Bawah Tanah',
      ],
      images: [
        'https://images.unsplash.com/photo-1500382017468-9049fed747ef?auto=format&fit=crop&w=1400&q=80',
        'https://images.unsplash.com/photo-1512917774080-9991f1c4c750?auto=format&fit=crop&w=1400&q=80',
      ],
      latitude: -6.1029,
      longitude: 106.7375,
      agentId: agent1.id,
    },
    {
      title: 'Kavling Tepian Danau Pasir Putih PIK 2',
      slug: 'kavling-tepian-danau-pasir-putih-pik-2',
      area: 'PIK 2',
      clusterName: 'Pasir Putih Lakefront',
      category: 'Kavling',
      status: 'Tersedia',
      price: BigInt('5000000000'),
      landArea: 250,
      buildingArea: null,
      floors: null,
      bedrooms: null,
      bathrooms: null,
      condition: 'Tanah Matang — PPJB Siap AJB',
      description:
        'Kavling eksklusif 10×25m menghadap danau pasir putih di PIK 2.',
      metaTitle: null,
      metaDescription: null,
      extraSpecs: {
        dimensions: '10×25m',
        facing: 'Utara',
        shape: 'Kotak',
      },
      facilities: [
        'Dimensi 10×25m',
        'Hadap Utara',
        'Bentuk Kotak',
        'View Danau Pasir Putih',
        'Utilitas Listrik & Air Bawah Tanah',
        'Keamanan Cluster 24 Jam',
      ],
      images: [
        'https://images.unsplash.com/photo-1500530855697-b586d89ba3ee?auto=format&fit=crop&w=1400&q=80',
        'https://images.unsplash.com/photo-1600585152220-90363fe7e115?auto=format&fit=crop&w=1400&q=80',
      ],
      latitude: -6.0504,
      longitude: 106.7041,
      agentId: agent2.id,
    },
  ];

  const savedProperties: Array<{
    id: string;
    slug: string;
    area: string;
    category: string;
    price: bigint;
    agentId: string | null;
  }> = [];

  for (const prop of propertySeeds) {
    const saved = await prisma.property.upsert({
      where: { slug: prop.slug },
      update: {
        title: prop.title,
        area: prop.area,
        clusterName: prop.clusterName,
        category: prop.category,
        status: prop.status,
        price: prop.price,
        landArea: prop.landArea,
        buildingArea: prop.buildingArea,
        floors: prop.floors,
        bedrooms: prop.bedrooms,
        bathrooms: prop.bathrooms,
        condition: prop.condition,
        description: prop.description,
        metaTitle: prop.metaTitle,
        metaDescription: prop.metaDescription,
        extraSpecs: prop.extraSpecs ?? Prisma.DbNull,
        facilities: prop.facilities,
        images: prop.images,
        latitude: prop.latitude,
        longitude: prop.longitude,
        agentId: prop.agentId,
      },
      create: {
        ...prop,
        extraSpecs: prop.extraSpecs ?? Prisma.DbNull,
      },
    });

    savedProperties.push({
      id: saved.id,
      slug: saved.slug,
      area: saved.area,
      category: saved.category,
      price: saved.price,
      agentId: saved.agentId,
    });

    const nearestHotspots = hotspots
      .map((hs) => ({
        hotspotId: hs.id,
        distanceKm: haversineKm(saved.latitude, saved.longitude, hs.latitude, hs.longitude),
      }))
      .sort((a, b) => a.distanceKm - b.distanceKm)
      .slice(0, 4);

    for (const rel of nearestHotspots) {
      await prisma.propertyHotspot.upsert({
        where: {
          propertyId_hotspotId: {
            propertyId: saved.id,
            hotspotId: rel.hotspotId,
          },
        },
        update: {
          distanceKm: rel.distanceKm,
          driveMinutes: estimateDriveMinutes(rel.distanceKm),
        },
        create: {
          propertyId: saved.id,
          hotspotId: rel.hotspotId,
          distanceKm: rel.distanceKm,
          driveMinutes: estimateDriveMinutes(rel.distanceKm),
        },
      });
    }
  }

  const defaultSettings = [
    { key: 'brand_name', value: 'OXA NOBLE' },
    { key: 'brand_logo_url', value: '' },
    { key: 'admin_wa_number', value: '628118880101' },
    { key: 'cs_wa_number', value: '628118880202' },
  ];

  for (const setting of defaultSettings) {
    await prisma.siteSetting.upsert({
      where: { key: setting.key },
      update: {},
      create: setting,
    });
  }

  // Seed favorit awal agar fitur prospek hangat (>=2 favorit tanpa survei) punya data nyata
  const favCount = await prisma.favorite.count();
  if (favCount === 0 && savedProperties.length >= 4) {
    await prisma.favorite.createMany({
      data: [
        { userId: customer2.id, propertyId: savedProperties[0].id },
        { userId: customer2.id, propertyId: savedProperties[1].id },
        { userId: customer2.id, propertyId: savedProperties[3].id },
        { userId: customer1.id, propertyId: savedProperties[1].id },
      ],
      skipDuplicates: true,
    });
  }

  // Seed CRM Leads realistis (Closed + dealValue, Lost + lostReason, New Lead > 24 jam)
  const existingLeadCount = await prisma.lead.count();
  if (existingLeadCount === 0 && savedProperties.length >= 10) {
    const bySlug = new Map(savedProperties.map((p) => [p.slug, p]));
    const pBukitGolf = bySlug.get('rumah-mewah-3-lantai-bukit-golf-pik-1')!;
    const pPasirPutih = bySlug.get('rumah-pasir-putih-residences-hadap-utara-pik-2')!;
    const pOkinawa = bySlug.get('rumah-minimalis-cluster-okinawa-pik-2')!;
    const pGoldCoast = bySlug.get('apartemen-gold-coast-3br-sea-view-pik-1')!;
    const pCordoba = bySlug.get('ruko-cordoba-boulevard-4-lantai-pik-1')!;
    const pRiviera = bySlug.get('ruko-la-riviera-riverview-3-lantai-pik-2')!;
    const pBroadway = bySlug.get('rukan-the-broadway-pik-4-lantai-lift-pik-1')!;
    const pGudang = bySlug.get('gudang-multiguna-bizpark-pik-2')!;
    const pKavling = bySlug.get('kavling-tepian-danau-pasir-putih-pik-2')!;

    await prisma.lead.createMany({
      data: [
        {
          customerName: 'Bapak Gunawan Hartono',
          customerPhone: '628119001122',
          propertyId: pOkinawa.id,
          agentId: agent2.id,
          source: 'Survei Web',
          topic: 'Pembelian Tunai Bertahap',
          notes: 'Sudah tanda jadi dan pelunasan selesai.',
          stage: 'Closed',
          dealValue: BigInt('4100000000'),
          stageUpdatedAt: daysAgo(4),
          createdAt: daysAgo(18),
        },
        {
          customerName: 'Ibu Linda Wijaya',
          customerPhone: '628128003344',
          propertyId: pGoldCoast.id,
          agentId: agent1.id,
          source: 'Pertanyaan Cepat',
          topic: 'Tanya Harga Net',
          notes: 'Deal untuk unit keluarga akhir pekan.',
          stage: 'Closed',
          dealValue: BigInt('3500000000'),
          stageUpdatedAt: daysAgo(7),
          createdAt: daysAgo(21),
        },
        {
          customerName: 'PT Logistik Nusantara',
          customerPhone: '628117778899',
          propertyId: pGudang.id,
          agentId: agent1.id,
          source: 'Manual',
          topic: 'Gudang Distribusi Bandara',
          notes: 'Sedang finalisasi penawaran harga net direksi.',
          stage: 'Negotiation',
          stageUpdatedAt: daysAgo(2),
          createdAt: daysAgo(10),
        },
        {
          customerName: 'Bapak Hendarto Tan',
          customerPhone: '6281311223344',
          propertyId: pBukitGolf.id,
          agentId: agent1.id,
          source: 'Survei Web',
          topic: 'Jadwal Survei Lokasi',
          notes: 'Ingin melihat kamar tidur lantai 1 bersama orang tua.',
          stage: 'Survey Scheduled',
          stageUpdatedAt: daysAgo(1),
          createdAt: daysAgo(5),
        },
        {
          customerName: 'Ibu Kartika Sari',
          customerPhone: '6281299112233',
          propertyId: pPasirPutih.id,
          agentId: agent2.id,
          source: 'Survei Web',
          topic: 'Jadwal Survei Lokasi',
          notes: 'Tertarik rumah hadap utara dekat danau.',
          stage: 'Survey Scheduled',
          stageUpdatedAt: daysAgo(1),
          createdAt: daysAgo(6),
        },
        {
          customerName: 'dr. Andreas Kurniawan',
          customerPhone: '6281599887766',
          propertyId: pCordoba.id,
          agentId: agent1.id,
          source: 'Pertanyaan Cepat',
          topic: 'Minta Brosur & Denah',
          notes: 'Rencana buka klinik spesialis 4 lantai.',
          stage: 'Interested',
          stageUpdatedAt: daysAgo(3),
          createdAt: daysAgo(8),
        },
        {
          customerName: 'Ibu Melati Kusuma',
          customerPhone: '6281788990011',
          propertyId: pRiviera.id,
          agentId: agent2.id,
          source: 'Chatbot AI',
          topic: 'Ruko Kanal PIK 2',
          notes: 'Sudah dihubungi via WA, menunggu jadwal kosong.',
          stage: 'Contacted',
          stageUpdatedAt: daysAgo(2),
          createdAt: daysAgo(4),
        },
        {
          customerName: 'Bapak Rudi Setiawan',
          customerPhone: '6281233445566',
          propertyId: pBroadway.id,
          agentId: agent1.id,
          source: 'Pertanyaan Cepat',
          topic: 'Tanya Harga Net',
          notes: 'Belum ada follow-up dari tim sejak pesan masuk.',
          stage: 'New Lead',
          stageUpdatedAt: daysAgo(2, 6),
          createdAt: daysAgo(2, 6),
        },
        {
          customerName: 'Ibu Yuliana Halim',
          customerPhone: '6281366778899',
          propertyId: pKavling.id,
          agentId: agent2.id,
          source: 'Pertanyaan Cepat',
          topic: 'Cek Legalitas & Sertifikat',
          notes: 'Menanyakan proses AJB kavling tepian danau.',
          stage: 'New Lead',
          stageUpdatedAt: daysAgo(3, 2),
          createdAt: daysAgo(3, 2),
        },
        {
          customerName: 'Bapak Darmawan',
          customerPhone: '6281144556677',
          propertyId: pBukitGolf.id,
          agentId: agent1.id,
          source: 'Pertanyaan Cepat',
          topic: 'Tanya Harga Net',
          stage: 'Lost',
          lostReason: 'Harga terlalu tinggi',
          stageUpdatedAt: daysAgo(5),
          createdAt: daysAgo(15),
        },
        {
          customerName: 'Ibu Siska Permata',
          customerPhone: '6281822334455',
          propertyId: pRiviera.id,
          agentId: agent2.id,
          source: 'Chatbot AI',
          topic: 'Ruko Usaha Kafe',
          stage: 'Lost',
          lostReason: 'Lokasi/fasilitas kurang cocok',
          stageUpdatedAt: daysAgo(6),
          createdAt: daysAgo(14),
        },
        {
          customerName: 'Bapak Fajar Pratama',
          customerPhone: '6281911223344',
          propertyId: pPasirPutih.id,
          agentId: agent2.id,
          source: 'Pertanyaan Cepat',
          topic: 'Minta Brosur & Denah',
          stage: 'Lost',
          lostReason: 'Tidak merespons',
          stageUpdatedAt: daysAgo(8),
          createdAt: daysAgo(19),
        },
      ],
    });
  }

  // Seed Survey realistis
  const existingSurveyCount = await prisma.survey.count();
  if (existingSurveyCount === 0 && savedProperties.length >= 6) {
    await prisma.survey.createMany({
      data: [
        {
          userId: customer1.id,
          propertyId: savedProperties[0].id,
          agentId: agent1.id,
          customerName: 'Bapak Hendarto Tan',
          customerPhone: '6281311223344',
          surveyDate: new Date(Date.now() + 2 * 24 * 60 * 60 * 1000),
          surveyTime: '11:00 WIB',
          status: 'Dikonfirmasi',
          notes: 'Datang bersama orang tua.',
        },
        {
          propertyId: savedProperties[1].id,
          agentId: agent2.id,
          customerName: 'Ibu Kartika Sari',
          customerPhone: '6281299112233',
          surveyDate: new Date(Date.now() + 3 * 24 * 60 * 60 * 1000),
          surveyTime: '14:00 WIB',
          status: 'Menunggu',
          notes: 'Mohon share titik temu cluster.',
        },
        {
          propertyId: savedProperties[3].id,
          agentId: agent1.id,
          customerName: 'Ibu Linda Wijaya',
          customerPhone: '628128003344',
          surveyDate: daysAgo(10),
          surveyTime: '09:00 WIB',
          status: 'Selesai',
          notes: 'Sudah deal.',
        },
        {
          propertyId: savedProperties[2].id,
          agentId: agent2.id,
          customerName: 'Bapak Gunawan Hartono',
          customerPhone: '628119001122',
          surveyDate: daysAgo(12),
          surveyTime: '16:00 WIB',
          status: 'Selesai',
          notes: 'Lanjut pelunasan.',
        },
      ],
    });
  }

  // Seed 30 hari AnalyticsEvent realistis
  const existingEvents = await prisma.analyticsEvent.count();
  if (existingEvents === 0 && savedProperties.length >= 12) {
    const eventsToCreate: Prisma.AnalyticsEventCreateManyInput[] = [];
    const sources: Array<{
      referrer: string | null;
      utmSource: string | null;
      utmMedium: string | null;
    }> = [
      { referrer: 'https://www.google.com/', utmSource: 'google', utmMedium: 'organic' },
      { referrer: 'https://www.google.co.id/', utmSource: 'google', utmMedium: 'organic' },
      { referrer: 'https://www.instagram.com/', utmSource: 'instagram', utmMedium: 'social' },
      { referrer: null, utmSource: null, utmMedium: null },
      { referrer: 'https://m.facebook.com/', utmSource: 'facebook', utmMedium: 'cpc' },
    ];

    const searchSamples = [
      { area: 'PIK 2', category: 'Rumah', minPrice: 3_000_000_000, maxPrice: 7_000_000_000 },
      { area: 'PIK 2', category: 'Rumah', minPrice: 2_000_000_000, maxPrice: 5_000_000_000 },
      { area: 'PIK 1', category: 'Rumah', minPrice: 5_000_000_000, maxPrice: 10_000_000_000 },
      { area: 'PIK 2', category: 'Ruko', minPrice: 2_000_000_000, maxPrice: 5_000_000_000 },
      { area: 'PIK 1', category: 'Apartemen', minPrice: 0, maxPrice: 2_000_000_000 },
      { area: 'PIK 2', category: 'Gudang', minPrice: 5_000_000_000, maxPrice: 10_000_000_000 },
      { area: 'PIK 2', category: 'Kavling', minPrice: 2_000_000_000, maxPrice: 5_000_000_000 },
    ];

    // 30 hari tren harian: page_view, property_view, wa_cs_click, search_query, smart_finder_run, compare_run
    for (let day = 0; day < 30; day += 1) {
      const visitsToday = day < 14 ? 7 : 5;
      for (let idx = 0; idx < visitsToday; idx += 1) {
        const visitorHash = `seed-v-${day}-${idx % 4}`;
        const src = sources[(day + idx) % sources.length];
        const deviceType = (day + idx) % 3 === 0 ? 'desktop' : 'mobile';
        const ts = daysAgo(day, idx * 2 + 1);

        eventsToCreate.push({
          eventType: 'page_view',
          visitorHash,
          path: '/',
          referrer: src.referrer,
          utmSource: src.utmSource,
          utmMedium: src.utmMedium,
          deviceType,
          createdAt: ts,
        });

        const prop = savedProperties[(day * 3 + idx) % savedProperties.length];
        eventsToCreate.push({
          eventType: 'property_view',
          visitorHash,
          path: `/properti/${prop.slug}`,
          propertyId: prop.id,
          referrer: src.referrer,
          utmSource: src.utmSource,
          utmMedium: src.utmMedium,
          deviceType,
          metadata: { area: prop.area, category: prop.category },
          createdAt: ts,
        });

        // Klik WA CS pada sebagian kunjungan (sengaja dikurangi di unit index 4 & 6 agar highViewLowInquiry terlihat nyata)
        const isLowInquiryUnit =
          prop.id === savedProperties[4].id || prop.id === savedProperties[6].id;
        if (!isLowInquiryUnit && (day + idx) % 4 === 0) {
          eventsToCreate.push({
            eventType: 'wa_cs_click',
            visitorHash,
            path: `/properti/${prop.slug}`,
            propertyId: prop.id,
            referrer: src.referrer,
            utmSource: src.utmSource,
            utmMedium: src.utmMedium,
            deviceType,
            metadata: { area: prop.area, category: prop.category },
            createdAt: ts,
          });
        }

        if (idx === 0) {
          const sample = searchSamples[day % searchSamples.length];
          eventsToCreate.push({
            eventType: 'search_query',
            visitorHash,
            path: '/',
            deviceType,
            metadata: sample,
            createdAt: ts,
          });
        }

        if (idx === 1 && day % 2 === 0) {
          const sample = searchSamples[(day + 2) % searchSamples.length];
          eventsToCreate.push({
            eventType: 'smart_finder_run',
            visitorHash,
            path: '/pencarian-pintar',
            deviceType,
            metadata: {
              ...sample,
              budgetPreset: sample.maxPrice <= 5_000_000_000 ? '3b_7b' : '7b_12b',
            },
            createdAt: ts,
          });
        }

        if (idx === 2 && day % 3 === 0) {
          eventsToCreate.push({
            eventType: 'compare_run',
            visitorHash,
            path: '/bandingkan',
            deviceType,
            metadata: { priority: day % 2 === 0 ? 'Keluarga' : 'Investasi', unitCount: 2 },
            createdAt: ts,
          });
        }
      }
    }

    // Tambahan traffic khusus pada 2 unit (Apartemen Tokyo & Ruko La Riviera) dan unit Terjual (Okinawa)
    const highViewTargets = [savedProperties[4], savedProperties[6], savedProperties[2]];
    for (const target of highViewTargets) {
      for (let k = 0; k < 18; k += 1) {
        eventsToCreate.push({
          eventType: 'property_view',
          visitorHash: `seed-hv-${target.slug.slice(0, 6)}-${k}`,
          path: `/properti/${target.slug}`,
          propertyId: target.id,
          referrer: 'https://www.google.com/',
          utmSource: 'google',
          utmMedium: 'organic',
          deviceType: k % 4 === 0 ? 'desktop' : 'mobile',
          metadata: { area: target.area, category: target.category },
          createdAt: daysAgo(k % 20, k % 6),
        });
      }
    }

    await prisma.analyticsEvent.createMany({ data: eventsToCreate });
  }

  // Seed ChatLog realistis
  const existingChatLogs = await prisma.chatLog.count();
  if (existingChatLogs === 0 && savedProperties.length >= 10) {
    await prisma.chatLog.createMany({
      data: [
        {
          sessionKey: 'chat-s1',
          propertyId: savedProperties[1].id,
          userMessage: 'Saya cari rumah di PIK 2 di bawah 7 miliar yang ada taman',
          detectedArea: 'PIK 2',
          detectedCategory: 'Rumah',
          escalatedToWa: false,
          recommendedCount: 2,
          createdAt: daysAgo(2),
        },
        {
          sessionKey: 'chat-s2',
          propertyId: savedProperties[0].id,
          userMessage: 'Apakah rumah Bukit Golf bisa nego harga net dan KPR?',
          detectedArea: 'PIK 1',
          detectedCategory: 'Rumah',
          escalatedToWa: true,
          recommendedCount: 1,
          createdAt: daysAgo(3),
        },
        {
          sessionKey: 'chat-s3',
          userMessage: 'Ada rumah PIK 2 di bawah 3 miliar yang 3 kamar tidur?',
          detectedArea: 'PIK 2',
          detectedCategory: 'Rumah',
          escalatedToWa: true,
          recommendedCount: 0,
          createdAt: daysAgo(4),
        },
        {
          sessionKey: 'chat-s4',
          propertyId: savedProperties[9].id,
          userMessage: 'Gudang di PIK 2 yang masuk kontainer 40 feet dan plafon tinggi',
          detectedArea: 'PIK 2',
          detectedCategory: 'Gudang',
          escalatedToWa: false,
          recommendedCount: 1,
          createdAt: daysAgo(5),
        },
        {
          sessionKey: 'chat-s5',
          userMessage: 'Cari ruko di PIK 1 yang cocok untuk klinik gigi',
          detectedArea: 'PIK 1',
          detectedCategory: 'Ruko',
          escalatedToWa: false,
          recommendedCount: 1,
          createdAt: daysAgo(6),
        },
        {
          sessionKey: 'chat-s6',
          userMessage: 'Ada ruko sewa tahunan di dekat PIK Avenue?',
          detectedArea: 'PIK 1',
          detectedCategory: 'Ruko',
          escalatedToWa: true,
          recommendedCount: 0,
          createdAt: daysAgo(8),
        },
        {
          sessionKey: 'chat-s7',
          propertyId: savedProperties[11].id,
          userMessage: 'Berapa biaya AJB dan sertifikat untuk kavling Pasir Putih?',
          detectedArea: 'PIK 2',
          detectedCategory: 'Kavling',
          escalatedToWa: true,
          recommendedCount: 1,
          createdAt: daysAgo(9),
        },
        {
          sessionKey: 'chat-s8',
          userMessage: 'Apartemen di PIK 2 untuk investasi di bawah 1 miliar',
          detectedArea: 'PIK 2',
          detectedCategory: 'Apartemen',
          escalatedToWa: false,
          recommendedCount: 1,
          createdAt: daysAgo(11),
        },
      ],
    });
  }


  // =================================================================
  // FASE 9D — Data Demo Idempoten (Umur Stok 45–75h, UTM Leads, SLA LeadActivity, Zero-Result Search & Compare propertyIds)
  // =================================================================
  if (savedProperties.length >= 12) {
    // 1. Set umur tayang 52–72 hari untuk beberapa unit Tersedia (uji Days on Market & Overpriced)
    const stagnantSlugAges: Array<{ slug: string; daysOld: number }> = [
      { slug: 'kavling-hook-long-beach-pik-1', daysOld: 68 },
      { slug: 'ruko-la-riviera-riverview-3-lantai-pik-2', daysOld: 56 },
      { slug: 'apartemen-tokyo-riverside-2br-corner-pik-2', daysOld: 49 },
    ];
    for (const item of stagnantSlugAges) {
      await prisma.property.updateMany({
        where: {
          slug: item.slug,
          createdAt: { gt: daysAgo(40) },
        },
        data: { createdAt: daysAgo(item.daysOld) },
      });
    }

    // 2. Backfill utmSource & utmCampaign pada Lead yang belum memiliki atribusi UTM
    const leadsWithoutUtm = await prisma.lead.findMany({
      where: { utmSource: null },
      select: { id: true, stage: true, source: true },
      orderBy: { createdAt: 'asc' },
    });
    const utmPlan: Array<{ utmSource: string; utmCampaign: string | null }> = [
      { utmSource: 'google', utmCampaign: 'seo-pik-2' },
      { utmSource: 'google', utmCampaign: 'seo-pik-1' },
      { utmSource: 'instagram', utmCampaign: 'ig-reels-q4' },
      { utmSource: 'facebook', utmCampaign: 'fb-lead-pik2' },
      { utmSource: 'google', utmCampaign: 'google-search' },
    ];
    for (let i = 0; i < leadsWithoutUtm.length; i += 1) {
      const targetLead = leadsWithoutUtm[i];
      const chosen = utmPlan[i % utmPlan.length];
      await prisma.lead.update({
        where: { id: targetLead.id },
        data: {
          utmSource: chosen.utmSource,
          utmCampaign: chosen.utmCampaign,
        },
      });
    }

    // 3. Seed LeadActivity realistis untuk perhitungan Agent Response SLA (Hendra cepat ~75 mnt, Nadia lambat ~320 mnt)
    const existingActivities = await prisma.leadActivity.count();
    if (existingActivities === 0) {
      const allLeadsForSla = await prisma.lead.findMany({
        where: { stage: { not: 'New Lead' } },
        select: { id: true, agentId: true, stage: true, createdAt: true },
      });
      const activitySeeds: Prisma.LeadActivityCreateManyInput[] = [];
      for (const l of allLeadsForSla) {
        const delayMinutes = l.agentId === agent1.id ? 75 : 315;
        activitySeeds.push({
          leadId: l.id,
          actorId: l.agentId ?? admin.id,
          type: 'wa_sent',
          content:
            'Template WA sapaan & konfirmasi minat unit dikirim kepada calon pembeli.',
          createdAt: new Date(l.createdAt.getTime() + delayMinutes * 60_000),
        });
      }
      if (activitySeeds.length > 0) {
        await prisma.leadActivity.createMany({ data: activitySeeds });
      }
    }

    // 4. Tambah variasi Survey Dibatalkan/Selesai untuk Show-Up Rate per slot jam
    const totalSurveyNow = await prisma.survey.count();
    if (totalSurveyNow < 7) {
      await prisma.survey.createMany({
        data: [
          {
            propertyId: savedProperties[5].id,
            agentId: agent1.id,
            customerName: 'dr. Andreas Kurniawan',
            customerPhone: '6281599887766',
            surveyDate: daysAgo(6),
            surveyTime: '14:00 WIB',
            status: 'Dibatalkan',
            notes: 'Berhalangan mendadak, minta jadwal ulang.',
          },
          {
            propertyId: savedProperties[6].id,
            agentId: agent2.id,
            customerName: 'Ibu Siska Permata',
            customerPhone: '6281822334455',
            surveyDate: daysAgo(9),
            surveyTime: '14:00 WIB',
            status: 'Dibatalkan',
            notes: 'Batal berkunjung.',
          },
          {
            propertyId: savedProperties[9].id,
            agentId: agent1.id,
            customerName: 'PT Logistik Nusantara',
            customerPhone: '628117778899',
            surveyDate: daysAgo(4),
            surveyTime: '11:00 WIB',
            status: 'Selesai',
            notes: 'Lanjut tahap negosiasi harga net.',
          },
        ],
      });
    }

    // 5. Seed event search_query ber-resultsCount: 0 & compare_run ber-propertyIds
    const existingCompareEvents = await prisma.analyticsEvent.findMany({
      where: { eventType: 'compare_run' },
      select: { id: true, metadata: true },
      take: 5,
    });
    const hasCompareWithIds = existingCompareEvents.some((ev) => {
      const m = ev.metadata as Record<string, unknown> | null;
      return Array.isArray(m?.propertyIds) && m.propertyIds.length >= 2;
    });

    if (!hasCompareWithIds) {
      const p0 = savedProperties[0];
      const p1 = savedProperties[1];
      const p4 = savedProperties[4];
      const p6 = savedProperties[6];
      const p9 = savedProperties[9];

      const extraEvents: Prisma.AnalyticsEventCreateManyInput[] = [
        // Pencarian kosong (resultsCount: 0)
        {
          eventType: 'search_query',
          visitorHash: 'seed-zr-1',
          path: '/',
          deviceType: 'mobile',
          metadata: {
            area: 'PIK 2',
            category: 'Rumah',
            maxPrice: 3_000_000_000,
            q: 'rumah 3 miliar',
            resultsCount: 0,
          },
          createdAt: daysAgo(2, 3),
        },
        {
          eventType: 'search_query',
          visitorHash: 'seed-zr-2',
          path: '/',
          deviceType: 'mobile',
          metadata: {
            area: 'PIK 2',
            category: 'Rumah',
            maxPrice: 3_000_000_000,
            q: 'rumah murah pik 2',
            resultsCount: 0,
          },
          createdAt: daysAgo(4, 5),
        },
        {
          eventType: 'smart_finder_run',
          visitorHash: 'seed-zr-3',
          path: '/pencarian-pintar',
          deviceType: 'desktop',
          metadata: {
            area: 'PIK 1',
            category: 'Ruko',
            maxPrice: 4_000_000_000,
            resultsCount: 0,
          },
          createdAt: daysAgo(5, 2),
        },
        {
          eventType: 'search_query',
          visitorHash: 'seed-zr-4',
          path: '/',
          deviceType: 'mobile',
          metadata: {
            area: 'PIK 1',
            category: 'Gudang',
            q: 'gudang pik 1',
            resultsCount: 0,
          },
          createdAt: daysAgo(7, 4),
        },
        // Compare run dengan propertyIds nyata (p6 & p4 sering dibandingkan tapi minim klik WA)
        {
          eventType: 'compare_run',
          visitorHash: 'seed-cmp-1',
          path: '/bandingkan',
          deviceType: 'desktop',
          metadata: { priority: 'Keluarga', unitCount: 2, propertyIds: [p0.id, p1.id] },
          createdAt: daysAgo(3, 2),
        },
        {
          eventType: 'compare_run',
          visitorHash: 'seed-cmp-2',
          path: '/bandingkan',
          deviceType: 'mobile',
          metadata: { priority: 'Investasi', unitCount: 2, propertyIds: [p6.id, p1.id] },
          createdAt: daysAgo(4, 4),
        },
        {
          eventType: 'compare_run',
          visitorHash: 'seed-cmp-3',
          path: '/bandingkan',
          deviceType: 'desktop',
          metadata: { priority: 'Usaha / Bisnis', unitCount: 2, propertyIds: [p6.id, p9.id] },
          createdAt: daysAgo(6, 1),
        },
        {
          eventType: 'compare_run',
          visitorHash: 'seed-cmp-4',
          path: '/bandingkan',
          deviceType: 'mobile',
          metadata: { priority: 'Investasi', unitCount: 2, propertyIds: [p6.id, p4.id] },
          createdAt: daysAgo(8, 3),
        },
        {
          eventType: 'compare_run',
          visitorHash: 'seed-cmp-5',
          path: '/bandingkan',
          deviceType: 'mobile',
          metadata: { priority: 'Hunian Nyaman', unitCount: 2, propertyIds: [p4.id, p1.id] },
          createdAt: daysAgo(9, 2),
        },
        {
          eventType: 'compare_run',
          visitorHash: 'seed-cmp-6',
          path: '/bandingkan',
          deviceType: 'desktop',
          metadata: { priority: 'Keluarga', unitCount: 2, propertyIds: [p4.id, p0.id] },
          createdAt: daysAgo(11, 5),
        },
      ];

      await prisma.analyticsEvent.createMany({ data: extraEvents });
    }
  }

  console.log(
    `Seed selesai: admin=${admin.email}, 2 agen, 3 customer, ${propertySeeds.length} properti, ${hotspots.length} hotspot, 4 pengaturan situs + data analitik 30 hari, ChatLog, Lead & Survey.`,
  );
}

main()
  .catch((error) => {
    console.error('Seed gagal:', error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
