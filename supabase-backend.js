// ============================================================
// FIND ME CHAO — Supabase Backend
// ============================================================

const SUPABASE_URL = 'https://kouvvuugqtxigsahzhur.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImtvdXZ2dXVncXR4aWdzYWh6aHVyIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzUxOTkyNjMsImV4cCI6MjA5MDc3NTI2M30.zxGNfFZ53AY1YEaQ0Ucotb3eFE2p6rhBYmH1sfqdOx4';

const { createClient } = supabase;
const db = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

// ── AUTH ─────────────────────────────────────────────────────

async function signUp(name, username, email, password, about) {
  const { data, error } = await db.auth.signUp({
    email,
    password,
    options: { data: { name, username, about } }
  });
  if (error) throw error;
  return data.user;
}

async function signIn(email, password) {
  const { data, error } = await db.auth.signInWithPassword({ email, password });
  if (error) throw error;
  return data.user;
}

async function signOut() {
  const { error } = await db.auth.signOut();
  if (error) throw error;
}

async function getSession() {
  const { data } = await db.auth.getSession();
  return data.session;
}

// ── RESTAURANTS ───────────────────────────────────────────────

async function fetchRestaurants() {
  const { data, error } = await db
    .from('restaurants')
    .select('*')
    .order('price_rank', { ascending: true });
  if (error) throw error;
  return data;
}

async function addRestaurant(restaurant) {
  const session = await getSession();
  if (!session) throw new Error('Not logged in');
  const { data, error } = await db
    .from('restaurants')
    .insert({
      user_id:    session.user.id,
      name:       restaurant.name,
      location:   restaurant.location,
      price:      restaurant.price,
      price_rank: restaurant.priceRank,
      tags:       restaurant.tags,
      directions: restaurant.directions,
      maps_link:  restaurant.mapsLink || '',
    })
    .select()
    .single();
  if (error) throw error;
  return data;
}

// ── REVIEWS ───────────────────────────────────────────────────

async function fetchReviews(restaurantId) {
  const { data, error } = await db
    .from('reviews')
    .select('*')
    .eq('restaurant_id', restaurantId)
    .order('created_at', { ascending: false });
  if (error) throw error;
  return data;
}

async function addReview(restaurantId, stars, reviewText, reviewerName) {
  const session = await getSession();
  if (!session) throw new Error('Not logged in');

  const { error: reviewError } = await db
    .from('reviews')
    .insert({
      user_id:       session.user.id,
      restaurant_id: restaurantId,
      stars,
      review_text:   reviewText,
      reviewer_name: reviewerName,
    });
  if (reviewError) throw reviewError;

  // Recalculate average rating
  const { data: allReviews } = await db
    .from('reviews')
    .select('stars')
    .eq('restaurant_id', restaurantId);

  const avg = allReviews.reduce((sum, r) => sum + r.stars, 0) / allReviews.length;
  const rounded = Math.round(avg * 10) / 10;

  await db
    .from('restaurants')
    .update({ rating: rounded, rating_count: allReviews.length })
    .eq('id', restaurantId);
}
