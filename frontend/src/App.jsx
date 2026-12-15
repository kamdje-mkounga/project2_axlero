import { useState, useMemo, useEffect } from 'react'
import {
  Routes,
  Route,
  NavLink,
  Link,
  useLocation,
  useNavigate,
} from 'react-router-dom'

import './App.css'
import './components/filters/filters.css'
import ProductImageUpload from './components/ProductImageUpload'
import CartDrawer from './components/cart/CartDrawer'
import FilterSidebar from './components/filters/FilterSidebar'
import ActiveFilters from './components/filters/ActiveFilters'
import { useCart, AuthProvider, useAuth } from './context'

import Login from './components/auth/Login'
import Register from './components/auth/Register'
import ProtectedRoute from './components/auth/ProtectedRoute'
import AdminLayout from './components/admin/AdminLayout'
import AdminDashboard from './components/admin/AdminDashboard'
import AdminUsers from './components/admin/AdminUsers'
import AdminProducts from './components/admin/AdminProducts'

const DEFAULT_PRODUCT_IMAGE =
  'https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=500'

const API_BASE =
  (import.meta.env?.VITE_API_URL || '').replace(/\/+$/, '') ||
  'http://localhost:5000'

async function apiFetch(path, options = {}) {
  try {
    const res = await fetch(path, options)
    const contentType = res.headers.get('content-type') || ''
    if (res.status === 404 && contentType.includes('text/html') && path.startsWith('/api')) {
      return await fetch(`${API_BASE}${path}`, options)
    }
    return res
  } catch {
    return await fetch(`${API_BASE}${path}`, options)
  }
}

async function parseJsonSafe(res) {
  const rawText = await res.text()
  if (!rawText) return {}
  try {
    return JSON.parse(rawText)
  } catch {
    return {}
  }
}

function resolveImageSrc(src) {
  if (!src || typeof src !== 'string') return DEFAULT_PRODUCT_IMAGE
  const trimmed = src.trim()
  if (!trimmed) return DEFAULT_PRODUCT_IMAGE
  if (
    trimmed.startsWith('http://') ||
    trimmed.startsWith('https://') ||
    trimmed.startsWith('data:') ||
    trimmed.startsWith('blob:')
  ) {
    return trimmed
  }
  const normalizedPath = trimmed.startsWith('/') ? trimmed : `/${trimmed}`
  return `${API_BASE}${normalizedPath}`
}

function handleImageError(e) {
  if (e.currentTarget.dataset.fallbackApplied) return
  e.currentTarget.dataset.fallbackApplied = 'true'
  e.currentTarget.src = DEFAULT_PRODUCT_IMAGE
}

// Deterministic UI-only MRP & Discount helper for Flipkart-style price tags
function getPricingMeta(product) {
  const price = Number(product.price) || 0
  const seed = String(product.id || product._id || product.name || '1')
    .split('')
    .reduce((acc, ch) => acc + ch.charCodeAt(0), 0)
  const discountPct = 15 + (seed % 31) // 15% to 45% off
  const mrp = Math.round((price / (1 - discountPct / 100)) / 10) * 10
  return { price, mrp, discountPct }
}

const CATEGORY_VISUALS = {
  All: { icon: '🛍️', label: 'Top Offers' },
  Electronics: { icon: '🎧', label: 'Electronics' },
  Fashion: { icon: '👕', label: 'Fashion' },
  'Home & Kitchen': { icon: '🏠', label: 'Home & Living' },
  Books: { icon: '📚', label: 'Books & More' },
  Sports: { icon: '⚽', label: 'Sports & Fitness' },
  Beauty: { icon: '✨', label: 'Beauty & Care' },
  Accessories: { icon: '⌚', label: 'Accessories' },
}

const PROMO_BANNERS = [
  {
    id: 1,
    badge: 'BIG SAVING DAYS • LIVE NOW',
    title: 'Next-Gen Electronics & Audio',
    subtitle: 'Up to 45% Off on Headphones, Mechanical Keyboards & Smartwatches',
    cta: 'Shop Electronics',
    category: 'Electronics',
    gradient: 'linear-gradient(120deg, #172337 0%, #2874f0 60%, #1d4ed8 100%)',
    accent: '#ffe500',
    image: 'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=500&auto=format&fit=crop&q=60',
  },
  {
    id: 2,
    badge: 'SEASONAL STYLE FEST',
    title: 'Streetwear & Everyday Essentials',
    subtitle: 'Upgrade your wardrobe with oversized hoodies, sneakers & leather accessories',
    cta: 'Explore Fashion',
    category: 'Fashion',
    gradient: 'linear-gradient(120deg, #1e1b4b 0%, #4338ca 58%, #2563eb 100%)',
    accent: '#fde047',
    image: 'https://images.unsplash.com/photo-1542291026-7eec264c27ff?w=500&auto=format&fit=crop&q=60',
  },
  {
    id: 3,
    badge: 'SMART WORKSPACE UPGRADE',
    title: 'Ergonomic Home & Desk Gear',
    subtitle: 'Curated lighting, lumbar support & modern home decor starting at ₹399',
    cta: 'Browse Home & Kitchen',
    category: 'Home & Kitchen',
    gradient: 'linear-gradient(120deg, #064e3b 0%, #047857 55%, #0d9488 100%)',
    accent: '#fef08a',
    image: 'https://images.unsplash.com/photo-1586023492125-27b2c045efd7?w=500&auto=format&fit=crop&q=60',
  },
]

// Initial mock products for the consumer catalog
const INITIAL_PRODUCTS = [
  {
    id: 1,
    name: 'Wireless Noise-Canceling Headphones',
    category: 'Electronics',
    price: 4999,
    stock: 15,
    status: 'In Stock',
    rating: 4.8,
    image: 'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=500&auto=format&fit=crop&q=60',
    description: 'Immersive sound with active noise cancellation and 40-hour battery life.',
  },
  {
    id: 2,
    name: 'Minimalist Mechanical Keyboard',
    category: 'Electronics',
    price: 3499,
    stock: 8,
    status: 'In Stock',
    rating: 4.6,
    image: 'https://images.unsplash.com/photo-1587829741301-dc798b83add3?w=500&auto=format&fit=crop&q=60',
    description: 'Tactile switches with customizable RGB backlighting and sleek aluminum frame.',
  },
  {
    id: 3,
    name: 'Classic Cotton Oversized Hoodie',
    category: 'Fashion',
    price: 1299,
    stock: 25,
    status: 'In Stock',
    rating: 4.4,
    image: 'https://images.unsplash.com/photo-1556905055-8f358a7a47b2?w=500&auto=format&fit=crop&q=60',
    description: 'Premium heavyweight cotton blend designed for maximum comfort and streetwear style.',
  },
  {
    id: 4,
    name: 'Smart Desk LED Lamp with Wireless Charger',
    category: 'Home & Kitchen',
    price: 1899,
    stock: 4,
    status: 'Low Stock',
    rating: 4.2,
    image: 'https://tse1.mm.bing.net/th/id/OIP.o7J7LdvZOlcGZiADlKnQSAHaHa?r=0&rs=1&pid=ImgDetMain&o=7&rm=3',
    description: 'Adjustable color temperatures with integrated Qi fast wireless charging base.',
  },
  {
    id: 5,
    name: 'Ergonomic Memory Foam Lumbar Cushion',
    category: 'Home & Kitchen',
    price: 899,
    stock: 18,
    status: 'In Stock',
    rating: 4.7,
    image: 'https://images.unsplash.com/photo-1586023492125-27b2c045efd7?w=500&auto=format&fit=crop&q=60',
    description: 'Orthopedic memory foam cushion designed to relieve lower back pain during long hours.',
  },
  {
    id: 6,
    name: 'Atomic Habits by James Clear (Hardcover)',
    category: 'Books',
    price: 599,
    stock: 30,
    status: 'In Stock',
    rating: 4.9,
    image: 'https://images.unsplash.com/photo-1544947950-fa07a98d237f?w=500&auto=format&fit=crop&q=60',
    description: 'An easy & proven way to build good habits, break bad ones, and master tiny behaviors.',
  },
  {
    id: 7,
    name: 'Urban Canvas Roll-Top Laptop Backpack',
    category: 'Fashion',
    price: 2499,
    stock: 12,
    status: 'In Stock',
    rating: 4.5,
    image: 'https://images.unsplash.com/photo-1553062407-98eeb64c6a62?w=500&auto=format&fit=crop&q=60',
    description: 'Water-resistant vintage backpack with padded 15.6-inch laptop compartment and USB port.',
  },
  {
    id: 8,
    name: 'Ultra-Wide 4K Gaming Monitor (34-inch)',
    category: 'Electronics',
    price: 8499,
    stock: 0,
    status: 'Out of Stock',
    rating: 4.3,
    image: 'https://images.unsplash.com/photo-1527443224154-c4a3942d3acf?w=500&auto=format&fit=crop&q=60',
    description: '144Hz refresh rate curved gaming display with HDR600 and FreeSync Premium.',
  },
  {
    id: 9,
    name: 'Smart Fitness Tracking Watch',
    category: 'Electronics',
    price: 2999,
    stock: 20,
    status: 'In Stock',
    rating: 4.7,
    image: 'https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=500',
    description: 'Track your daily activity, heart rate, sleep, and fitness goals with a sleek smartwatch.',
  },
  {
    id: 10,
    name: 'Portable Bluetooth Speaker',
    category: 'Electronics',
    price: 1799,
    stock: 14,
    status: 'In Stock',
    rating: 4.5,
    image: 'https://images.unsplash.com/photo-1608043152269-423dbba4e7e1?w=500',
    description: 'Compact wireless speaker with powerful sound and long-lasting battery.',
  },
  {
    id: 11,
    name: 'Wireless Gaming Mouse',
    category: 'Electronics',
    price: 1499,
    stock: 3,
    status: 'Low Stock',
    rating: 4.6,
    image: 'https://images.unsplash.com/photo-1527814050087-3793815479db?w=500',
    description: 'Precision optical sensor with adjustable DPI and ergonomic design.',
  },
  {
    id: 12,
    name: 'USB-C Fast Charging Hub',
    category: 'Electronics',
    price: 999,
    stock: 35,
    status: 'In Stock',
    rating: 4.3,
    image: 'https://images.unsplash.com/photo-1625842268584-8f3296236761?w=500',
    description: 'Multiport USB-C hub for connecting displays, storage, and accessories.',
  },
  {
    id: 13,
    name: 'Portable External SSD 1TB',
    category: 'Electronics',
    price: 5499,
    stock: 9,
    status: 'In Stock',
    rating: 4.8,
    image: 'https://images.unsplash.com/photo-1597872200969-2b65d56bd16b?w=500',
    description: 'Fast portable storage for backups, documents, photos, and videos.',
  },
  {
    id: 14,
    name: '1080p HD Webcam',
    category: 'Electronics',
    price: 2199,
    stock: 0,
    status: 'Out of Stock',
    rating: 4.4,
    image: 'https://images.unsplash.com/photo-1587826080692-f439cd0b70da?w=500',
    description: 'Full HD webcam with clear video quality for meetings and streaming.',
  },
  {
    id: 15,
    name: 'Noise-Isolating Wireless Earbuds',
    category: 'Electronics',
    price: 1899,
    stock: 22,
    status: 'In Stock',
    rating: 4.5,
    image: 'https://images.unsplash.com/photo-1606220945770-b5b6c2c55bf1?w=500',
    description: 'Lightweight earbuds with wireless connectivity and a compact charging case.',
  },
  {
    id: 16,
    name: 'Digital Drawing Tablet',
    category: 'Electronics',
    price: 3999,
    stock: 6,
    status: 'Low Stock',
    rating: 4.6,
    image: 'https://images.unsplash.com/photo-1545235617-9465d2a55698?w=500',
    description: 'Responsive drawing surface for digital illustration and creative workflows.',
  },
  {
    id: 17,
    name: 'Smart Home Security Camera',
    category: 'Electronics',
    price: 2499,
    stock: 18,
    status: 'In Stock',
    rating: 4.4,
    image: 'https://images.unsplash.com/photo-1557324232-b8917d3c3dcb?w=500',
    description: 'Indoor monitoring camera with motion detection and mobile app access.',
  },
  {
    id: 18,
    name: 'Adjustable Laptop Stand',
    category: 'Electronics',
    price: 1199,
    stock: 28,
    status: 'In Stock',
    rating: 4.7,
    image: 'https://images.unsplash.com/photo-1527864550417-7fd91fc51a46?w=500',
    description: 'Foldable ergonomic stand that improves laptop positioning and airflow.',
  },
  {
    id: 19,
    name: 'Classic Denim Jacket',
    category: 'Fashion',
    price: 2199,
    stock: 16,
    status: 'In Stock',
    rating: 4.5,
    image: 'https://images.unsplash.com/photo-1576995853123-5a10305d93c0?w=500',
    description: 'Timeless denim jacket suitable for casual everyday outfits.',
  },
  {
    id: 20,
    name: 'Premium Leather Wallet',
    category: 'Fashion',
    price: 899,
    stock: 30,
    status: 'In Stock',
    rating: 4.4,
    image: 'https://images.unsplash.com/photo-1627123424574-724758594e93?w=500',
    description: 'Compact wallet with multiple card slots and a minimalist design.',
  },
  {
    id: 21,
    name: 'Classic White Sneakers',
    category: 'Fashion',
    price: 2799,
    stock: 11,
    status: 'In Stock',
    rating: 4.6,
    image: 'https://images.unsplash.com/photo-1542291026-7eec264c27ff?w=500',
    description: 'Versatile everyday sneakers with a comfortable cushioned sole.',
  },
  {
    id: 22,
    name: 'Premium Cotton T-Shirt',
    category: 'Fashion',
    price: 699,
    stock: 42,
    status: 'In Stock',
    rating: 4.3,
    image: 'https://images.unsplash.com/photo-1521572163474-6864f9cf17ab?w=500',
    description: 'Soft breathable cotton T-shirt with a comfortable regular fit.',
  },
  {
    id: 23,
    name: 'Classic Analog Wristwatch',
    category: 'Fashion',
    price: 3499,
    stock: 5,
    status: 'Low Stock',
    rating: 4.7,
    image: 'https://images.unsplash.com/photo-1524592094714-0f0654e20314?w=500',
    description: 'Elegant analog watch with a minimalist dial and premium strap.',
  },
  {
    id: 24,
    name: 'Polarized Sunglasses',
    category: 'Fashion',
    price: 1299,
    stock: 19,
    status: 'In Stock',
    rating: 4.5,
    image: 'https://images.unsplash.com/photo-1511499767150-a48a237f0083?w=500',
    description: 'Stylish sunglasses with polarized lenses for outdoor comfort.',
  },
  {
    id: 25,
    name: 'Travel Duffel Bag',
    category: 'Fashion',
    price: 1899,
    stock: 13,
    status: 'In Stock',
    rating: 4.4,
    image: 'https://images.unsplash.com/photo-1553062407-98eeb64c6a62?w=500',
    description: 'Spacious travel bag with organized compartments and durable fabric.',
  },
  {
    id: 26,
    name: 'Slim Fit Formal Shirt',
    category: 'Fashion',
    price: 1199,
    stock: 24,
    status: 'In Stock',
    rating: 4.3,
    image: 'https://images.unsplash.com/photo-1603252109303-2751441dd157?w=500',
    description: 'Smart formal shirt designed for professional and office wear.',
  },
  {
    id: 27,
    name: 'Women Casual Handbag',
    category: 'Fashion',
    price: 1599,
    stock: 0,
    status: 'Out of Stock',
    rating: 4.6,
    image: 'https://images.unsplash.com/photo-1584917865442-de89df76afd3?w=500',
    description: 'Elegant everyday handbag with practical storage compartments.',
  },
  {
    id: 28,
    name: 'Winter Knit Beanie',
    category: 'Fashion',
    price: 499,
    stock: 38,
    status: 'In Stock',
    rating: 4.2,
    image: 'https://images.unsplash.com/photo-1576871337622-98d48d1cf531?w=500',
    description: 'Soft knitted beanie offering warmth and everyday comfort.',
  },
  {
    id: 29,
    name: 'Modern Ceramic Coffee Mug Set',
    category: 'Home & Kitchen',
    price: 799,
    stock: 26,
    status: 'In Stock',
    rating: 4.5,
    image: 'https://images.unsplash.com/photo-1514228742587-6b1558fcca3d?w=500',
    description: 'Minimalist ceramic mugs designed for coffee and tea lovers.',
  },
  {
    id: 30,
    name: 'Stainless Steel Water Bottle',
    category: 'Home & Kitchen',
    price: 699,
    stock: 40,
    status: 'In Stock',
    rating: 4.6,
    image: 'https://images.unsplash.com/photo-1602143407151-7111542de6e8?w=500',
    description: 'Reusable insulated bottle designed to keep drinks at the desired temperature.',
  },
  {
    id: 31,
    name: 'Modern Table Clock',
    category: 'Home & Kitchen',
    price: 599,
    stock: 2,
    status: 'Low Stock',
    rating: 4.2,
    image: 'https://images.unsplash.com/photo-1508057198894-247b23fe5ade?w=500',
    description: 'Minimalist decorative clock for desks, bedrooms, and living rooms.',
  },
  {
    id: 32,
    name: 'LED Decorative Floor Lamp',
    category: 'Home & Kitchen',
    price: 2299,
    stock: 10,
    status: 'In Stock',
    rating: 4.5,
    image: 'https://images.unsplash.com/photo-1507473885765-e6ed057f782c?w=500',
    description: 'Modern floor lamp providing ambient lighting for your living space.',
  },
  {
    id: 33,
    name: 'Non-Stick Cookware Set',
    category: 'Home & Kitchen',
    price: 3299,
    stock: 7,
    status: 'In Stock',
    rating: 4.7,
    image: 'https://images.unsplash.com/photo-1556911220-e15b29be8c8f?w=500',
    description: 'Versatile cookware set designed for convenient everyday cooking.',
  },
  {
    id: 34,
    name: 'Cotton Bedsheet Set',
    category: 'Home & Kitchen',
    price: 1499,
    stock: 21,
    status: 'In Stock',
    rating: 4.4,
    image: 'https://images.unsplash.com/photo-1631049307264-da0ec9d70304?w=500',
    description: 'Soft cotton bedding set designed for comfortable sleeping.',
  },
  {
    id: 35,
    name: 'Decorative Indoor Plant Pot',
    category: 'Home & Kitchen',
    price: 399,
    stock: 32,
    status: 'In Stock',
    rating: 4.3,
    image: 'https://images.unsplash.com/photo-1485955900006-10f4d324d411?w=500',
    description: 'Stylish planter for adding greenery to your home or workspace.',
  },
  {
    id: 36,
    name: 'Digital Kitchen Food Scale',
    category: 'Home & Kitchen',
    price: 549,
    stock: 0,
    status: 'Out of Stock',
    rating: 4.5,
    image: 'https://images.unsplash.com/photo-1517673132405-a56a62b18caf?w=500',
    description: 'Compact digital scale for accurate ingredient measurements.',
  },
  {
    id: 37,
    name: 'Modern Wall Art Print',
    category: 'Home & Kitchen',
    price: 899,
    stock: 15,
    status: 'In Stock',
    rating: 4.4,
    image: 'https://images.unsplash.com/photo-1579783902614-a3fb3927b6a5?w=500',
    description: 'Contemporary wall artwork to enhance your interior decoration.',
  },
  {
    id: 38,
    name: 'Electric Hand Blender',
    category: 'Home & Kitchen',
    price: 1299,
    stock: 8,
    status: 'In Stock',
    rating: 4.6,
    image: 'https://images.unsplash.com/photo-1570222094114-d054a817e56b?w=500',
    description: 'Convenient kitchen blender for smoothies, sauces, and soups.',
  },
  {
    id: 39,
    name: 'Deep Work by Cal Newport',
    category: 'Books',
    price: 499,
    stock: 27,
    status: 'In Stock',
    rating: 4.8,
    image: 'https://images.unsplash.com/photo-1544947950-fa07a98d237f?w=500',
    description: 'Learn how to develop focused work habits and improve productivity.',
  },
  {
    id: 40,
    name: 'The Psychology of Money',
    category: 'Books',
    price: 399,
    stock: 33,
    status: 'In Stock',
    rating: 4.9,
    image: 'https://images.unsplash.com/photo-1512820790803-83ca734da794?w=500',
    description: 'Explore the psychology behind financial decisions, wealth, and investing.',
  },
  {
    id: 41,
    name: 'Clean Code by Robert C. Martin',
    category: 'Books',
    price: 699,
    stock: 12,
    status: 'In Stock',
    rating: 4.7,
    image: 'https://images.unsplash.com/photo-1532012197267-da84d127e765?w=500',
    description: 'A practical guide to writing readable and maintainable software.',
  },
  {
    id: 42,
    name: 'Rich Dad Poor Dad',
    category: 'Books',
    price: 349,
    stock: 0,
    status: 'Out of Stock',
    rating: 4.6,
    image: 'https://images.unsplash.com/photo-1543002588-bfa74002ed7e?w=500',
    description: 'A popular introduction to financial literacy and wealth-building concepts.',
  },
  {
    id: 43,
    name: 'The 7 Habits of Highly Effective People',
    category: 'Books',
    price: 549,
    stock: 18,
    status: 'In Stock',
    rating: 4.8,
    image: 'https://images.unsplash.com/photo-1516979187457-637abb4f9353?w=500',
    description: 'Develop principles for personal effectiveness and better decision-making.',
  },
  {
    id: 44,
    name: 'Introduction to Algorithms',
    category: 'Books',
    price: 1299,
    stock: 6,
    status: 'Low Stock',
    rating: 4.9,
    image: 'https://images.unsplash.com/photo-1532012197267-da84d127e765?w=500',
    description: 'Comprehensive reference covering essential computer science algorithms.',
  },
  {
    id: 45,
    name: 'Start With Why by Simon Sinek',
    category: 'Books',
    price: 449,
    stock: 22,
    status: 'In Stock',
    rating: 4.5,
    image: 'https://images.unsplash.com/photo-1544947950-fa07a98d237f?w=500',
    description: 'Explore how purpose and leadership influence successful organizations.',
  },
  {
    id: 46,
    name: 'Think and Grow Rich',
    category: 'Books',
    price: 299,
    stock: 31,
    status: 'In Stock',
    rating: 4.4,
    image: 'https://images.unsplash.com/photo-1512820790803-83ca734da794?w=500',
    description: 'A classic personal development book about goals and achievement.',
  },
  {
    id: 47,
    name: 'Atomic Design by Brad Frost',
    category: 'Books',
    price: 799,
    stock: 9,
    status: 'In Stock',
    rating: 4.6,
    image: 'https://images.unsplash.com/photo-1532012197267-da84d127e765?w=500',
    description: 'A guide to building consistent and reusable user interface systems.',
  },
  {
    id: 48,
    name: 'Professional Yoga Mat',
    category: 'Sports',
    price: 999,
    stock: 25,
    status: 'In Stock',
    rating: 4.7,
    image: 'https://images.unsplash.com/photo-1592432678016-e910b452f9a2?w=500',
    description: 'Non-slip exercise mat for yoga, stretching, and home workouts.',
  },
  {
    id: 49,
    name: 'Adjustable Dumbbell Set',
    category: 'Sports',
    price: 2499,
    stock: 4,
    status: 'Low Stock',
    rating: 4.6,
    image: 'https://images.unsplash.com/photo-1583454110551-21f2fa2afe61?w=500',
    description: 'Versatile strength-training equipment for home fitness routines.',
  },
  {
    id: 50,
    name: 'Professional Football',
    category: 'Sports',
    price: 899,
    stock: 17,
    status: 'In Stock',
    rating: 4.5,
    image: 'https://images.unsplash.com/photo-1614632537423-1e6c2e7e0c2e?w=500',
    description: 'Durable football suitable for recreational games and training.',
  },
  {
    id: 51,
    name: 'Premium Running Shoes',
    category: 'Sports',
    price: 3199,
    stock: 13,
    status: 'In Stock',
    rating: 4.8,
    image: 'https://images.unsplash.com/photo-1461896836934-ffe607ba8211?w=500',
    description: 'Lightweight running shoes with cushioned support for daily training.',
  },
  {
    id: 52,
    name: 'Stainless Steel Gym Shaker',
    category: 'Sports',
    price: 499,
    stock: 29,
    status: 'In Stock',
    rating: 4.3,
    image: 'https://images.unsplash.com/photo-1518611012118-696072aa579a?w=500',
    description: 'Portable shaker bottle for mixing drinks before or after workouts.',
  },
  {
    id: 53,
    name: 'Resistance Bands Set',
    category: 'Sports',
    price: 599,
    stock: 36,
    status: 'In Stock',
    rating: 4.5,
    image: 'https://images.unsplash.com/photo-1598289431512-b97b0917affc?w=500',
    description: 'Multiple resistance levels for strength training and mobility exercises.',
  },
  {
    id: 54,
    name: 'Professional Badminton Racket',
    category: 'Sports',
    price: 1499,
    stock: 0,
    status: 'Out of Stock',
    rating: 4.4,
    image: 'https://images.unsplash.com/photo-1626224583764-f87db24ac4ea?w=500',
    description: 'Lightweight racket designed for recreational badminton matches.',
  },
  {
    id: 55,
    name: 'Compact Jump Rope',
    category: 'Sports',
    price: 299,
    stock: 41,
    status: 'In Stock',
    rating: 4.2,
    image: 'https://images.unsplash.com/photo-1517836357463-d25dfeac3438?w=500',
    description: 'Adjustable skipping rope for cardio and endurance training.',
  },
  {
    id: 56,
    name: 'Microfiber Sports Towel',
    category: 'Sports',
    price: 349,
    stock: 23,
    status: 'In Stock',
    rating: 4.3,
    image: 'https://images.unsplash.com/photo-1540555700478-4be289fbecef?w=500',
    description: 'Quick-drying lightweight towel for gym and outdoor activities.',
  },
  {
    id: 57,
    name: 'Hydrating Facial Cleanser',
    category: 'Beauty',
    price: 399,
    stock: 20,
    status: 'In Stock',
    rating: 4.5,
    image: 'https://images.unsplash.com/photo-1556229010-6c3f2c9ca5f8?w=500',
    description: 'Gentle daily facial cleanser designed to remove dirt and impurities.',
  },
  {
    id: 58,
    name: 'Vitamin C Face Serum',
    category: 'Beauty',
    price: 599,
    stock: 14,
    status: 'In Stock',
    rating: 4.6,
    image: 'https://images.unsplash.com/photo-1601049541289-9b1b7bbbfe19?w=500',
    description: 'Lightweight facial serum formulated for everyday skincare routines.',
  },
  {
    id: 59,
    name: 'Moisturizing Body Lotion',
    category: 'Beauty',
    price: 449,
    stock: 0,
    status: 'Out of Stock',
    rating: 4.4,
    image: 'https://images.unsplash.com/photo-1608248543803-ba4f8c70ae0b?w=500',
    description: 'Daily moisturizing lotion for soft and hydrated skin.',
  },
  {
    id: 60,
    name: 'Premium Hair Care Shampoo',
    category: 'Beauty',
    price: 349,
    stock: 26,
    status: 'In Stock',
    rating: 4.3,
    image: 'https://images.unsplash.com/photo-1608248543803-ba4f8c70ae0b?w=500',
    description: 'Gentle shampoo designed for regular hair cleansing and care.',
  },
  {
    id: 61,
    name: 'Makeup Brush Collection',
    category: 'Beauty',
    price: 799,
    stock: 12,
    status: 'In Stock',
    rating: 4.7,
    image: 'https://images.unsplash.com/photo-1522335789203-aabd1fc54bc9?w=500',
    description: 'Multi-piece brush collection for precise and convenient makeup application.',
  },
  {
    id: 62,
    name: 'Compact Travel Makeup Mirror',
    category: 'Beauty',
    price: 499,
    stock: 18,
    status: 'In Stock',
    rating: 4.2,
    image: 'https://images.unsplash.com/photo-1522335789203-aabd1fc54bc9?w=500',
    description: 'Portable mirror with a compact design for everyday grooming.',
  },
  {
    id: 63,
    name: 'Classic Leather Belt',
    category: 'Accessories',
    price: 699,
    stock: 24,
    status: 'In Stock',
    rating: 4.5,
    image: 'https://images.unsplash.com/photo-1624222247344-550fb8d4c1c2?w=500',
    description: 'Versatile belt with a timeless design for casual and formal outfits.',
  },
  {
    id: 64,
    name: 'Minimalist Silver Necklace',
    category: 'Accessories',
    price: 999,
    stock: 10,
    status: 'In Stock',
    rating: 4.6,
    image: 'https://images.unsplash.com/photo-1611652022419-a9419f74343d?w=500',
    description: 'Elegant minimalist necklace suitable for everyday styling.',
  },
  {
    id: 65,
    name: 'Premium Travel Organizer',
    category: 'Accessories',
    price: 799,
    stock: 7,
    status: 'Low Stock',
    rating: 4.4,
    image: 'https://images.unsplash.com/photo-1553062407-98eeb64c6a62?w=500',
    description: 'Compact organizer for keeping travel essentials neatly arranged.',
  },
  {
    id: 66,
    name: 'Classic Baseball Cap',
    category: 'Accessories',
    price: 399,
    stock: 34,
    status: 'In Stock',
    rating: 4.3,
    image: 'https://images.unsplash.com/photo-1588850561407-ed78c282e89b?w=500',
    description: 'Adjustable everyday cap with a comfortable fit and classic style.',
  },
  {
    id: 67,
    name: 'Premium Keychain Set',
    category: 'Accessories',
    price: 199,
    stock: 50,
    status: 'In Stock',
    rating: 4.1,
    image: 'https://images.unsplash.com/photo-1617038220319-276d3cfab638?w=500',
    description: 'Simple decorative keychains for organizing everyday keys.',
  },
]

// ==========================================
// VENDOR PORTAL COMPONENTS
// ==========================================

function VendorSidebar() {
  return (
    <aside className="sidebar">
      <div className="brand">
        Axlero<span>.</span>
      </div>

      <p className="sidebar-label">MAIN MENU</p>

      <nav className="sidebar-nav">
        <NavLink to="/vendor/dashboard" className="nav-link">
          <span>▦</span> Dashboard
        </NavLink>
        <NavLink to="/vendor/products" className="nav-link">
          <span>□</span> My Products
        </NavLink>
        <NavLink to="/vendor/products/add" className="nav-link">
          <span>＋</span> Add Product
        </NavLink>
      </nav>

      <div className="sidebar-bottom">
        <Link to="/" className="switch-portal-btn">
          ← Switch to Storefront
        </Link>
      </div>
    </aside>
  )
}

function VendorLayout() {
  const location = useLocation()
  const { user, logout } = useAuth()
  const titles = {
    '/vendor/dashboard': 'Vendor Dashboard',
    '/vendor/products': 'My Products',
    '/vendor/products/add': 'Add New Product',
  }

  return (
    <div className="dashboard-layout">
      <VendorSidebar />
      <main className="main-content">
        <header className="topbar">
          <div className="topbar-title">
            {titles[location.pathname] || 'Vendor Portal'}
          </div>
          <div className="profile" style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
            <div style={{ textAlign: 'right' }}>
              <div style={{ fontSize: '14px', fontWeight: 600, color: '#1e293b' }}>
                {user?.name || 'Vendor Account'}
              </div>
              <span style={{
                fontSize: '11px',
                fontWeight: 700,
                color: '#d97706',
                background: '#fef3c7',
                padding: '2px 8px',
                borderRadius: '10px',
                display: 'inline-block',
              }}>
                {user?.role?.toUpperCase() || 'VENDOR'}
              </span>
            </div>
            <div className="avatar" style={{ background: '#2874f0', color: '#fff', fontWeight: 700 }}>
              {user?.name ? user.name[0].toUpperCase() : 'V'}
            </div>
            <button
              type="button"
              onClick={logout}
              className="secondary-btn sm"
              style={{ padding: '6px 12px', fontSize: '12px', cursor: 'pointer' }}
            >
              Logout
            </button>
          </div>
        </header>

        <div className="page-content">
          <Routes>
            <Route path="dashboard" element={<VendorDashboard />} />
            <Route path="products" element={<Products />} />
            <Route path="products/add" element={<AddProduct />} />
            <Route index element={<VendorDashboard />} />
          </Routes>
        </div>
      </main>
    </div>
  )
}

function VendorDashboard() {
  const { user, token } = useAuth()
  const [stats, setStats] = useState({
    productCount: 0,
    pendingOrders: 0,
    totalRevenue: 0,
  })
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let isMounted = true

    async function loadDashboardStats() {
      try {
        setLoading(true)
        const endpoint = user?.id ? `/api/products?vendorId=${user.id}` : '/api/products'
        const productRes = await apiFetch(endpoint)

        let productsList = []
        if (productRes.ok) {
          const data = await parseJsonSafe(productRes)
          if (Array.isArray(data)) {
            productsList = data
          }
        }

        let ordersList = []
        try {
          const ordersEndpoint = user?.id ? `/api/orders?vendorId=${user.id}` : '/api/orders'
          const orderRes = await apiFetch(ordersEndpoint, {
            headers: token ? { Authorization: `Bearer ${token}` } : {},
          })

          if (orderRes && orderRes.ok) {
            const orderData = await parseJsonSafe(orderRes)
            if (Array.isArray(orderData)) {
              ordersList = orderData
            }
          }
        } catch {
          // Orders API not available yet; fallback to product metrics below
        }

        if (isMounted) {
          const productCount = productsList.length

          const pendingOrders =
            ordersList.length > 0
              ? ordersList.filter((o) => o.status?.toLowerCase() === 'pending').length
              : 0

          const totalRevenue =
            ordersList.length > 0
              ? ordersList.reduce((sum, order) => sum + (Number(order.totalAmount || order.total) || 0), 0)
              : productsList.reduce(
                (sum, item) => sum + (Number(item.price) || 0) * (Number(item.soldCount ?? item.stock) || 0),
                0
              )

          setStats({
            productCount,
            pendingOrders,
            totalRevenue,
          })
        }
      } catch (err) {
        console.warn('Could not fetch vendor dashboard stats:', err.message)
      } finally {
        if (isMounted) {
          setLoading(false)
        }
      }
    }

    loadDashboardStats()

    return () => {
      isMounted = false
    }
  }, [user?.id, token])

  return (
    <>
      <div className="page-heading">
        <div>
          <h1>Welcome, {user?.name || 'Vendor'}!</h1>
          <p>Manage your inventory, monitor listings, and reach verified buyers.</p>
        </div>
        <Link to="/vendor/products/add">
          <button className="primary-btn">+ Add Product</button>
        </Link>
      </div>

      <div className="stats-grid">
        <div className="stat-card">
          <div className="stat-icon">📦</div>
          <p className="stat-label">My Listed Products</p>
          <div className="stat-value">{loading ? '...' : stats.productCount}</div>
        </div>
        <div className="stat-card">
          <div className="stat-icon">🛒</div>
          <p className="stat-label">Pending Orders</p>
          <div className="stat-value">{loading ? '...' : stats.pendingOrders}</div>
        </div>
        <div className="stat-card">
          <div className="stat-icon">💰</div>
          <p className="stat-label">Total Revenue</p>
          <div className="stat-value">
            {loading ? '...' : `₹${stats.totalRevenue.toLocaleString('en-IN')}`}
          </div>
        </div>
      </div>

      <div className="panel">
        <h2>Seller Notice & Quick Tips</h2>
        <p style={{ color: '#475569', lineHeight: 1.6 }}>
          You have authorized <strong>Vendor</strong> access to manage your catalog.
          All added products undergo instant RBAC validation and are immediately discoverable on the main storefront.
        </p>
      </div>
    </>
  )
}

function Products() {
  const { user, token } = useAuth()
  const [vendorProducts, setVendorProducts] = useState([])
  const [loading, setLoading] = useState(true)
  const [deletingId, setDeletingId] = useState(null)

  useEffect(() => {
    let isMounted = true

    async function loadProducts() {
      try {
        const endpoint = user?.id ? `/api/products?vendorId=${user.id}` : '/api/products'
        const res = await apiFetch(endpoint)
        if (res.ok && isMounted) {
          const data = await parseJsonSafe(res)
          if (Array.isArray(data)) {
            setVendorProducts(data)
          }
        }
      } catch (err) {
        if (isMounted) {
          console.warn('Could not load vendor products from DB:', err.message)
        }
      } finally {
        if (isMounted) {
          setLoading(false)
        }
      }
    }

    loadProducts()

    return () => {
      isMounted = false
    }
  }, [user?.id])

  async function handleDelete(productId, productName) {
    if (!window.confirm(`Are you sure you want to delete "${productName}"?`)) {
      return
    }

    try {
      setDeletingId(productId)
      const res = await apiFetch(`/api/products/${productId}`, {
        method: 'DELETE',
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      })

      if (res.ok) {
        alert('Product deleted successfully.')
        setVendorProducts((prev) => prev.filter((p) => (p._id || p.id) !== productId))
      } else {
        const errData = await parseJsonSafe(res)
        alert(`Failed to delete: ${errData.error || errData.message || `Server error (${res.status})`}`)
      }
    } catch (err) {
      alert(`Error: ${err.message}`)
    } finally {
      setDeletingId(null)
    }
  }

  return (
    <>
      <div className="page-heading">
        <div>
          <h1>My Products</h1>
          <p>Manage all products in your store inventory.</p>
        </div>
        <Link to="/vendor/products/add">
          <button className="primary-btn">+ Add Product</button>
        </Link>
      </div>

      <div className="panel">
        <h2>Product List ({vendorProducts.length} items)</h2>
        {loading ? (
          <p style={{ padding: '20px 0', color: '#666' }}>Loading your products...</p>
        ) : vendorProducts.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '30px 0' }}>
            <p style={{ color: '#64748b', marginBottom: '16px' }}>You haven't added any products yet.</p>
            <Link to="/vendor/products/add">
              <button className="primary-btn sm">+ Add Your First Product</button>
            </Link>
          </div>
        ) : (
          <div className="table-wrapper">
            <table>
              <thead>
                <tr>
                  <th>PRODUCT</th>
                  <th>CATEGORY</th>
                  <th>PRICE</th>
                  <th>STOCK</th>
                  <th>STATUS</th>
                  <th>ACTION</th>
                </tr>
              </thead>
              <tbody>
                {vendorProducts.map((p) => {
                  const pId = p._id || p.id
                  const isDeleting = deletingId === pId

                  return (
                    <tr key={pId}>
                      <td style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                        <img
                          src={resolveImageSrc(p.image || p.imageUrl)}
                          alt={p.name}
                          onError={handleImageError}
                          style={{ width: '40px', height: '40px', objectFit: 'cover', borderRadius: '6px' }}
                        />
                        <span style={{ fontWeight: 500 }}>{p.name}</span>
                      </td>
                      <td>{p.category}</td>
                      <td>₹{p.price?.toLocaleString('en-IN')}</td>
                      <td>{p.stock}</td>
                      <td>
                        <span className={`status-badge ${p.stock > 0 ? 'success' : 'warning'}`}>
                          {p.stock > 0 ? 'In Stock' : 'Out of Stock'}
                        </span>
                      </td>
                      <td>
                        <button
                          type="button"
                          onClick={() => handleDelete(pId, p.name)}
                          disabled={isDeleting}
                          style={{
                            background: '#fee2e2',
                            color: '#b91c1c',
                            border: '1px solid #fecaca',
                            borderRadius: '6px',
                            padding: '4px 10px',
                            fontSize: '12px',
                            fontWeight: 600,
                            cursor: isDeleting ? 'not-allowed' : 'pointer',
                          }}
                        >
                          {isDeleting ? 'Deleting...' : 'Delete'}
                        </button>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </>
  )
}

function AddProduct() {
  const navigate = useNavigate()
  const { token } = useAuth()
  const [name, setName] = useState('')
  const [category, setCategory] = useState('')
  const [price, setPrice] = useState('')
  const [stock, setStock] = useState('')
  const [description, setDescription] = useState('')
  const [imageUrl, setImageUrl] = useState('')
  const [imageFile, setImageFile] = useState(null)
  const [submitting, setSubmitting] = useState(false)

  function handleImageSelect(file) {
    if (!file) {
      setImageFile(null)
      return
    }
    if (file instanceof File || file instanceof Blob) {
      setImageFile(file)
    } else if (typeof file === 'string') {
      setImageUrl(file)
      setImageFile(null)
    } else if (file?.file instanceof File || file?.file instanceof Blob) {
      setImageFile(file.file)
    }
  }

  async function handleSubmit(event) {
    event.preventDefault()
    setSubmitting(true)

    const trimmedUrl = imageUrl.trim()
    const finalImage = trimmedUrl || DEFAULT_PRODUCT_IMAGE

    try {
      let res
      const authHeaders = token ? { Authorization: `Bearer ${token}` } : {}

      if (imageFile) {
        const formData = new FormData()
        formData.append('name', name.trim())
        formData.append('category', category)
        formData.append('price', String(Number(price)))
        formData.append('stock', String(Number(stock)))
        formData.append('description', description.trim())
        formData.append('image', imageFile)
        if (trimmedUrl) {
          formData.append('imageUrl', trimmedUrl)
        }

        res = await apiFetch('/api/products', {
          method: 'POST',
          headers: authHeaders,
          body: formData,
        })
      } else {
        const payload = {
          name: name.trim(),
          category,
          price: Number(price),
          stock: Number(stock),
          description: description.trim(),
          image: finalImage,
        }

        res = await apiFetch('/api/products', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...authHeaders,
          },
          body: JSON.stringify(payload),
        })
      }

      const data = await parseJsonSafe(res)

      if (!res.ok) {
        throw new Error(
          data.error ||
          data.message ||
          `Server error (${res.status} ${res.statusText}). Verify your backend server is running.`
        )
      }

      alert(`Product "${data.name || name.trim()}" added successfully to your catalog!`)
      navigate('/vendor/products')
    } catch (err) {
      alert(`Error creating product: ${err.message}`)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <>
      <div className="page-heading">
        <div>
          <h1>Add New Product</h1>
          <p>Enter your product details and specify image URL or upload a file.</p>
        </div>
      </div>

      <form className="product-form" onSubmit={handleSubmit}>
        <div className="form-grid">
          <div className="form-group">
            <label htmlFor="productName">Product Name *</label>
            <input
              id="productName"
              type="text"
              placeholder="e.g. Wireless Noise-Canceling Headphones"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
            />
          </div>

          <div className="form-group">
            <label htmlFor="category">Category *</label>
            <select
              id="category"
              required
              value={category}
              onChange={(e) => setCategory(e.target.value)}
            >
              <option value="" disabled>Select category</option>
              <option value="Electronics">Electronics</option>
              <option value="Fashion">Fashion</option>
              <option value="Home & Kitchen">Home & Kitchen</option>
              <option value="Books">Books</option>
              <option value="Sports">Sports</option>
              <option value="Beauty">Beauty</option>
              <option value="Accessories">Accessories</option>
              <option value="Other">Other</option>
            </select>
          </div>

          <div className="form-group">
            <label htmlFor="price">Price (₹) *</label>
            <input
              id="price"
              type="number"
              min="0"
              placeholder="e.g. 2999"
              value={price}
              onChange={(e) => setPrice(e.target.value)}
              required
            />
          </div>

          <div className="form-group">
            <label htmlFor="stock">Stock Quantity *</label>
            <input
              id="stock"
              type="number"
              min="0"
              placeholder="e.g. 20"
              value={stock}
              onChange={(e) => setStock(e.target.value)}
              required
            />
          </div>
        </div>

        <div className="form-group">
          <label htmlFor="imageUrl">Product Image URL</label>
          <input
            id="imageUrl"
            type="url"
            placeholder="https://images.unsplash.com/..."
            value={imageUrl}
            onChange={(e) => setImageUrl(e.target.value)}
          />
          <small style={{ color: '#64748b', marginTop: '4px', display: 'block' }}>
            {imageFile
              ? `Selected file: ${imageFile.name || 'Image file'} (will be uploaded on save)`
              : 'Enter a direct image URL or use the file selector below'}
          </small>
        </div>

        <div className="form-group">
          <label htmlFor="description">Product Description *</label>
          <textarea
            id="description"
            rows="4"
            placeholder="Describe features, specifications, and warranty..."
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            required
          />
        </div>

        <ProductImageUpload onImageSelect={handleImageSelect} />

        <div className="form-actions">
          <button type="submit" className="primary-btn" disabled={submitting}>
            {submitting ? 'Saving to Database...' : 'Save Product'}
          </button>
          <button type="button" className="secondary-btn" onClick={() => navigate('/vendor/products')}>
            Cancel
          </button>
        </div>
      </form>
    </>
  )
}

// ==========================================
// CONSUMER STOREFRONT COMPONENTS (FLIPKART-STYLE)
// ==========================================

function StorefrontLayout() {
  const { totalItems, toggleCart } = useCart()
  const { user, logout } = useAuth()
  const location = useLocation()
  const navigate = useNavigate()
  const [searchQuery, setSearchQuery] = useState('')

  function handleHeaderSearchSubmit(e) {
    e.preventDefault()
    if (location.pathname !== '/') {
      navigate('/')
    }
  }

  return (
    <div className="storefront-layout">
      {/* Flipkart-Style Sticky Primary Header */}
      <header className="fk-header">
        <div className="fk-header-inner">
          {/* Brand Logo + Explore Plus tagline */}
          <Link to="/" className="fk-logo" onClick={() => setSearchQuery('')}>
            <span className="fk-logo-main">Axlero</span>
            <span className="fk-logo-sub">
              Explore <em>Plus</em> ✦
            </span>
          </Link>

          {/* Integrated Marketplace Search Bar */}
          <form className="fk-search-form" onSubmit={handleHeaderSearchSubmit}>
            <input
              type="text"
              className="fk-search-input"
              placeholder="Search for products, brands and more..."
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value)
                if (location.pathname !== '/') navigate('/')
              }}
            />
            {searchQuery && (
              <button
                type="button"
                className="fk-search-clear"
                onClick={() => setSearchQuery('')}
                aria-label="Clear search"
              >
                ✕
              </button>
            )}
            <button type="submit" className="fk-search-btn" aria-label="Search">
              🔍
            </button>
          </form>

          {/* Right Action Controls */}
          <div className="fk-header-actions">
            {user ? (
              <div className="fk-user-pill">
                <span className="fk-user-name">
                  Hi, {user.name?.split(' ')[0] || 'Shopper'}
                </span>
                <span className={`fk-role-chip ${user.role}`}>
                  {user.role}
                </span>
                <button
                  type="button"
                  onClick={logout}
                  className="fk-header-ghost-btn"
                >
                  Logout
                </button>
              </div>
            ) : (
              <div className="fk-auth-group">
                <Link to="/login" className="fk-login-btn">
                  Login
                </Link>
                <Link to="/register" className="fk-register-link">
                  Sign Up
                </Link>
              </div>
            )}

            {(user?.role === 'vendor' || user?.role === 'admin') && (
              <Link to="/vendor/dashboard" className="fk-seller-link">
                🏪 Seller Hub
              </Link>
            )}

            {user?.role === 'admin' && (
              <Link to="/admin/dashboard" className="fk-admin-link">
                🛡️ Admin
              </Link>
            )}

            <button
              type="button"
              className="fk-cart-btn"
              onClick={toggleCart}
              aria-label={`Shopping cart with ${totalItems} items`}
            >
              <span className="fk-cart-icon">🛒</span>
              <span className="fk-cart-label">Cart</span>
              {totalItems > 0 && <span className="fk-cart-badge">{totalItems}</span>}
            </button>
          </div>
        </div>
      </header>

      {/* Main Storefront Content */}
      <main className="store-main">
        <Routes>
          <Route
            path="/"
            element={
              <ProductCatalog
                searchQuery={searchQuery}
                setSearchQuery={setSearchQuery}
              />
            }
          />
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
        </Routes>
      </main>

      {/* Multi-Column Marketplace Footer */}
      <footer className="fk-footer">
        <div className="fk-footer-grid">
          <div>
            <h4>ABOUT AXLERO</h4>
            <p>
              India’s modern multi-vendor marketplace connecting verified sellers directly with shoppers nationwide.
            </p>
          </div>
          <div>
            <h4>HELP & POLICIES</h4>
            <ul>
              <li>Payments & Security</li>
              <li>Shipping & Fast Delivery</li>
              <li>7-Day Easy Returns</li>
            </ul>
          </div>
          <div>
            <h4>TRUSTED MARKETPLACE</h4>
            <ul>
              <li>100% Genuine Products</li>
              <li>Verified Vendor Network</li>
              <li>24×7 Customer Support</li>
            </ul>
          </div>
        </div>
        <div className="fk-footer-bottom">
          <span>🛡️ Secure Checkout</span>
          <span>🚚 Free Delivery on ₹999+</span>
          <span>© 2026 Axlero E-Commerce Platform. All rights reserved.</span>
        </div>
      </footer>
    </div>
  )
}

function ProductCatalog({ searchQuery, setSearchQuery }) {
  const { addToCart, openCart } = useCart()

  // Advanced Filtering States
  const [selectedCategory, setSelectedCategory] = useState('All')
  const [priceRange, setPriceRange] = useState([0, 10000])
  const [inStockOnly, setInStockOnly] = useState(false)
  const [minRating, setMinRating] = useState(0)
  const [sortBy, setSortBy] = useState('featured')
  const [isMobileDrawerOpen, setIsMobileDrawerOpen] = useState(false)

  // Dynamic UI States
  const [activeSlide, setActiveSlide] = useState(0)
  const [quickViewProduct, setQuickViewProduct] = useState(null)

  // Live Database State
  const [products, setProducts] = useState([])
  const [loading, setLoading] = useState(true)

  // Auto-rotate hero carousel every 5 seconds
  useEffect(() => {
    const timer = setInterval(() => {
      setActiveSlide((prev) => (prev + 1) % PROMO_BANNERS.length)
    }, 5000)
    return () => clearInterval(timer)
  }, [])

  useEffect(() => {
    let isMounted = true

    async function loadProducts() {
      try {
        setLoading(true)

        const response = await apiFetch('/api/products')

        if (!response.ok) {
          throw new Error(`Server returned HTTP ${response.status}`)
        }

        const data = await parseJsonSafe(response)
        if (isMounted) {
          if (Array.isArray(data) && data.length > 0) {
            const dbKeys = new Set(
              data.map((item) => String(item._id || item.id || item.name).toLowerCase())
            )
            const remainingInitial = INITIAL_PRODUCTS.filter((item) => {
              const idKey = String(item.id).toLowerCase()
              const nameKey = String(item.name).toLowerCase()
              return !dbKeys.has(idKey) && !dbKeys.has(nameKey)
            })
            setProducts([...data, ...remainingInitial])
          } else {
            setProducts(INITIAL_PRODUCTS)
          }
        }
      } catch (err) {
        if (isMounted) {
          console.warn('Could not fetch products from backend, falling back to mock data:', err.message)
          setProducts(INITIAL_PRODUCTS)
        }
      } finally {
        if (isMounted) {
          setLoading(false)
        }
      }
    }

    loadProducts()

    return () => {
      isMounted = false
    }
  }, [])

  const categories = useMemo(() => {
    const defaultCategories = [
      'All',
      'Electronics',
      'Fashion',
      'Home & Kitchen',
      'Books',
      'Sports',
      'Beauty',
      'Accessories',
    ]
    const productCategories = products.map((p) => p.category).filter(Boolean)
    return Array.from(new Set([...defaultCategories, ...productCategories]))
  }, [products])

  const categoryCounts = useMemo(() => {
    const counts = { All: products.length }
    for (const cat of categories) {
      if (cat !== 'All') {
        counts[cat] = products.filter((p) => p.category === cat).length
      }
    }
    return counts
  }, [categories, products])

  const inStockCount = useMemo(() => {
    return products.filter((p) => p.stock > 0).length
  }, [products])

  // Top-rated in-stock items for the "Deals of the Day" horizontal strip
  const topDeals = useMemo(() => {
    return [...products]
      .filter((p) => p.stock > 0 && (p.rating || 0) >= 4.6)
      .slice(0, 8)
  }, [products])

  const filteredAndSortedProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()

    const filtered = products.filter((product) => {
      const matchesSearch =
        !q ||
        product.name.toLowerCase().includes(q) ||
        (product.description && product.description.toLowerCase().includes(q)) ||
        (product.category && product.category.toLowerCase().includes(q))
      const matchesCategory =
        selectedCategory === 'All' || product.category === selectedCategory
      const matchesPrice =
        product.price >= priceRange[0] && product.price <= priceRange[1]
      const matchesStock = !inStockOnly || product.stock > 0
      const matchesRating = minRating === 0 || (product.rating || 0) >= minRating

      return (
        matchesSearch &&
        matchesCategory &&
        matchesPrice &&
        matchesStock &&
        matchesRating
      )
    })

    const result = [...filtered]
    switch (sortBy) {
      case 'price-asc':
        return result.sort((a, b) => a.price - b.price)
      case 'price-desc':
        return result.sort((a, b) => b.price - a.price)
      case 'rating-desc':
        return result.sort((a, b) => (b.rating || 0) - (a.rating || 0))
      case 'name-asc':
        return result.sort((a, b) => a.name.localeCompare(b.name))
      case 'name-desc':
        return result.sort((a, b) => b.name.localeCompare(a.name))
      default:
        return result
    }
  }, [products, searchQuery, selectedCategory, priceRange, inStockOnly, minRating, sortBy])

  const hasActiveFilters = Boolean(
    searchQuery.trim() ||
    selectedCategory !== 'All' ||
    priceRange[0] > 0 ||
    priceRange[1] < 10000 ||
    inStockOnly ||
    minRating > 0
  )

  const activeFilterCount =
    (searchQuery.trim() ? 1 : 0) +
    (selectedCategory !== 'All' ? 1 : 0) +
    (priceRange[0] > 0 || priceRange[1] < 10000 ? 1 : 0) +
    (inStockOnly ? 1 : 0) +
    (minRating > 0 ? 1 : 0)

  function handleResetAll() {
    setSearchQuery('')
    setSelectedCategory('All')
    setPriceRange([0, 10000])
    setInStockOnly(false)
    setMinRating(0)
    setSortBy('featured')
  }

  function handleAddToCart(product, openDrawer = true) {
    if (product.stock === 0) return
    addToCart(product, 1)
    if (openDrawer) openCart()
  }

  const currentBanner = PROMO_BANNERS[activeSlide]

  return (
    <div className="catalog-container">
      {/* 1. Visual Category Icon Ribbon (Flipkart Top Strip) */}
      <nav className="fk-category-strip" aria-label="Product categories">
        {categories.map((cat) => {
          const visual = CATEGORY_VISUALS[cat] || { icon: '🏷️', label: cat }
          const isActive = selectedCategory === cat
          return (
            <button
              key={cat}
              type="button"
              className={`fk-cat-item ${isActive ? 'active' : ''}`}
              onClick={() => setSelectedCategory(cat)}
            >
              <span className="fk-cat-icon">{visual.icon}</span>
              <span className="fk-cat-label">{visual.label}</span>
              {typeof categoryCounts[cat] === 'number' && (
                <span className="fk-cat-count">{categoryCounts[cat]}</span>
              )}
            </button>
          )
        })}
      </nav>

      {/* 2. Interactive Promotional Banner Carousel (Hidden when actively filtering) */}
      {!hasActiveFilters && (
        <section
          className="fk-hero-carousel"
          style={{ background: currentBanner.gradient }}
        >
          <button
            type="button"
            className="fk-carousel-arrow left"
            onClick={() =>
              setActiveSlide((prev) => (prev - 1 + PROMO_BANNERS.length) % PROMO_BANNERS.length)
            }
            aria-label="Previous banner"
          >
            ‹
          </button>

          <div className="fk-hero-content">
            <span
              className="fk-hero-badge"
              style={{ color: currentBanner.accent }}
            >
              {currentBanner.badge}
            </span>
            <h1>{currentBanner.title}</h1>
            <p>{currentBanner.subtitle}</p>
            <div className="fk-hero-actions">
              <button
                type="button"
                className="fk-hero-cta"
                onClick={() => setSelectedCategory(currentBanner.category)}
              >
                {currentBanner.cta} →
              </button>
              <button
                type="button"
                className="fk-hero-secondary"
                onClick={() => {
                  setInStockOnly(true)
                  setSortBy('rating-desc')
                }}
              >
                Top Rated Deals
              </button>
            </div>
          </div>

          <div className="fk-hero-visual">
            <img
              src={currentBanner.image}
              alt={currentBanner.title}
              onError={handleImageError}
            />
          </div>

          <button
            type="button"
            className="fk-carousel-arrow right"
            onClick={() => setActiveSlide((prev) => (prev + 1) % PROMO_BANNERS.length)}
            aria-label="Next banner"
          >
            ›
          </button>

          <div className="fk-carousel-dots">
            {PROMO_BANNERS.map((banner, idx) => (
              <button
                key={banner.id}
                type="button"
                className={`fk-dot ${idx === activeSlide ? 'active' : ''}`}
                onClick={() => setActiveSlide(idx)}
                aria-label={`Slide ${idx + 1}`}
              />
            ))}
          </div>
        </section>
      )}

      {/* 3. Deals of the Day Horizontal Strip */}
      {!hasActiveFilters && topDeals.length > 0 && (
        <section className="fk-deals-section">
          <div className="fk-deals-header">
            <div className="fk-deals-title-group">
              <h2>⚡ Deals of the Day</h2>
              <span className="fk-deals-timer">Limited Time Offers</span>
            </div>
            <button
              type="button"
              className="fk-view-all-btn"
              onClick={() => setSortBy('rating-desc')}
            >
              VIEW ALL
            </button>
          </div>

          <div className="fk-deals-scroller">
            {topDeals.map((deal) => {
              const dealId = deal._id || deal.id
              const { price, discountPct } = getPricingMeta(deal)
              return (
                <div
                  key={dealId}
                  className="fk-deal-card"
                  onClick={() => setQuickViewProduct(deal)}
                >
                  <div className="fk-deal-img-box">
                    <img
                      src={resolveImageSrc(deal.image || deal.imageUrl)}
                      alt={deal.name}
                      onError={handleImageError}
                    />
                  </div>
                  <div className="fk-deal-name">{deal.name}</div>
                  <div className="fk-deal-offer">Min. {discountPct}% Off</div>
                  <div className="fk-deal-price">₹{price.toLocaleString('en-IN')}</div>
                </div>
              )
            })}
          </div>
        </section>
      )}

      {/* 4. Main Marketplace Split View (Sidebar Filters + Product Grid) */}
      <div className="catalog-layout">
        <FilterSidebar
          categories={categories}
          categoryCounts={categoryCounts}
          selectedCategory={selectedCategory}
          onSelectCategory={(cat) => setSelectedCategory(cat)}
          priceRange={priceRange}
          maxDefaultPrice={10000}
          onPriceChange={(newRange) => setPriceRange(newRange)}
          inStockOnly={inStockOnly}
          onToggleInStock={() => setInStockOnly((prev) => !prev)}
          inStockCount={inStockCount}
          minRating={minRating}
          onSelectRating={(r) => setMinRating(r)}
          onResetAll={handleResetAll}
          isMobileOpen={isMobileDrawerOpen}
          onCloseMobile={() => setIsMobileDrawerOpen(false)}
          hasActiveFilters={hasActiveFilters}
        />

        <div className="catalog-main-area">
          {/* Flipkart-Style Sort Tabs & Control Bar */}
          <div className="fk-sort-bar">
            <div className="fk-sort-left">
              <button
                type="button"
                className="mobile-filter-trigger"
                onClick={() => setIsMobileDrawerOpen(true)}
              >
                <span>⚙️ Filters</span>
                {activeFilterCount > 0 && (
                  <span className="mobile-filter-badge">{activeFilterCount}</span>
                )}
              </button>

              <span className="fk-results-summary">
                <strong>{selectedCategory === 'All' ? 'All Products' : selectedCategory}</strong>{' '}
                (Showing {filteredAndSortedProducts.length} of {products.length} items)
              </span>
            </div>

            <div className="fk-sort-tabs">
              <span className="fk-sort-label">Sort By</span>
              {[
                { key: 'featured', label: 'Popularity' },
                { key: 'rating-desc', label: 'Top Rated' },
                { key: 'price-asc', label: 'Price -- Low to High' },
                { key: 'price-desc', label: 'Price -- High to Low' },
                { key: 'name-asc', label: 'A to Z' },
              ].map((tab) => (
                <button
                  key={tab.key}
                  type="button"
                  className={`fk-sort-tab ${sortBy === tab.key ? 'active' : ''}`}
                  onClick={() => setSortBy(tab.key)}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          <ActiveFilters
            searchQuery={searchQuery}
            category={selectedCategory}
            priceRange={priceRange}
            maxDefaultPrice={10000}
            inStockOnly={inStockOnly}
            minRating={minRating}
            onClearSearch={() => setSearchQuery('')}
            onClearCategory={() => setSelectedCategory('All')}
            onClearPrice={() => setPriceRange([0, 10000])}
            onClearInStock={() => setInStockOnly(false)}
            onClearRating={() => setMinRating(0)}
            onClearAll={handleResetAll}
          />

          <div className="product-grid">
            {loading ? (
              <div className="catalog-loading">
                <div className="spinner"></div>
                <p>Loading best deals for you...</p>
              </div>
            ) : filteredAndSortedProducts.length > 0 ? (
              filteredAndSortedProducts.map((product) => {
                const productId = product._id || product.id
                const isOutOfStock = product.stock === 0
                const isLowStock = product.stock > 0 && product.stock <= 5
                const { price, mrp, discountPct } = getPricingMeta(product)

                return (
                  <div
                    key={productId}
                    className={`fk-product-card ${isOutOfStock ? 'is-out-of-stock' : ''}`}
                  >
                    <div
                      className="fk-product-img-box"
                      onClick={() => setQuickViewProduct(product)}
                    >
                      <img
                        src={resolveImageSrc(product.image || product.imageUrl)}
                        alt={product.name}
                        onError={handleImageError}
                      />
                      <span className="fk-category-chip">{product.category}</span>
                      {isLowStock && (
                        <span className="fk-urgency-tag">Only {product.stock} left!</span>
                      )}
                      {isOutOfStock && (
                        <div className="fk-soldout-overlay">OUT OF STOCK</div>
                      )}
                      <button
                        type="button"
                        className="fk-quickview-trigger"
                        onClick={(e) => {
                          e.stopPropagation()
                          setQuickViewProduct(product)
                        }}
                      >
                        Quick View
                      </button>
                    </div>

                    <div className="fk-product-body">
                      <h3
                        className="fk-product-title"
                        onClick={() => setQuickViewProduct(product)}
                      >
                        {product.name}
                      </h3>

                      <div className="fk-rating-row">
                        <span className="fk-rating-pill">
                          {product.rating ? product.rating.toFixed(1) : '4.5'} ★
                        </span>
                        <span className="fk-assured-badge">
                          <span>✦</span> Assured
                        </span>
                      </div>

                      <p className="fk-product-desc">{product.description}</p>

                      <div className="fk-price-row">
                        <span className="fk-price-current">
                          ₹{price.toLocaleString('en-IN')}
                        </span>
                        <span className="fk-price-mrp">
                          ₹{mrp.toLocaleString('en-IN')}
                        </span>
                        <span className="fk-price-off">{discountPct}% off</span>
                      </div>

                      <div className="fk-delivery-note">
                        {price >= 999 ? 'Free delivery' : 'Delivery ₹40 • Free over ₹999'}
                      </div>

                      <div className="fk-card-actions">
                        <button
                          type="button"
                          className="fk-btn-cart"
                          onClick={() => handleAddToCart(product, false)}
                          disabled={isOutOfStock}
                        >
                          🛒 Add to Cart
                        </button>
                        <button
                          type="button"
                          className="fk-btn-buy"
                          onClick={() => handleAddToCart(product, true)}
                          disabled={isOutOfStock}
                        >
                          ⚡ Buy Now
                        </button>
                      </div>
                    </div>
                  </div>
                )
              })
            ) : (
              <div className="no-products">
                <div style={{ fontSize: '42px', marginBottom: '12px' }}>🔍</div>
                <h3>Sorry, no results found!</h3>
                <p>Please check the spelling or try searching for something else.</p>
                <button
                  type="button"
                  className="primary-btn sm"
                  style={{ marginTop: '16px' }}
                  onClick={handleResetAll}
                >
                  Reset All Filters
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Quick-View Product Modal */}
      {quickViewProduct && (() => {
        const { price, mrp, discountPct } = getPricingMeta(quickViewProduct)
        const isOut = quickViewProduct.stock === 0
        return (
          <div
            className="fk-modal-backdrop"
            onClick={() => setQuickViewProduct(null)}
          >
            <div
              className="fk-modal-card"
              onClick={(e) => e.stopPropagation()}
            >
              <button
                type="button"
                className="fk-modal-close"
                onClick={() => setQuickViewProduct(null)}
                aria-label="Close modal"
              >
                ✕
              </button>

              <div className="fk-modal-grid">
                <div className="fk-modal-img-wrap">
                  <img
                    src={resolveImageSrc(quickViewProduct.image || quickViewProduct.imageUrl)}
                    alt={quickViewProduct.name}
                    onError={handleImageError}
                  />
                </div>

                <div className="fk-modal-details">
                  <span className="fk-modal-cat">{quickViewProduct.category}</span>
                  <h2>{quickViewProduct.name}</h2>

                  <div className="fk-rating-row" style={{ marginBottom: '14px' }}>
                    <span className="fk-rating-pill">
                      {quickViewProduct.rating ? quickViewProduct.rating.toFixed(1) : '4.5'} ★
                    </span>
                    <span className="fk-assured-badge">
                      <span>✦</span> Axlero Assured
                    </span>
                    <span style={{ fontSize: '12.5px', color: isOut ? '#dc2626' : '#059669', fontWeight: 600 }}>
                      {isOut ? '• Out of Stock' : `• In Stock (${quickViewProduct.stock} units)`}
                    </span>
                  </div>

                  <div className="fk-modal-price-box">
                    <span className="fk-modal-price">₹{price.toLocaleString('en-IN')}</span>
                    <span className="fk-price-mrp">₹{mrp.toLocaleString('en-IN')}</span>
                    <span className="fk-price-off">{discountPct}% off</span>
                  </div>

                  <p className="fk-modal-desc">{quickViewProduct.description}</p>

                  <ul className="fk-modal-perks">
                    <li>🚚 {price >= 999 ? 'Eligible for FREE Fast Delivery' : 'Free Delivery on orders above ₹999'}</li>
                    <li>🔄 7-Day Replacement Policy</li>
                    <li>🛡️ Verified Seller & Secure Payment</li>
                  </ul>

                  <div className="fk-modal-actions">
                    <button
                      type="button"
                      className="fk-btn-cart lg"
                      disabled={isOut}
                      onClick={() => {
                        handleAddToCart(quickViewProduct, false)
                        setQuickViewProduct(null)
                      }}
                    >
                      🛒 ADD TO CART
                    </button>
                    <button
                      type="button"
                      className="fk-btn-buy lg"
                      disabled={isOut}
                      onClick={() => {
                        handleAddToCart(quickViewProduct, true)
                        setQuickViewProduct(null)
                      }}
                    >
                      ⚡ BUY NOW
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )
      })()}
    </div>
  )
}

// ==========================================
// ROOT APP COMPONENT
// ==========================================

function App() {
  return (
    <AuthProvider>
      <Routes>
        {/* Admin Portal Routes (Admin Only) */}
        <Route
          path="/admin/*"
          element={
            <ProtectedRoute allowedRoles={['admin']}>
              <Routes>
                <Route element={<AdminLayout />}>
                  <Route path="dashboard" element={<AdminDashboard />} />
                  <Route path="users" element={<AdminUsers />} />
                  <Route path="products" element={<AdminProducts />} />
                  <Route index element={<AdminDashboard />} />
                </Route>
              </Routes>
            </ProtectedRoute>
          }
        />

        {/* Vendor Portal Routes (Vendor & Admin) */}
        <Route
          path="/vendor/*"
          element={
            <ProtectedRoute allowedRoles={['vendor', 'admin']}>
              <VendorLayout />
            </ProtectedRoute>
          }
        />

        {/* Consumer Storefront Routes */}
        <Route path="/*" element={<StorefrontLayout />} />
      </Routes>
      <CartDrawer />
    </AuthProvider>
  )
}

export default App