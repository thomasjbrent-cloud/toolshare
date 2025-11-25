// App.js – ToolShare full app
import "./App.css";

import React, {
  useState,
  useEffect,
  useMemo,
  createContext,
  useContext,
} from "react";
import {
  BrowserRouter as Router,
  Routes,
  Route,
  Link,
  Navigate,
  useNavigate,
  useParams,
} from "react-router-dom";
import { supabase } from "./supabaseClient";

/* -------------------- Location suggestions (for autocomplete) -------------------- */
const LOCATION_SUGGESTIONS = [
  { label: "Minneapolis, MN", lat: 44.9778, lng: -93.265 },
  { label: "St. Paul, MN", lat: 44.9537, lng: -93.09 },
  { label: "Duluth, MN", lat: 46.7867, lng: -92.1005 },
  { label: "Rochester, MN", lat: 44.0121, lng: -92.4802 },
  { label: "Fargo, ND", lat: 46.8772, lng: -96.7898 },
  { label: "Madison, WI", lat: 43.0731, lng: -89.4012 },
  { label: "Chicago, IL", lat: 41.8781, lng: -87.6298 },
];

/* -------------------- Mock listings (fallback if Supabase fails/empty) -------------------- */
const MOCK_LISTINGS = [
  {
    id: "t1",
    title: 'Husqvarna 24" Chainsaw (Pro)',
    price_per_day: 45,
    category: "Tools",
    brand: "Husqvarna",
    location: "Minneapolis, MN",
    lat: 44.9778,
    lng: -93.265,
    owner_name: "Mike",
    rating: 4.8,
    reviews: 34,
    available: true,
    description: "Pro-grade chainsaw — great for trimming and firewood.",
    image_url:
      "https://images.unsplash.com/photo-1519681393784-d120267933ba?auto=format&fit=crop&w=1200&q=60",
  },
  {
    id: "t2",
    title: "10k Utility Trailer w/Ramp Gate",
    price_per_day: 75,
    category: "Trailers",
    brand: "PJ",
    location: "St. Paul, MN",
    lat: 44.9537,
    lng: -93.09,
    owner_name: "Jenn",
    rating: 4.6,
    reviews: 12,
    available: true,
    description: "Heavy-duty trailer — ramps and tie-downs included.",
    image_url:
      "https://images.unsplash.com/photo-1516574187841-cb9cc2ca948b?auto=format&fit=crop&w=1200&q=60",
  },
  {
    id: "t3",
    title: "Bobcat Mini-Excavator 1.5t",
    price_per_day: 220,
    category: "Machinery",
    brand: "Bobcat",
    location: "Duluth, MN",
    lat: 46.7867,
    lng: -92.1005,
    owner_name: "Andre",
    rating: 4.9,
    reviews: 8,
    available: false,
    description: "Compact excavator for digging and grading.",
    image_url:
      "https://images.unsplash.com/photo-1581091221882-7c07a9b5f13f?auto=format&fit=crop&w=1200&q=60",
  },
];

/* -------------------- Distance helper -------------------- */
function haversineMiles(lat1, lon1, lat2, lon2) {
  if (
    lat1 == null ||
    lon1 == null ||
    lat2 == null ||
    lon2 == null
  ) {
    return null;
  }
  const toRad = (deg) => (deg * Math.PI) / 180;
  const R = 3958.8; // miles
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

/* -------------------- Supabase listings fetch helper -------------------- */
async function fetchListingsFromSupabase() {
  try {
    const { data, error } = await supabase.from("listings").select("*");

    if (error) {
      console.error("Error loading listings from Supabase", error);
      return MOCK_LISTINGS;
    }

    if (!data || data.length === 0) {
      return MOCK_LISTINGS;
    }

    return data.map((row, index) => {
      const fallback = MOCK_LISTINGS[index % MOCK_LISTINGS.length];
      return {
        id: row.id || `db-${index}`,
        title: row.title || fallback.title,
        price_per_day:
          row.price_per_day != null ? row.price_per_day : fallback.price_per_day,
        category: row.category || fallback.category,
        brand: row.brand || fallback.brand,
        location: row.location || fallback.location,
        lat: row.lat != null ? row.lat : fallback.lat,
        lng: row.lng != null ? row.lng : fallback.lng,
        owner_name: row.owner_name || fallback.owner_name || "Host",
        rating: row.rating != null ? row.rating : fallback.rating ?? 0,
        reviews: row.reviews != null ? row.reviews : fallback.reviews ?? 0,
        available:
          row.available != null ? row.available : fallback.available ?? true,
        description: row.description || fallback.description || "",
        image_url: row.image_url || fallback.image_url,
      };
    });
  } catch (err) {
    console.error("Unexpected error loading listings", err);
    return MOCK_LISTINGS;
  }
}

/* -------------------- Auth context (Supabase) -------------------- */
const AuthContext = createContext(null);

function useAuth() {
  return useContext(AuthContext);
}

function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);

  useEffect(() => {
    let isMounted = true;

    async function loadSession() {
      const { data, error } = await supabase.auth.getSession();
      if (!isMounted) return;
      if (error) {
        console.error("Error getting session", error);
      }
      setUser(data?.session?.user ?? null);
      setAuthLoading(false);
    }

    loadSession();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!isMounted) return;
      setUser(session?.user ?? null);
    });

    return () => {
      isMounted = false;
      subscription.unsubscribe();
    };
  }, []);

  const signIn = async (email, password) => {
    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });
    if (error) throw error;
    setUser(data.user);
    return data.user;
  };

  const signUp = async (email, password) => {
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
    });
    if (error) throw error;
    setUser(data.user);
    return data.user;
  };

  const signOut = async () => {
    await supabase.auth.signOut();
    setUser(null);
  };

  const value = {
    user,
    authLoading,
    signIn,
    signUp,
    signOut,
  };

  return (
    <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
  );
}

// Protect routes like /host and /dashboard
function RequireAuth({ children }) {
  const { user, authLoading } = useAuth();

  if (authLoading) {
    return (
      <div className="page">
        <p>Loading your account…</p>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/auth" replace />;
  }

  return children;
}

/* -------------------- Shared UI components -------------------- */

function ListingCard({ listing, onView }) {
  return (
    <div className="card listing-card">
      <div className="listing-card-image-wrapper">
        {listing.image_url ? (
          <img
            src={listing.image_url}
            alt={listing.title}
            className="listing-card-image"
          />
        ) : (
          <div className="listing-card-image placeholder" />
        )}
      </div>
      <div className="listing-card-body">
        <div className="listing-card-main">
          <div>
            <div className="listing-title">{listing.title}</div>
            <div className="listing-sub">
              {listing.location} • {listing.category}
              {listing.brand && <> • {listing.brand}</>}
            </div>
          </div>
          <div className="listing-price-block">
            <div className="listing-price">
              ${listing.price_per_day}/day
            </div>
            <div className="listing-rating">
              {listing.rating?.toFixed
                ? listing.rating.toFixed(1)
                : listing.rating}{" "}
              ★ • {listing.reviews} reviews
            </div>
          </div>
        </div>
        <div className="listing-card-actions">
          <button
            type="button"
            className="btn-secondary btn-small"
            onClick={() => onView(listing)}
          >
            View
          </button>
          <button
            type="button"
            className="btn-primary btn-small"
            onClick={() =>
              alert("Booking flow will be wired up later.")
            }
          >
            Book
          </button>
        </div>
      </div>
    </div>
  );
}

function Header() {
  const { user, signOut } = useAuth();
  const navigate = useNavigate();

  const handleSignOut = async () => {
    await signOut();
    navigate("/auth");
  };

  return (
    <header className="header">
      <div className="header-inner">
        <Link to="/" className="logo">
          <span className="logo-mark">TS</span>
          <span className="logo-text">ToolShare</span>
        </Link>
        <nav className="nav">
          <Link to="/listings" className="nav-link">
            Browse
          </Link>
          <Link to="/host" className="nav-link">
            List a tool
          </Link>
          <Link to="/dashboard" className="nav-link">
            Dashboard
          </Link>
          {user ? (
            <button
              type="button"
              onClick={handleSignOut}
              className="nav-link nav-button"
            >
              Sign out
            </button>
          ) : (
            <Link to="/auth" className="nav-link nav-button">
              Sign in
            </Link>
          )}
        </nav>
      </div>
    </header>
  );
}

function Footer() {
  return (
    <footer className="footer">
      <div className="footer-inner">
        © {new Date().getFullYear()} ToolShare — tools, trailers &
        machinery marketplace (demo build)
      </div>
    </footer>
  );
}

// Simple banner cycling (using a single solid GIF for now)
const BANNER_GIFS = [
  "https://media4.giphy.com/media/v1.Y2lkPTc5MGI3NjExNmhmMDZ2aW1mYnk3bmtrbnN1Z2w3OGU3M2E3bmR1cWNmMmQ1YzE0MCZlcD12MV9pbnRlcm5hbF9naWZfYnlfaWQmY3Q9Zw/zVQbqAz0ypScS5jAly/giphy.gif",
  "https://media4.giphy.com/media/v1.Y2lkPTc5MGI3NjExNWx3eG54azJxdnppcXphMWFhZ3hyMTkyeTUwOWo2eW93czhwdW1kMyZlcD12MV9pbnRlcm5hbF9naWZfYnlfaWQmY3Q9Zw/74nO0uhV4VNPIqYeWe/giphy.gif",
  "https://media2.giphy.com/media/v1.Y2lkPTc5MGI3NjExbDhjM3JwbnZmcmxsNmRwYWN0Mjc3ZXJjejF2cjdqanBtem52a3dzeCZlcD12MV9pbnRlcm5hbF9naWZfYnlfaWQmY3Q9Zw/ZWgTcj3uyBohDoC7ic/giphy.gif"
];

function VideoBanner() {
  const [index, setIndex] = useState(0);

  useEffect(() => {
    const id = setInterval(() => {
      setIndex((prev) => (prev + 1) % BANNER_GIFS.length);
    }, 4000);
    return () => clearInterval(id);
  }, []);

  const currentSrc = BANNER_GIFS[index];

  return (
    <div className="banner">
      <div className="banner-overlay" />
      <img
        src={currentSrc}
        alt="Tools & equipment"
        className="banner-media"
      />
      <div className="banner-content">
        <h1 className="banner-title">
          Rent the gear that gets the job done.
        </h1>
        <p className="banner-subtitle">
          Tools, trailers, machinery and more from trusted people near you.
        </p>
        <div className="banner-actions">
          <Link to="/listings" className="btn-primary">
            Browse listings
          </Link>
          <Link to="/host" className="btn-secondary">
            List a tool
          </Link>
        </div>
      </div>
    </div>
  );
}

/* -------------------- Pages -------------------- */
/* HomePage */
function HomePage() {
  const [listings, setListings] = useState([]);

  useEffect(() => {
    fetchListingsFromSupabase().then((data) => setListings(data));
  }, []);

  const featured = listings.slice(0, 3);

  return (
    <div className="page">
      <VideoBanner />

      <section className="section">
        <h2 className="section-title">Popular near you</h2>
        {featured.length === 0 ? (
          <p>No listings yet.</p>
        ) : (
          <div className="listing-grid">
            {featured.map((listing) => (
              <ListingCard
                key={listing.id}
                listing={listing}
                onView={() => {}}
              />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

/* -------------------- Listings Page -------------------- */

function ListingsPage() {
  const [listings, setListings] = useState([]);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("All");
  const [brand, setBrand] = useState("All");
  const [minPrice, setMinPrice] = useState("");
  const [maxPrice, setMaxPrice] = useState("");
  const [filtersOpen, setFiltersOpen] = useState(true);

  // user's pseudo-location (Minneapolis default)
  const userLat = 44.9778;
  const userLng = -93.265;

  useEffect(() => {
    fetchListingsFromSupabase().then((data) => setListings(data));
  }, []);

  const filtered = useMemo(() => {
    return listings
      .map((l) => {
        const distance = haversineMiles(
          userLat,
          userLng,
          l.lat,
          l.lng
        );
        return { ...l, distance };
      })
      .filter((l) => {
        if (category !== "All" && l.category !== category) return false;
        if (brand !== "All" && l.brand !== brand) return false;
        if (query) {
          const combined = `${l.title} ${l.location} ${l.brand} ${l.description}`.toLowerCase();
          if (!combined.includes(query.toLowerCase())) {
            return false;
          }
        }
        if (minPrice && l.price_per_day < Number(minPrice)) return false;
        if (maxPrice && l.price_per_day > Number(maxPrice)) return false;
        return true;
      })
      .sort((a, b) => {
        if (a.distance == null) return 1;
        if (b.distance == null) return -1;
        return a.distance - b.distance;
      });
  }, [listings, query, category, brand, minPrice, maxPrice]);

  const navigate = useNavigate();

  function viewListing(listing) {
    navigate(`/listings/${listing.id}`);
  }

  return (
    <div className="page listings-page">
      <h2 className="page-title">Browse Listings</h2>

      <div className="listings-layout">
        {filtersOpen && (
          <aside className="filters-panel">
            <h3 className="filters-title">Filters</h3>

            {/* search inside panel */}
            <input
              type="text"
              className="filter-input"
              placeholder="Search…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />

            {/* category */}
            <select
              className="filter-select"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
            >
              <option value="All">All categories</option>
              <option>Tools</option>
              <option>Trailers</option>
              <option>Machinery</option>
              <option>Automotive</option>
              <option>Lawn & garden</option>
            </select>

            {/* brand */}
            <select
              className="filter-select"
              value={brand}
              onChange={(e) => setBrand(e.target.value)}
            >
              <option value="All">All brands</option>
              <option value="Milwaukee">Milwaukee</option>
              <option value="DeWalt">DeWalt</option>
              <option value="Makita">Makita</option>
              <option value="Craftsman">Craftsman</option>
              <option value="Husqvarna">Husqvarna</option>
              <option value="Stihl">Stihl</option>
              <option value="Kubota">Kubota</option>
              <option value="Bobcat">Bobcat</option>
              <option value="John Deere">John Deere</option>
              <option value="Case">Case</option>
              <option value="Other">Other / not listed</option>
            </select>

            {/* Price filters */}
            <div className="price-filters">
              <input
                type="number"
                className="filter-input"
                placeholder="Min price"
                value={minPrice}
                onChange={(e) => setMinPrice(e.target.value)}
              />
              <input
                type="number"
                className="filter-input"
                placeholder="Max price"
                value={maxPrice}
                onChange={(e) => setMaxPrice(e.target.value)}
              />
            </div>
          </aside>
        )}

        {/* MAIN LISTINGS COLUMN */}
        <section
          className={
            filtersOpen ? "listings-main" : "listings-main-full"
          }
        >
          {/* Floating search bar OVER listings only */}
          <div className="listings-top-search">
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search tools, trailers, machinery…"
            />
            <button
              className="btn-secondary btn-small"
              type="button"
              onClick={() => setFiltersOpen((x) => !x)}
            >
              {filtersOpen ? "Hide filters" : "Show filters"}
            </button>
          </div>

          <div className="listings-count">
            {filtered.length} results
          </div>

          <div className="listing-grid">
            {filtered.map((listing) => (
              <ListingCard
                key={listing.id}
                listing={listing}
                onView={viewListing}
              />
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}

/* -------------------- Listing Detail Page -------------------- */

function ListingDetailPage() {
  const { id } = useParams();
  const [listing, setListing] = useState(null);

  useEffect(() => {
    async function load() {
      const all = await fetchListingsFromSupabase();
      const found = all.find((l) => String(l.id) === String(id));
      setListing(found || null);
    }
    load();
  }, [id]);

  if (!listing) {
    return (
      <div className="page">
        <p>Loading listing…</p>
      </div>
    );
  }

  return (
    <div className="page detail-page">
      <div className="detail-layout">
        <div className="detail-main">
          <img
            src={listing.image_url}
            alt={listing.title}
            className="detail-main-image"
          />

          <h1 className="detail-title">{listing.title}</h1>
          <div className="detail-sub">
            {listing.location} • {listing.category}
            {listing.brand && <> • {listing.brand}</>}
          </div>
          <p className="detail-description">{listing.description}</p>
        </div>

        <aside className="detail-sidebar">
          <div className="detail-price">
            ${listing.price_per_day}/day
          </div>
          <div className="detail-rating">
            {listing.rating?.toFixed
              ? listing.rating.toFixed(1)
              : listing.rating}{" "}
            ★ • {listing.reviews} reviews
          </div>

          <div className="detail-actions">
            <button className="btn-primary">
              Request booking
            </button>
            <button className="btn-secondary">
              Contact host
            </button>
          </div>

          <div className="detail-note">
            Demo only. Real bookings & payments will be added in
            checkout phase.
          </div>
        </aside>
      </div>

      <section className="detail-bottom">
        <h3>Host & policies</h3>
        <p>
          Owner: {listing.owner_name} • Pickup preferred (delivery
          optional depending on listing).
        </p>
      </section>
    </div>
  );
}

/* -------------------- Full HostPage -------------------- */

function HostPage() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [step, setStep] = useState(1);

  const [title, setTitle] = useState("");
  const [category, setCategory] = useState("Tools");
  const [brand, setBrand] = useState("Milwaukee");
  const [location, setLocation] = useState("");
  const [locationLat, setLocationLat] = useState(null);
  const [locationLng, setLocationLng] = useState(null);
  const [price, setPrice] = useState("");
  const [deliveryAvailable, setDeliveryAvailable] = useState(false);
  const [deliveryFee, setDeliveryFee] = useState("");
  const [damageDepositRequired, setDamageDepositRequired] = useState(false);
  const [damageDepositAmount, setDamageDepositAmount] = useState("");
  const [description, setDescription] = useState("");
  const [photos, setPhotos] = useState([]); // up to 4 files

  function next() {
    setStep((s) => s + 1);
  }

  function back() {
    setStep((s) => s - 1);
  }

  function onPhotosChange(e) {
    const files = Array.from(e.target.files || []).slice(0, 4);
    setPhotos(files);
  }

  function handleLocationChange(e) {
    const value = e.target.value;
    setLocation(value);
    setLocationLat(null);
    setLocationLng(null);
  }

  const locationMatches =
    location.trim().length === 0
      ? []
      : LOCATION_SUGGESTIONS.filter((s) =>
          s.label.toLowerCase().includes(location.toLowerCase())
        );

  function selectLocationSuggestion(suggestion) {
    setLocation(suggestion.label);
    setLocationLat(suggestion.lat);
    setLocationLng(suggestion.lng);
  }

  // Upload photos to Supabase Storage and return public URLs
  async function uploadPhotosAndGetUrls() {
    const bucketName = "listing-images"; // must match your Supabase bucket name
    const urls = [];

    for (let i = 0; i < photos.length; i++) {
      const file = photos[i];
      const ext = file.name.split(".").pop() || "jpg";
      const ownerId = user?.id || "anon";
      const fileName = `${ownerId}-${Date.now()}-${i}.${ext}`;
      const filePath = `${ownerId}/${fileName}`;

      console.log("Uploading image to", bucketName, "path:", filePath);

      const { data: uploadData, error: uploadError } = await supabase.storage
        .from(bucketName)
        .upload(filePath, file, {
          upsert: false,
        });

      if (uploadError) {
        console.error("Error uploading image", uploadError);
        alert("Image upload failed: " + uploadError.message);
        throw uploadError;
      }

      console.log("Upload success:", uploadData);

      const { data: publicData } = supabase.storage
        .from(bucketName)
        .getPublicUrl(filePath);

      console.log("Public URL data:", publicData);

      if (publicData?.publicUrl) {
        urls.push(publicData.publicUrl);
      }
    }

    console.log("Final image URLs:", urls);
    return urls;
  }

  async function publish(e) {
    e.preventDefault();

    if (!photos.length) {
      alert("Please add at least one photo before publishing.");
      return;
    }

    if (!title || !price || !location) {
      alert("Please make sure you’ve set a title, price, and location.");
      return;
    }

    try {
      const imageUrls = await uploadPhotosAndGetUrls();
      console.log("Image URLs before insert:", imageUrls);
      const mainImageUrl = imageUrls[0] || null;

      const newListing = {
        title,
        price_per_day: Number(price),
        category,
        brand,
        location,
        lat: locationLat,
        lng: locationLng,
        owner_id: user?.id || null,
        owner_name: user?.email || "Host",
        description,
        available: true,
        rating: null,
        reviews: 0,
        image_url: mainImageUrl,
      };

      const { data, error } = await supabase
        .from("listings")
        .insert([newListing])
        .select();

      if (error) {
        console.error("Error inserting listing", error);
        alert(
          "Something went wrong saving your listing. Check the console for details."
        );
        return;
      }

      console.log("Inserted listing:", data);

      alert("Your listing has been created!");
      navigate("/listings");
    } catch (err) {
      console.error("Unexpected error inserting listing", err);
      alert("Something unexpected went wrong. Check the console for details.");
    }
  }

  return (
    <div className="page">
      <h2 className="page-title">List your equipment</h2>
      <div className="host-card">
        <div className="host-steps">
          <div className={`host-step ${step === 1 ? "host-step-active" : ""}`}>
            1. Basics
          </div>
          <div className={`host-step ${step === 2 ? "host-step-active" : ""}`}>
            2. Details
          </div>
          <div className={`host-step ${step === 3 ? "host-step-active" : ""}`}>
            3. Photos
          </div>
          <div className={`host-step ${step === 4 ? "host-step-active" : ""}`}>
            4. Pricing
          </div>
          <div className={`host-step ${step === 5 ? "host-step-active" : ""}`}>
            5. Publish
          </div>
        </div>

        {step === 1 && (
          <div>
            <h3>Basic information</h3>
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Equipment title"
            />

            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
            >
              <option>Tools</option>
              <option>Trailers</option>
              <option>Machinery</option>
              <option>Automotive</option>
              <option>Lawn & garden</option>
            </select>

            <select
              value={brand}
              onChange={(e) => setBrand(e.target.value)}
            >
              <option value="Milwaukee">Milwaukee</option>
              <option value="DeWalt">DeWalt</option>
              <option value="Makita">Makita</option>
              <option value="Craftsman">Craftsman</option>
              <option value="Husqvarna">Husqvarna</option>
              <option value="Stihl">Stihl</option>
              <option value="Kubota">Kubota</option>
              <option value="Bobcat">Bobcat</option>
              <option value="John Deere">John Deere</option>
              <option value="Case">Case</option>
              <option value="Other">Other / not listed</option>
            </select>

            <div className="location-autocomplete">
              <input
                value={location}
                onChange={handleLocationChange}
                placeholder="Location (start typing city or address)"
              />
              {locationMatches.length > 0 && (
                <ul className="location-suggestions">
                  {locationMatches.map((s) => (
                    <li
                      key={s.label}
                      onClick={() => selectLocationSuggestion(s)}
                    >
                      {s.label}
                    </li>
                  ))}
                </ul>
              )}
            </div>
            {location && (
              <p className="location-hint">
                {locationLat && locationLng
                  ? "Location pinned for distance calculation."
                  : "Pick from the dropdown to pin the location more accurately."}
              </p>
            )}

            <div className="host-actions">
              <button
                type="button"
                className="btn-secondary"
                onClick={() => navigate("/dashboard")}
              >
                Cancel
              </button>
              <button
                type="button"
                className="btn-primary"
                onClick={next}
              >
                Next
              </button>
            </div>
          </div>
        )}

        {step === 2 && (
          <div>
            <h3>Details & description</h3>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe the condition, included accessories, usage rules, etc."
            />
            <div className="host-actions">
              <button
                type="button"
                className="btn-secondary"
                onClick={back}
              >
                Back
              </button>
              <button
                type="button"
                className="btn-primary"
                onClick={next}
              >
                Next
              </button>
            </div>
          </div>
        )}

        {step === 3 && (
          <div>
            <h3>Photos</h3>
            <p className="host-helper">
              Add up to 4 photos. At least 1 is required to publish.
            </p>
            <input
              type="file"
              accept="image/*"
              multiple
              onChange={onPhotosChange}
            />
            {photos.length > 0 && (
              <ul className="host-photo-list">
                {photos.map((file, idx) => (
                  <li key={idx}>{file.name}</li>
                ))}
              </ul>
            )}
            <div className="host-actions">
              <button
                type="button"
                className="btn-secondary"
                onClick={back}
              >
                Back
              </button>
              <button
                type="button"
                className="btn-primary"
                onClick={next}
              >
                Next
              </button>
            </div>
          </div>
        )}

        {step === 4 && (
          <div>
            <h3>Pricing</h3>
            <input
              value={price}
              onChange={(e) => setPrice(e.target.value)}
              type="number"
              placeholder="Price per day (USD)"
            />

            <div style={{ marginBottom: "0.5rem", fontSize: "0.8rem" }}>
              <label>
                <input
                  type="checkbox"
                  checked={deliveryAvailable}
                  onChange={(e) =>
                    setDeliveryAvailable(e.target.checked)
                  }
                  style={{ marginRight: "0.35rem" }}
                />
                Delivery / pick-up available
              </label>
            </div>

            {deliveryAvailable && (
              <input
                value={deliveryFee}
                onChange={(e) => setDeliveryFee(e.target.value)}
                type="number"
                placeholder="Delivery fee (flat USD)"
              />
            )}

            <div
              style={{
                margin: "0.75rem 0 0.25rem",
                fontSize: "0.8rem",
              }}
            >
              <label>
                <input
                  type="checkbox"
                  checked={damageDepositRequired}
                  onChange={(e) =>
                    setDamageDepositRequired(e.target.checked)
                  }
                  style={{ marginRight: "0.35rem" }}
                />
                Required damage deposit
              </label>
            </div>

            {damageDepositRequired && (
              <input
                value={damageDepositAmount}
                onChange={(e) =>
                  setDamageDepositAmount(e.target.value)
                }
                type="number"
                placeholder="Damage deposit amount (USD)"
              />
            )}

            <div className="host-actions">
              <button
                type="button"
                className="btn-secondary"
                onClick={back}
              >
                Back
              </button>
              <button
                type="button"
                className="btn-primary"
                onClick={next}
              >
                Next
              </button>
            </div>
          </div>
        )}

        {step === 5 && (
          <form onSubmit={publish}>
            <h3>Review & publish</h3>
            <div className="host-summary">
              <p>
                <strong>Title:</strong> {title || "Not set"}
              </p>
              <p>
                <strong>Category:</strong> {category}
              </p>
              <p>
                <strong>Brand:</strong> {brand || "Not set"}
              </p>
              <p>
                <strong>Location:</strong> {location || "Not set"}
              </p>
              <p>
                <strong>Price/day:</strong>{" "}
                {price ? `$${price}` : "Not set"}
              </p>
              <p>
                <strong>Delivery:</strong>{" "}
                {deliveryAvailable
                  ? deliveryFee
                    ? `Available (fee $${deliveryFee})`
                    : "Available (fee not set)"
                  : "Not offered"}
              </p>
              <p>
                <strong>Damage deposit:</strong>{" "}
                {damageDepositRequired
                  ? damageDepositAmount
                    ? `$${damageDepositAmount} required`
                    : "Required (amount not set)"
                  : "Not required"}
              </p>
              <p>
                <strong>Photos:</strong> {photos.length} selected
              </p>
              <p className="host-summary-text">
                {description || "No description added yet."}
              </p>
            </div>
            <div className="host-actions">
              <button
                type="button"
                className="btn-secondary"
                onClick={back}
              >
                Back
              </button>
              <button type="submit" className="btn-primary">
                Publish
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}

/* -------------------- DashboardPage -------------------- */

function DashboardPage() {
  const { user, signOut } = useAuth();
  const navigate = useNavigate();
  const [myListings, setMyListings] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) return;

    async function load() {
      try {
        const { data, error } = await supabase
          .from("listings")
          .select("*")
          .eq("owner_id", user.id);

        if (error) {
          console.error("Error loading your listings", error);
          setMyListings([]);
        } else {
          setMyListings(data || []);
        }
      } catch (err) {
        console.error("Unexpected error loading your listings", err);
        setMyListings([]);
      } finally {
        setLoading(false);
      }
    }

    load();
  }, [user]);

  const totalActive = myListings.length;

  if (loading) {
    return (
      <div className="page">
        <h2 className="page-title">Dashboard</h2>
        <p>Loading your dashboard…</p>
      </div>
    );
  }

  const handleSignOut = async () => {
    await signOut();
    navigate("/auth");
  };

  return (
    <div className="page">
      <div className="page-header-row">
        <h2 className="page-title">Dashboard</h2>
        <div className="page-header-actions">
          <span className="page-header-user">
            {user?.email || "Signed in"}
          </span>
          <button
            className="btn-secondary btn-small"
            type="button"
            onClick={handleSignOut}
          >
            Sign out
          </button>
        </div>
      </div>

      <div className="dashboard-grid">
        <div className="stat-card">
          <div className="stat-label">Your active listings</div>
          <div className="stat-value">{totalActive}</div>
          <div className="stat-note">
            Tools, trailers & machinery you&apos;ve listed on ToolShare.
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-label">This month&apos;s earnings</div>
          <div className="stat-value">$1,240</div>
          <div className="stat-note">
            Placeholder for real earnings (Stripe) later.
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Pending requests</div>
          <div className="stat-value">3</div>
          <div className="stat-note">
            We&apos;ll wire this up to real bookings in a future step.
          </div>
        </div>
      </div>

      <div className="dashboard-lower">
        <div className="dashboard-listings">
          <div className="dashboard-listings-header">
            <h3>Your listings</h3>
            <Link className="btn-primary btn-small" to="/host">
              Add listing
            </Link>
          </div>
          <div className="dashboard-listings-body">
            {myListings.length === 0 ? (
              <p className="dashboard-empty">
                You don&apos;t have any listings yet. Click &quot;Add
                listing&quot; to create your first tool or trailer.
              </p>
            ) : (
              myListings.map((l) => (
                <div
                  key={l.id}
                  className="dashboard-listings-row"
                >
                  <div>
                    <div className="dashboard-listing-title">
                      {l.title}
                    </div>
                    <div className="dashboard-listing-sub">
                      {l.location} • {l.category}
                      {l.brand && <> • {l.brand}</>}
                    </div>
                  </div>
                  <div className="dashboard-listing-meta">
                    <div className="dashboard-listing-price">
                      ${l.price_per_day}/day
                    </div>
                    <div className="dashboard-listing-rating">
                      {(l.rating ?? 0).toFixed
                        ? (l.rating ?? 0).toFixed(1)
                        : l.rating ?? "—"}{" "}
                      ★ • {l.reviews ?? 0} reviews
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="dashboard-side">
          <div className="dashboard-box">
            <h3>Recent bookings</h3>
            <p className="inbox-note">
              This section is still using placeholder data. Once we
              add a bookings table, we&apos;ll show your real rentals
              here.
            </p>
          </div>

          <div className="dashboard-box">
            <h3>Inbox (demo)</h3>
            <p>
              <strong>Chris D:</strong> "Can I pick up the trailer the
              night before?"
            </p>
            <p>
              <strong>SiteWorks:</strong> "Need an operator for the
              mini-ex?"
            </p>
            <p className="inbox-note">
              Messaging is not live in this demo. In production, this
              would connect to your backend chat system.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

/* -------------------- AuthPage -------------------- */

function AuthPage() {
  const { user, signIn, signUp } = useAuth();
  const navigate = useNavigate();
  const [mode, setMode] = useState('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (user) {
      navigate('/dashboard');
    }
  }, [user, navigate]);

  async function handleSubmit(e) {
    e.preventDefault();
    setSubmitting(true);
    try {
      if (mode === 'signin') {
        await signIn(email, password);
        alert('Signed in successfully.');
      } else {
        await signUp(email, password);
        alert(
          'Account created. Check your email for a verification message.'
        );
      }
      navigate('/dashboard');
    } catch (err) {
      console.error('Auth error', err);
      alert(err.message || 'Auth error');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleResetPassword() {
    if (!email) {
      alert('Enter your email first, then click "Forgot password?".');
      return;
    }

    setSubmitting(true);
    try {
      // This builds something like "http://localhost:3000/reset-password"
      const redirectTo = `${window.location.origin}/reset-password`;

      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo,
      });

      if (error) {
        console.error('Reset password error', error);
        alert(error.message || 'Could not send reset email.');
        return;
      }

      alert(
        'If an account exists for that email, a reset link has been sent. Check your inbox.'
      );
    } catch (err) {
      console.error('Reset password unexpected error', err);
      alert('Something went wrong sending the reset email.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="page auth-page">
      <h2 className="page-title">
        {mode === 'signin'
          ? 'Sign in to ToolShare'
          : 'Create your ToolShare account'}
      </h2>

      <div className="auth-toggle">
        <button
          type="button"
          className={
            mode === 'signin' ? 'auth-toggle-btn active' : 'auth-toggle-btn'
          }
          onClick={() => setMode('signin')}
        >
          Sign in
        </button>
        <button
          type="button"
          className={
            mode === 'signup' ? 'auth-toggle-btn active' : 'auth-toggle-btn'
          }
          onClick={() => setMode('signup')}
        >
          Create account
        </button>
      </div>

      <form className="auth-form" onSubmit={handleSubmit}>
        <input
          type="email"
          placeholder="Email"
          autoComplete="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />

        <input
          type="password"
          placeholder="Password"
          autoComplete={
            mode === 'signin' ? 'current-password' : 'new-password'
          }
          required
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />

        {/* New: forgot password link */}
        {mode === 'signin' && (
          <button
            type="button"
            className="link-inline"
            style={{ textAlign: 'left' }}
            onClick={handleResetPassword}
            disabled={submitting}
          >
            Forgot password?
          </button>
        )}

        <button
          type="submit"
          className="btn-primary"
          disabled={submitting}
        >
          {submitting
            ? 'Working...'
            : mode === 'signin'
            ? 'Sign in'
            : 'Create account'}
        </button>

        <button
          type="button"
          className="btn-secondary"
          onClick={() => navigate('/')}
        >
          Continue as guest
        </button>

        <p className="auth-hint">
          This is a demo. In production, you&apos;d integrate password
          reset, email verification, and optional ID verification for
          hosts.
        </p>
      </form>
    </div>
  );
}
function ResetPasswordPage() {
  const navigate = useNavigate();
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function handleUpdate(e) {
    e.preventDefault();

    if (!password || password.length < 6) {
      alert('Please choose a password at least 6 characters long.');
      return;
    }

    if (password !== confirm) {
      alert('Passwords do not match.');
      return;
    }

    setSubmitting(true);
    try {
      const { error } = await supabase.auth.updateUser({
        password,
      });

      if (error) {
        console.error('Error updating password', error);
        alert(error.message || 'Could not update password.');
        return;
      }

      alert('Your password has been updated. You can now sign in.');
      navigate('/auth');
    } catch (err) {
      console.error('Unexpected error updating password', err);
      alert('Something unexpected went wrong updating your password.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="page auth-page">
      <h2 className="page-title">Set a new password</h2>
      <form className="auth-form" onSubmit={handleUpdate}>
        <input
          type="password"
          placeholder="New password"
          autoComplete="new-password"
          required
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
        <input
          type="password"
          placeholder="Confirm new password"
          autoComplete="new-password"
          required
          value={confirm}
          onChange={(e) => setConfirm(e.target.value)}
        />

        <button
          type="submit"
          className="btn-primary"
          disabled={submitting}
        >
          {submitting ? 'Saving...' : 'Update password'}
        </button>

        <button
          type="button"
          className="btn-secondary"
          onClick={() => navigate('/auth')}
        >
          Back to sign in
        </button>

        <p className="auth-hint">
          You reached this page from a secure link in your email. Once
          you set a new password, you can sign in as usual.
        </p>
      </form>
    </div>
  );
}
/* -------------------- App Wrapper & Routes -------------------- */

function App() {
  return (
    <AuthProvider>
      <Router>
        <div className="app-shell">
          <Header />
          <main className="app-main">
            <Routes>
              <Route path="/" element={<HomePage />} />
              <Route path="/listings" element={<ListingsPage />} />
              <Route path="/listings/:id" element={<ListingDetailPage />} />
              <Route
                path="/host"
                element={
                  <RequireAuth>
                    <HostPage />
                  </RequireAuth>
                }
              />
              <Route
                path="/dashboard"
                element={
                  <RequireAuth>
                    <DashboardPage />
                  </RequireAuth>
                }
              />
                <Route path="/auth" element={<AuthPage />} />
                <Route path="/reset-password" element={<ResetPasswordPage />} />

              <Route path="/auth" element={<AuthPage />} />
              <Route
                path="*"
                element={
                  <div className="page">
                    <h2 className="page-title">Page not found</h2>
                    <p>
                      The page you&apos;re looking for doesn&apos;t exist.{" "}
                      <Link to="/" className="link-inline">
                        Go home
                      </Link>
                      .
                    </p>
                  </div>
                }
              />
            </Routes>
          </main>
          <Footer />
        </div>
      </Router>
    </AuthProvider>
  );
}

export default App;