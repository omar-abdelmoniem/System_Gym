/**
 * Script: addProductImages.ts
 * Adds real product image URLs to existing products in the database
 * Uses freely accessible images from Unsplash & public CDNs
 */
import 'dotenv/config';
import mongoose from 'mongoose';
import Product from './models/Product';

// Map of product name keywords → image URL
const IMAGE_MAP: { keywords: string[]; image: string }[] = [
  {
    keywords: ['بروتين', 'واي', 'protein', 'whey'],
    image: 'https://images.unsplash.com/photo-1593095948071-474c5cc2989d?w=400&q=80',
  },
  {
    keywords: ['كرياتين', 'creatine'],
    image: 'https://images.unsplash.com/photo-1584464491033-06628f3a6b7b?w=400&q=80',
  },
  {
    keywords: ['بروتين بار', 'لوح', 'bar'],
    image: 'https://images.unsplash.com/photo-1622484212850-eb596d769edc?w=400&q=80',
  },
  {
    keywords: ['شيك', 'shake'],
    image: 'https://images.unsplash.com/photo-1570197788417-0e82375c9371?w=400&q=80',
  },
  {
    keywords: ['شيكر', 'shaker', 'بلندر'],
    image: 'https://images.unsplash.com/photo-1517836357463-d25dfeac3438?w=400&q=80',
  },
  {
    keywords: ['تيشيرت', 'ملابس', 'قميص', 'shirt', 'clothing', 'تي شيرت'],
    image: 'https://images.unsplash.com/photo-1521572163474-6864f9cf17ab?w=400&q=80',
  },
  {
    keywords: ['سبلمينت', 'supplement', 'فيتامين', 'vitamin'],
    image: 'https://images.unsplash.com/photo-1584308666744-24d5c474f2ae?w=400&q=80',
  },
  {
    keywords: ['كبسول', 'capsule', 'omega', 'اوميجا'],
    image: 'https://images.unsplash.com/photo-1584308666744-24d5c474f2ae?w=400&q=80',
  },
];

// Fallback image per category
const CATEGORY_IMAGES: Record<string, string> = {
  'بروتين':        'https://images.unsplash.com/photo-1593095948071-474c5cc2989d?w=400&q=80',
  'كرياتين':       'https://images.unsplash.com/photo-1584464491033-06628f3a6b7b?w=400&q=80',
  'بروتين بار':    'https://images.unsplash.com/photo-1622484212850-eb596d769edc?w=400&q=80',
  'شيك بروتين':   'https://images.unsplash.com/photo-1570197788417-0e82375c9371?w=400&q=80',
  'شيكر':          'https://images.unsplash.com/photo-1517836357463-d25dfeac3438?w=400&q=80',
  'ملابس رياضية': 'https://images.unsplash.com/photo-1521572163474-6864f9cf17ab?w=400&q=80',
  'سبلمينت':       'https://images.unsplash.com/photo-1584308666744-24d5c474f2ae?w=400&q=80',
  'عام':           'https://images.unsplash.com/photo-1517836357463-d25dfeac3438?w=400&q=80',
};

function pickImage(name: string, category: string): string {
  const lowerName = name.toLowerCase();
  for (const entry of IMAGE_MAP) {
    if (entry.keywords.some(kw => lowerName.includes(kw) || name.includes(kw))) {
      return entry.image;
    }
  }
  return CATEGORY_IMAGES[category] || CATEGORY_IMAGES['عام'];
}

async function main() {
  const uri = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/gym_system';
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 60000, family: 4 });
  console.log('✅ Connected to MongoDB');

  const products = await Product.find({});
  console.log(`📦 Found ${products.length} products`);

  let updated = 0;
  for (const p of products) {
    const img = pickImage(p.name, p.category as string);
    if (img && p.image !== img) {
      await Product.updateOne({ _id: p._id }, { $set: { image: img } });
      console.log(`  ✅ ${p.name} → image set`);
      updated++;
    } else {
      console.log(`  ⏭  ${p.name} → already has image`);
    }
  }

  console.log(`\n✅ Done! Updated ${updated}/${products.length} products`);
  await mongoose.disconnect();
}

main().catch(err => {
  console.error('❌ Error:', err.message);
  process.exit(1);
});
