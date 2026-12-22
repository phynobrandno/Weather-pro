
import {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";

import {
  RefreshCw,
  Globe2,
  LoaderCircle,
  CloudSun,
  X,
  MapPin,
  LocateFixed,
  Search,
  Thermometer,
  Star,
  Moon,
  Sun,
  CloudRain,
  Umbrella,
  GitCompareArrows,
} from "lucide-react";

import Header from "./components/Header";
import CurrentWeather from "./components/CurrentWeather";
import WeatherDetails from "./components/WeatherDetails";

import "./App.css";

const Forecast = lazy(() => import("./components/Forecast"));
const DayForecastPage = lazy(() => import("./components/DayForecastPage"));

// =====================================================
// API CONFIGURATION
// =====================================================

// Open-Meteo location search
const GEOCODING_API =
  "https://geocoding-api.open-meteo.com/v1/search";

// Vercel serverless Photon API
// IMPORTANT: Do not call photon.komoot.io directly here.
const PHOTON_API = "/api/photon";

// Weather information
const WEATHER_API =
  "https://api.open-meteo.com/v1/forecast";

// Reverse geocoding for GPS location
const REVERSE_GEOCODING_API =
  "https://api.bigdatacloud.net/data/reverse-geocode-client";



const FAVORITES_KEY = "weather-pro-favorite-cities";
const THEME_KEY = "weather-pro-dark-mode";
const CACHE_KEY = "weather-pro-last-weather";
const UNIT_KEY = "weather-pro-temperature-unit";
const COMPARISON_CACHE_KEY = "weather-pro-comparison";

function readTemperatureUnit() {
  const savedUnit = localStorage.getItem(UNIT_KEY);
  return savedUnit === "F" ? "F" : "C";
}

function readCachedWeather() {
  try {
    const cached = JSON.parse(localStorage.getItem(CACHE_KEY) || "null");
    return cached?.weather && cached?.location ? cached : null;
  } catch (error) {
    console.warn("Unable to restore cached weather:", error);
    return null;
  }
}

function readCachedComparison() {
  try {
    const cached = JSON.parse(
      localStorage.getItem(COMPARISON_CACHE_KEY) || "null"
    );
    const locations = Array.isArray(cached?.locations)
      ? cached.locations
      : [];
    const validLocations = locations.filter((place) =>
      place &&
      typeof place.name === "string" &&
      Number.isFinite(Number(place.latitude)) &&
      Number.isFinite(Number(place.longitude))
    ).map((place) => ({
      ...place,
      latitude: Number(place.latitude),
      longitude: Number(place.longitude),
    }));
    const weather = Array.isArray(cached?.weather) &&
      cached.weather.length === 2 &&
      validLocations.length === 2 &&
      cached.weather.every((entry, index) =>
        entry?.place &&
        entry.weather?.current &&
        entry.weather?.daily &&
        Number(entry.place.latitude) === validLocations[index].latitude &&
        Number(entry.place.longitude) === validLocations[index].longitude
      )
      ? cached.weather
      : [];

    return {
      locations: validLocations.slice(0, 2),
      weather,
    };
  } catch (error) {
    console.warn("Unable to restore comparison data:", error);
    return { locations: [], weather: [] };
  }
}

function weatherDescription(code, isDay = 1) {
  if (code === 0) return isDay ? "Clear sky" : "Clear night";
  if ([1, 2].includes(code)) return "Mainly clear";
  if (code === 3) return "Overcast";
  if ([45, 48].includes(code)) return "Fog";
  if ([51, 53, 55, 56, 57].includes(code)) return "Drizzle";
  if ([61, 63, 65, 66, 67, 80, 81, 82].includes(code)) return "Rain";
  if ([71, 73, 75, 77, 85, 86].includes(code)) return "Snow";
  if ([95, 96, 99].includes(code)) return "Thunderstorm";
  return "Variable conditions";
}

function weatherIcon(code, isDay = 1) {
  if ([51,53,55,56,57,61,63,65,66,67,80,81,82,95,96,99].includes(code)) return "🌧️";
  if ([71,73,75,77,85,86].includes(code)) return "❄️";
  if ([45,48].includes(code)) return "🌫️";
  if ([2,3].includes(code)) return "⛅";
  return isDay ? "☀️" : "🌙";
}

function App() {

  // =====================================================
  // MAIN WEATHER INFORMATION
  // =====================================================

  const [cachedWeather] = useState(readCachedWeather);
  const [weather, setWeather] = useState(() => cachedWeather?.weather ?? null);
  const [location, setLocation] = useState(() => cachedWeather?.location ?? null);

  // =====================================================
  // SEARCH STATES
  // =====================================================

  const [city, setCity] = useState("");
  const [results, setResults] = useState([]);

  // =====================================================
  // LOADING STATES
  // =====================================================

  const [loading, setLoading] = useState(false);
  const [searching, setSearching] = useState(false);
  const [locating, setLocating] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  // =====================================================
  // OTHER STATES
  // =====================================================

  const [error, setError] = useState("");
  const [lastUpdated, setLastUpdated] = useState(() =>
    cachedWeather?.savedAt ? new Date(cachedWeather.savedAt) : null
  );
  const [hasSearched, setHasSearched] = useState(() =>
    Boolean(cachedWeather?.weather && cachedWeather?.location)
  );
  const [selectedDate, setSelectedDate] = useState(null);

  // Temperature unit
  const [unit, setUnit] = useState(readTemperatureUnit);

  // Hourly forecast controls: switch between the first and following 12 hours.
  const [showFollowingHours, setShowFollowingHours] = useState(false);
  const [showRainChart, setShowRainChart] = useState(false);
  // Load saved favorite cities from this browser when the app starts.
  const [favorites, setFavorites] = useState(() => {
    try {
      const savedFavorites = JSON.parse(
        localStorage.getItem(FAVORITES_KEY) || "[]"
      );

      if (!Array.isArray(savedFavorites)) return [];

      // Ignore damaged or incomplete entries so they cannot break the app.
      return savedFavorites.filter((place) =>
        place &&
        typeof place.name === "string" &&
        place.name.trim() !== "" &&
        Number.isFinite(Number(place.latitude)) &&
        Number.isFinite(Number(place.longitude))
      ).map((place) => ({
        ...place,
        latitude: Number(place.latitude),
        longitude: Number(place.longitude),
      }));
    } catch (error) {
      console.warn("Unable to load favorite cities:", error);
      return [];
    }
  });
  const [darkMode, setDarkMode] = useState(() => localStorage.getItem(THEME_KEY) === "true");
  const [offline, setOffline] = useState(!navigator.onLine);
  const [cachedComparison] = useState(readCachedComparison);
  const [compareWeather, setCompareWeather] = useState(() => cachedComparison.weather);
  const [compareLocations, setCompareLocations] = useState(() => cachedComparison.locations);
  const [compareCity, setCompareCity] = useState("");
  const [compareResults, setCompareResults] = useState([]);
  const [comparing, setComparing] = useState(false);
  const searchTimer = useRef(null);
  const searchSequence = useRef(0);

  // =====================================================
  // FETCH WEATHER INFORMATION
  // =====================================================

  const fetchWeather = useCallback(
    async (latitude, longitude, place) => {

      try {

        setError("");

        const params = new URLSearchParams({

          latitude: latitude,
          longitude: longitude,

          current: [
            "temperature_2m",
            "relative_humidity_2m",
            "apparent_temperature",
            "is_day",
            "precipitation",
            "weather_code",
            "wind_speed_10m",
            "surface_pressure",
          ].join(","),

          daily: [
            "weather_code",
            "temperature_2m_max",
            "temperature_2m_min",
            "sunrise",
            "sunset",
            "uv_index_max",
            "precipitation_probability_max",
          ].join(","),

          hourly: [
            "temperature_2m",
            "relative_humidity_2m",
            "apparent_temperature",
            "precipitation_probability",
            "precipitation",
            "rain",
            "showers",
            "snowfall",
            "weather_code",
            "cloud_cover",
            "wind_speed_10m",
            "wind_direction_10m",
            "uv_index",
            "is_day",
          ].join(","),

          forecast_days: "7",
          timezone: "auto",
          wind_speed_unit: "kmh",

        });

        const response = await fetch(
          `${WEATHER_API}?${params.toString()}`
        );

        if (!response.ok) {
          throw new Error(
            "Unable to retrieve weather information."
          );
        }

        const data = await response.json();

        if (!data.current || !data.daily) {
          throw new Error(
            "Weather information is unavailable for this location."
          );
        }

        setWeather(data);
        setLocation(place);
        setLastUpdated(new Date());
        setHasSearched(true);
        setSelectedDate(null);
        try {
          localStorage.setItem(CACHE_KEY, JSON.stringify({
            weather: data, location: place, savedAt: new Date().toISOString()
          }));
        } catch (cacheError) {
          console.warn("Unable to cache weather data:", cacheError);
        }

        return data;

      } catch (err) {

        console.error("Weather error:", err);

        // If a live request fails, fall back to the last successful response.
        try {
          const cached = JSON.parse(localStorage.getItem(CACHE_KEY) || "null");
          if (cached?.weather && cached?.location) {
            setWeather(cached.weather);
            setLocation(cached.location);
            setLastUpdated(cached.savedAt ? new Date(cached.savedAt) : null);
            setHasSearched(true);
            setError("Connection unavailable — showing your last saved weather data.");
            return cached.weather;
          }
        } catch (cacheError) {
          console.warn("Unable to read cached weather:", cacheError);
        }

        setError(
          err.message ||
          "Something went wrong while getting the weather."
        );

        return null;
      }

    },
    []
  );


  // =====================================================
  // WORLDWIDE LOCATION SEARCH
  // OPEN-METEO + PHOTON THROUGH VERCEL API
  // =====================================================

  const searchLocations = useCallback(
    async (searchTerm, target = "main") => {

      const term = searchTerm?.trim();
      const updateResults = target === "compare" ? setCompareResults : setResults;

      if (!term || term.length < 2) {
        updateResults([]);
        return;
      }

      try {

        setSearching(true);
        setError("");

        // Open-Meteo search parameters
        const openMeteoParams = new URLSearchParams({
          name: term,
          count: "20",
          language: "en",
          format: "json",
        });

        // Photon search parameters
        const photonParams = new URLSearchParams({
          q: term,
        });

        // =================================================
        // SEARCH BOTH SERVICES
        // =================================================

        // IMPORTANT:
        // Photon is now accessed through our Vercel backend.
        // This avoids the browser-to-Photon CORS problem.

        const [openMeteoResult, photonResult] =
          await Promise.allSettled([

            // Open-Meteo
            fetch(
              `${GEOCODING_API}?${openMeteoParams.toString()}`
            ).then(async (response) => {

              if (!response.ok) {
                throw new Error(
                  "Open-Meteo location search failed."
                );
              }

              return response.json();

            }),

            // Photon through Vercel serverless API
            fetch(
              `${PHOTON_API}?${photonParams.toString()}`
            ).then(async (response) => {

              if (!response.ok) {
                throw new Error(
                  "OpenStreetMap location search failed."
                );
              }

              return response.json();

            }),

          ]);


        // =================================================
        // PROCESS OPEN-METEO RESULTS
        // =================================================

        const openMeteoPlaces =
          openMeteoResult.status === "fulfilled"
            ? (openMeteoResult.value.results || []).map(
                (place) => ({

                  ...place,

                  source: "Open-Meteo",

                  featureType:
                    place.featureType ||
                    place.feature_code ||
                    "",

                  admin2: place.admin2 || "",

                })
              )
            : [];


        // =================================================
        // PROCESS PHOTON RESULTS
        // =================================================

        const photonPlaces =
          photonResult.status === "fulfilled"
            ? (photonResult.value.features || [])

                .map((feature) => {

                  const properties =
                    feature.properties || {};

                  const coordinates =
                    feature.geometry?.coordinates || [];

                  // Photon coordinates:
                  // [longitude, latitude]

                  const latitude = Number(coordinates[1]);
                  const longitude = Number(coordinates[0]);

                  if (
                    !Number.isFinite(latitude) ||
                    !Number.isFinite(longitude)
                  ) {
                    return null;
                  }

                  return {

                    id: `photon-${
                      properties.osm_type || "place"
                    }-${
                      properties.osm_id ||
                      properties.name ||
                      latitude
                    }`,

                    name:
                      properties.name ||
                      properties.city ||
                      properties.county ||
                      properties.state ||
                      properties.country ||
                      "Unknown location",

                    admin1:
                      properties.state ||
                      properties.region ||
                      "",

                    admin2:
                      properties.county ||
                      properties.state_district ||
                      properties.city_district ||
                      "",

                    country:
                      properties.country || "",

                    latitude,
                    longitude,

                    featureType:
                      properties.type ||
                      properties.osm_value ||
                      properties.osm_key ||
                      "place",

                    source: "OpenStreetMap",

                  };

                })

                .filter(Boolean)

            : [];


        // =================================================
        // COMBINE BOTH PROVIDERS
        // =================================================

        const combinedPlaces = [
          ...photonPlaces,
          ...openMeteoPlaces,
        ];

        const uniquePlaces = [];
        const seenPlaces = new Set();

        combinedPlaces.forEach((place) => {

          const latitude = Number(place.latitude);
          const longitude = Number(place.longitude);

          if (
            !Number.isFinite(latitude) ||
            !Number.isFinite(longitude)
          ) {
            return;
          }

          const key = [

            place.name?.toLowerCase().trim(),

            place.country?.toLowerCase().trim(),

            latitude.toFixed(2),

            longitude.toFixed(2),

          ].join("|");

          if (!seenPlaces.has(key)) {

            seenPlaces.add(key);

            uniquePlaces.push(place);

          }

        });


        // =================================================
        // SORT SEARCH RESULTS
        // =================================================

        uniquePlaces.sort((a, b) => {

          const aName =
            (a.name || "").toLowerCase();

          const bName =
            (b.name || "").toLowerCase();

          const search = term.toLowerCase();

          const aRank =
            aName === search
              ? 0
              : aName.startsWith(search)
                ? 1
                : 2;

          const bRank =
            bName === search
              ? 0
              : bName.startsWith(search)
                ? 1
                : 2;

          return aRank - bRank;

        });


        // Display results
        updateResults(uniquePlaces);


        // =================================================
        // HANDLE EMPTY RESULTS
        // =================================================

        if (uniquePlaces.length === 0) {

          if (
            openMeteoResult.status === "rejected" &&
            photonResult.status === "rejected"
          ) {

            throw new Error(
              "Both location search services are currently unavailable."
            );

          }

          setError(
            "No matching location found. Check the spelling and try again."
          );

        }

      } catch (err) {

        console.error("Location search error:", err);

        updateResults([]);

        setError(
          err.message ||
          "Unable to search for this location. Please try again."
        );

      } finally {

        setSearching(false);

      }

    },
    []
  );


  // =====================================================
  // SELECT LOCATION
  // =====================================================

  const selectLocation = useCallback(
    async (place) => {

      if (!place) return;

      setLoading(true);
      setError("");
      setResults([]);
      setCity("");

      const selectedPlace = {

        name:
          place.name || "Unknown location",

        admin1:
          place.admin1 || "",

        admin2:
          place.admin2 || "",

        country:
          place.country || "",

        latitude:
          Number(place.latitude),

        longitude:
          Number(place.longitude),

        featureType:
          place.featureType || "",

        source:
          place.source || "",

        isGPS: false,

      };


      if (
        !Number.isFinite(selectedPlace.latitude) ||
        !Number.isFinite(selectedPlace.longitude)
      ) {

        setError(
          "The selected location does not have valid coordinates."
        );

        setLoading(false);

        return;
      }


      await fetchWeather(
        selectedPlace.latitude,
        selectedPlace.longitude,
        selectedPlace
      );

      setLoading(false);

    },
    [fetchWeather]
  );


  // =====================================================
  // SELECT LOCATIONS FOR WEATHER COMPARISON
  // =====================================================

  const selectComparisonLocation = useCallback((place) => {
    if (!place) return;

    const selectedPlace = {
      name: place.name || "Unknown location",
      admin1: place.admin1 || "",
      admin2: place.admin2 || "",
      country: place.country || "",
      latitude: Number(place.latitude),
      longitude: Number(place.longitude),
      featureType: place.featureType || "",
      source: place.source || "",
      isGPS: false,
    };

    if (
      !Number.isFinite(selectedPlace.latitude) ||
      !Number.isFinite(selectedPlace.longitude)
    ) {
      setError("The selected comparison location does not have valid coordinates.");
      return;
    }

    if (compareLocations.some((item) =>
      Number(item.latitude) === selectedPlace.latitude &&
      Number(item.longitude) === selectedPlace.longitude
    )) {
      setError("Please select two different locations to compare.");
      return;
    }

    if (compareLocations.length >= 2) {
      setError("Remove one selected location before choosing another.");
      return;
    }

    setCompareLocations((current) => [...current, selectedPlace]);

    setCompareCity("");
    setCompareResults([]);
    setCompareWeather([]);
    setError("");
  }, [compareLocations]);

  const handleComparisonSearch = useCallback(async (event) => {
    event.preventDefault();
    if (compareCity.trim().length < 2) {
      setError("Enter at least two characters to search for a comparison location.");
      return;
    }
    await searchLocations(compareCity, "compare");
  }, [compareCity, searchLocations]);


  // =====================================================
  // HANDLE SEARCH BUTTON AND ENTER KEY
  // =====================================================

  const handleSearch = useCallback(
    async (event) => {

      if (event) {
        event.preventDefault();
      }

      const searchTerm = city.trim();

      if (!searchTerm) {

        setError(
          "Please enter a city, town, village or location."
        );

        return;
      }

      setError("");
      setResults([]);

      await searchLocations(searchTerm);

    },
    [city, searchLocations]
  );


  // =====================================================
  // DETECT CURRENT GPS LOCATION
  // =====================================================

  const detectLocation = useCallback(() => {

    if (!navigator.geolocation) {

      setError(
        "Your browser does not support location detection."
      );

      return;
    }

    setLocating(true);
    setError("");

    navigator.geolocation.getCurrentPosition(

      async (position) => {

        const latitude =
          position.coords.latitude;

        const longitude =
          position.coords.longitude;

        try {

          let place = {

            name: "Your Current Location",

            admin1: "",

            country: "",

            latitude,

            longitude,

            isGPS: true,

          };


          // =================================================
          // REVERSE GEOCODING
          // =================================================

          try {

            const reverseParams = new URLSearchParams({

              latitude: latitude,

              longitude: longitude,

              localityLanguage: "en",

            });

            const reverseResponse = await fetch(
              `${REVERSE_GEOCODING_API}?${reverseParams.toString()}`
            );

            if (reverseResponse.ok) {

              const reverseData =
                await reverseResponse.json();

              place = {

                name:
                  reverseData.city ||
                  reverseData.locality ||
                  reverseData.principalSubdivision ||
                  "Your Current Location",

                admin1:
                  reverseData.principalSubdivision || "",

                country:
                  reverseData.countryName || "",

                latitude,

                longitude,

                isGPS: true,

              };

            }

          } catch (reverseError) {

            console.warn(
              "Reverse geocoding unavailable:",
              reverseError
            );

          }


          setCity("");
          setResults([]);
          if (!weather) {
            setLoading(true);
          }

          await fetchWeather(
            latitude,
            longitude,
            place
          );

        } catch (err) {

          console.error(
            "Location detection error:",
            err
          );

          setError(
            "Unable to get weather for your current location."
          );

        } finally {

          setLoading(false);
          setLocating(false);

        }

      },


      // GPS ERROR HANDLING
      (geoError) => {

        setLocating(false);

        switch (geoError.code) {

          case geoError.PERMISSION_DENIED:

            setError(
              "Location permission was denied. Please allow location access in your browser settings."
            );

            break;


          case geoError.POSITION_UNAVAILABLE:

            setError(
              "Your current location is unavailable. Please try again."
            );

            break;


          case geoError.TIMEOUT:

            setError(
              "Location detection timed out. Please try again."
            );

            break;


          default:

            setError(
              "Unable to detect your current location."
            );

        }

      },


      {
        enableHighAccuracy: false,
        timeout: 10000,
        maximumAge: 300000,
      }

    );

  }, [fetchWeather, weather]);


  // =====================================================
  // PERSIST FAVORITES, THEME, AND NETWORK STATUS
  // =====================================================

  // Save favorites whenever the list changes. This survives page refreshes.
  useEffect(() => {
    try {
      localStorage.setItem(FAVORITES_KEY, JSON.stringify(favorites));
    } catch (error) {
      console.warn("Unable to save favorite cities:", error);
    }
  }, [favorites]);

  useEffect(() => {
    localStorage.setItem(THEME_KEY, String(darkMode));
  }, [darkMode]);

  useEffect(() => {
    localStorage.setItem(UNIT_KEY, unit);
  }, [unit]);

  useEffect(() => {
    try {
      localStorage.setItem(COMPARISON_CACHE_KEY, JSON.stringify({
        locations: compareLocations,
        weather: compareWeather,
      }));
    } catch (error) {
      console.warn("Unable to save comparison data:", error);
    }
  }, [compareLocations, compareWeather]);

  useEffect(() => {
    const online = () => setOffline(false);
    const offlineNow = () => setOffline(true);
    window.addEventListener("online", online);
    window.addEventListener("offline", offlineNow);
    return () => {
      window.removeEventListener("online", online);
      window.removeEventListener("offline", offlineNow);
    };
  }, []);

  // Debounced autocomplete. Existing Enter/Search submission remains available.
  useEffect(() => {
    const term = city.trim();
    if (searchTimer.current) clearTimeout(searchTimer.current);
    if (term.length < 2) {
      setResults([]);
      return undefined;
    }
    const sequence = ++searchSequence.current;
    searchTimer.current = setTimeout(async () => {
      await searchLocations(term);
      if (sequence !== searchSequence.current) return;
    }, 450);
    return () => {
      if (searchTimer.current) clearTimeout(searchTimer.current);
    };
  }, [city, searchLocations]);

  // Add or remove a city from the saved favorites list.
  const toggleFavorite = useCallback((place) => {
    if (!place) return;

    const latitude = Number(place.latitude);
    const longitude = Number(place.longitude);

    if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) {
      return;
    }

    const favoriteCity = {
      name: place.name || "Unknown location",
      admin1: place.admin1 || "",
      admin2: place.admin2 || "",
      country: place.country || "",
      latitude,
      longitude,
      isGPS: false,
    };

    const favoriteKey = `${favoriteCity.name}|${latitude}|${longitude}`;

    setFavorites((current) => {
      const alreadySaved = current.some((item) =>
        `${item.name}|${Number(item.latitude)}|${Number(item.longitude)}` === favoriteKey
      );

      if (alreadySaved) {
        return current.filter((item) =>
          `${item.name}|${Number(item.latitude)}|${Number(item.longitude)}` !== favoriteKey
        );
      }

      return [...current, favoriteCity];
    });
  }, []);

  const isFavorite = location && favorites.some((item) =>
    item.name === location.name &&
    Number(item.latitude) === Number(location.latitude) &&
    Number(item.longitude) === Number(location.longitude)
  );

  const loadComparison = useCallback(async () => {
    if (compareLocations.length !== 2) {
      setError("Search for and select two different locations before comparing.");
      return;
    }

    setComparing(true);
    setError("");

    try {
      const data = await Promise.all(compareLocations.map(async (place) => {
        const params = new URLSearchParams({
          latitude: String(place.latitude),
          longitude: String(place.longitude),
          current: "temperature_2m,apparent_temperature,weather_code,wind_speed_10m,is_day",
          daily: "temperature_2m_max,temperature_2m_min,precipitation_probability_max,weather_code",
          timezone: "auto",
          forecast_days: "1",
          wind_speed_unit: "kmh",
        });

        const response = await fetch(`${WEATHER_API}?${params.toString()}`);
        if (!response.ok) {
          throw new Error(`Unable to retrieve comparison weather for ${place.name}.`);
        }

        return { place, weather: await response.json() };
      }));

      setCompareWeather(data);
    } catch (err) {
      setError(err.message || "City comparison failed. Please try again.");
    } finally {
      setComparing(false);
    }
  }, [compareLocations]);

  // =====================================================
  // REFRESH WEATHER
  // =====================================================

  const handleRefresh = useCallback(
    async () => {

      if (!location) return;

      setRefreshing(true);

      await fetchWeather(
        location.latitude,
        location.longitude,
        location
      );

      setRefreshing(false);

    },
    [location, fetchWeather]
  );


  // =====================================================
  // AUTOMATIC WEATHER REFRESH EVERY FIVE MINUTES
  // =====================================================

  useEffect(() => {

    if (!location) return;

    const interval = setInterval(() => {

      fetchWeather(
        location.latitude,
        location.longitude,
        location
      );

    }, 5 * 60 * 1000);

    return () => clearInterval(interval);

  }, [location, fetchWeather]);


  // =====================================================
  // CLEAR SEARCH FIELD
  // =====================================================

  const clearSearch = () => {

    setCity("");
    setResults([]);
    setError("");

  };


  // =====================================================
  // OPEN DAILY FORECAST
  // =====================================================

  const openDayForecast = (date) => {

    setSelectedDate(date);

    window.scrollTo({
      top: 0,
      behavior: "smooth",
    });

  };


  // =====================================================
  // RETURN TO WEATHER DASHBOARD
  // =====================================================

  const returnToDashboard = () => {

    setSelectedDate(null);

    window.scrollTo({
      top: 0,
      behavior: "smooth",
    });

  };


  // =====================================================
  // DISPLAY LOCATION NAME
  // =====================================================

  const locationName = location
    ? [

        location.name,

        location.admin2 &&
        location.admin2 !== location.name
          ? location.admin2
          : "",

        location.admin1 &&
        location.admin1 !== location.name &&
        location.admin1 !== location.admin2
          ? location.admin1
          : "",

        location.country,

      ]
        .filter(Boolean)
        .join(", ")

    : "";


  // =====================================================
  // APPLICATION UI
  // =====================================================

  return (

    <div
      className={`weather-page ${darkMode ? "weather-dark-mode" : ""}`}
      style={{
        transition: "background 300ms ease, color 300ms ease",
      }}
    >


      {/* HEADER */}

      <Header
        onLocate={detectLocation}
        locating={locating}
      />
      <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, maxWidth: 1320, width: "94%", margin: "8px auto" }}>
        <button type="button" onClick={() => setDarkMode((value) => !value)}
          aria-pressed={darkMode}
          style={{ border: "1px solid currentColor", borderRadius: 999, padding: "8px 13px", cursor: "pointer", background: "rgba(255,255,255,.18)", color: "inherit" }}>
          {darkMode ? <Sun size={16} /> : <Moon size={16} />} {darkMode ? "Light mode" : "Dark mode"}
        </button>
      </div>


      <main className="weather-container">
        {offline && (
          <div role="status" style={{ margin: "12px 0", padding: "12px 16px", borderRadius: 12, background: "rgba(245,158,11,.16)", border: "1px solid rgba(245,158,11,.45)" }}>
            You are offline — showing the last saved weather data when available.
          </div>
        )}

        {/* =================================================
            DAILY FORECAST PAGE
        ================================================= */}

        {selectedDate && weather && !loading ? (

          <Suspense fallback={<p role="status">Loading daily forecast…</p>}>
            <DayForecastPage
              weather={weather}
              location={location}
              selectedDate={selectedDate}
              onBack={returnToDashboard}
              unit={unit}
            />
          </Suspense>

        ) : (

          <>


            {/* =================================================
                SEARCH SECTION
            ================================================= */}

            <section
              className="weather-comparison-section"
              style={{
                maxWidth: 1320,
                width: "94%",
                margin: "0 auto 22px",
                padding: "22px",
                borderRadius: 20,
                border: "1px solid rgba(120,140,160,.3)",
                background: "rgba(255,255,255,.18)",
                color: "inherit",
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 8 }}>
                <GitCompareArrows size={22} />
                <h2 style={{ margin: 0 }}>Compare Weather</h2>
              </div>
              <p style={{ margin: "0 0 18px", opacity: .82 }}>
                Search anywhere in the world, select two locations, and compare their current weather.
              </p>

              <form onSubmit={handleComparisonSearch} style={{ display: "flex", gap: 10, flexWrap: "wrap", marginBottom: 14 }}>
                <div style={{
                  flex: "1 1 260px", minWidth: 0, display: "flex", alignItems: "center",
                  gap: 10, padding: "0 13px", minHeight: 48, borderRadius: 12,
                  border: "1px solid rgba(120,140,160,.4)", background: "rgba(255,255,255,.82)", color: "#172033",
                }}>
                  <Search size={18} />
                  <input
                    type="text"
                    value={compareCity}
                    onChange={(event) => {
                      setCompareCity(event.target.value);
                      setCompareResults([]);
                      setError("");
                    }}
                    placeholder="Search a city, town, village or location..."
                    aria-label="Search a location to compare"
                    style={{ flex: 1, minWidth: 0, border: 0, outline: 0, background: "transparent", color: "#172033", padding: "13px 0" }}
                  />
                  {compareCity && (
                    <button type="button" onClick={() => { setCompareCity(""); setCompareResults([]); }}
                      aria-label="Clear comparison search"
                      style={{ border: 0, background: "transparent", cursor: "pointer", color: "#172033" }}>
                      <X size={17} />
                    </button>
                  )}
                </div>
                <button type="submit" className="weather-search-button" disabled={searching || compareCity.trim().length < 2}>
                  {searching ? <LoaderCircle className="spin" size={18} /> : <Search size={18} />}
                  Search location
                </button>
              </form>

              {compareResults.length > 0 && (
                <div className="location-results" style={{ position: "relative", marginBottom: 16 }}>
                  <div className="location-results-heading">
                    <span>Choose a location for comparison</span>
                    <button type="button" onClick={() => setCompareResults([])} aria-label="Close comparison results"><X size={17} /></button>
                  </div>
                  {compareResults.map((place) => (
                    <button type="button" className="location-result-item"
                      key={`${place.id || `${place.name}-${place.country}`}-${place.latitude}-${place.longitude}`}
                      onClick={() => selectComparisonLocation(place)}>
                      <MapPin size={19} />
                      <span>
                        <strong>{place.name}</strong>
                        <small>{[place.admin2, place.admin1, place.country, place.featureType?.replaceAll("_", " ")]
                          .filter((value, index, values) => value && values.indexOf(value) === index).join(", ")}</small>
                      </span>
                    </button>
                  ))}
                </div>
              )}

              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 240px), 1fr))", gap: 12, marginBottom: 16 }}>
                {[0, 1].map((index) => {
                  const place = compareLocations[index];
                  return (
                    <div key={index} style={{ minHeight: 86, padding: 14, borderRadius: 14,
                      border: "1px dashed rgba(120,140,160,.55)", background: "rgba(255,255,255,.12)" }}>
                      <div style={{ fontSize: 12, fontWeight: 700, opacity: .72, marginBottom: 7 }}>LOCATION {index + 1}</div>
                      {place ? (
                        <>
                          <strong style={{ display: "block" }}>{place.name}</strong>
                          <small style={{ display: "block", opacity: .78, marginTop: 4 }}>
                            {[place.admin2, place.admin1, place.country].filter(Boolean).join(", ")}
                          </small>
                          <button type="button"
                            onClick={() => { setCompareLocations((current) => current.filter((_, itemIndex) => itemIndex !== index)); setCompareWeather([]); }}
                            style={{ marginTop: 8, border: 0, padding: 0, background: "transparent", color: "inherit", cursor: "pointer", textDecoration: "underline" }}>
                            Remove location
                          </button>
                        </>
                      ) : <span style={{ opacity: .72 }}>Search and select a location</span>}
                    </div>
                  );
                })}
              </div>

              <button type="button" onClick={loadComparison} disabled={comparing || compareLocations.length !== 2}
                style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", gap: 8,
                  border: 0, borderRadius: 12, padding: "12px 18px",
                  background: compareLocations.length === 2 ? "#1769aa" : "rgba(120,140,160,.35)",
                  color: "#fff", fontWeight: 700, cursor: compareLocations.length === 2 ? "pointer" : "not-allowed" }}>
                {comparing ? <LoaderCircle className="spin" size={18} /> : <GitCompareArrows size={18} />}
                {comparing ? "Comparing weather..." : "Compare Weather"}
              </button>

              {compareWeather.length === 2 && (
                <div className="weather-comparison-results">
                  {compareWeather.map(({ place, weather: item }) => {
                    const temp = item.current.temperature_2m;
                    const feelsLike = item.current.apparent_temperature;
                    const displayTemp = unit === "F" ? (temp * 9) / 5 + 32 : temp;
                    const displayFeels = unit === "F" ? (feelsLike * 9) / 5 + 32 : feelsLike;
                    return (
                      <article key={`${place.latitude}-${place.longitude}`} className="weather-comparison-card">
                        <div style={{ fontWeight: 700, fontSize: 17 }}>{place.name}</div>
                        <div style={{ opacity: .75, fontSize: 12, marginTop: 3 }}>
                          {[place.admin2, place.admin1, place.country].filter(Boolean).join(", ")}
                        </div>
                        <div style={{ display: "flex", alignItems: "center", gap: 12, margin: "18px 0 8px" }}>
                          <span style={{ fontSize: 42, fontWeight: 800, lineHeight: 1 }}>{Math.round(displayTemp)}°{unit}</span>
                          <span style={{ fontSize: 30 }}>{weatherIcon(item.current.weather_code, item.current.is_day)}</span>
                        </div>
                        <strong>{weatherDescription(item.current.weather_code, item.current.is_day)}</strong>
                        <div style={{ display: "grid", gap: 10, marginTop: 18 }}>
                          <div className="weather-comparison-metric"><span>Feels like</span><strong>{Math.round(displayFeels)}°{unit}</strong></div>
                          <div className="weather-comparison-metric"><span>Wind speed</span><strong>{Math.round(item.current.wind_speed_10m)} km/h</strong></div>
                          <div className="weather-comparison-metric"><span>Rain probability today</span><strong>{item.daily.precipitation_probability_max?.[0] ?? "—"}%</strong></div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </section>

            {favorites.length > 0 && (
              <section style={{ maxWidth: 1320, width: "94%", margin: "0 auto 18px" }}>
                <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                  <Star size={18} fill="#eab308" color="#eab308" />
                  <strong>Favorite cities</strong>
                  {favorites.map((place) => (
                    <button key={`${place.name}-${place.latitude}-${place.longitude}`}
                      type="button" onClick={() => selectLocation(place)}
                      style={{ border: "1px solid rgba(120,140,160,.35)", borderRadius: 999, padding: "7px 12px", cursor: "pointer", background: "rgba(255,255,255,.18)", color: "inherit" }}>
                      {place.name}
                    </button>
                  ))}
                </div>
              </section>
            )}

            <section className="weather-search-section">


              <div className="weather-search-heading">

                <div>

                  <span className="weather-eyebrow">

                    <Globe2 size={15} />

                    WORLDWIDE WEATHER

                  </span>


                  <h1>
                    Weather Forecast
                  </h1>


                  <p>
                    Get current weather and forecasts for locations
                    around the world.
                  </p>

                </div>

              </div>


              {/* SEARCH FORM */}

              <form

                className="weather-search-form"

                onSubmit={handleSearch}

              >

                <div className="weather-search-input-wrapper">

                  <Search size={20} />


                  <input

                    type="text"

                    value={city}

                    onChange={(event) => {

                      setCity(event.target.value);

                      setError("");

                    }}

                    placeholder="Search city, state, village or country..."

                    aria-label="Search for a location"

                  />


                  {city && (

                    <button

                      type="button"

                      className="clear-search-button"

                      onClick={clearSearch}

                      aria-label="Clear search"

                    >

                      <X size={18} />

                    </button>

                  )}

                </div>


                <button

                  type="submit"

                  className="weather-search-button"

                  disabled={
                    searching ||
                    city.trim().length < 2
                  }

                >

                  {searching ? (

                    <>

                      <LoaderCircle
                        className="spin"
                        size={18}
                      />

                      Searching...

                    </>

                  ) : (

                    <>

                      <Search size={18} />

                      Search

                    </>

                  )}

                </button>

              </form>


              {/* =================================================
                  SEARCH RESULTS
              ================================================= */}

              {results.length > 0 && (

                <div className="location-results">


                  <div className="location-results-heading">

                    <span>
                      Search results
                    </span>


                    <button

                      type="button"

                      onClick={() => setResults([])}

                      aria-label="Close search results"

                    >

                      <X size={17} />

                    </button>

                  </div>


                  {results.map((place) => (

                    <button

                      type="button"

                      className="location-result-item"

                      key={`${
                        place.id ||
                        `${place.name}-${place.country}`
                      }-${place.latitude}-${place.longitude}`}

                      onClick={() => selectLocation(place)}

                    >

                      <MapPin size={19} />


                      <span>

                        <strong>
                          {place.name}
                        </strong>


                        <small>

                          {[

                            place.admin2,

                            place.admin1,

                            place.country,

                            place.featureType
                              ? place.featureType.replaceAll(
                                  "_",
                                  " "
                                )
                              : "",

                          ]

                            .filter(
                              (value, index, values) =>
                                value &&
                                values.indexOf(value) === index
                            )

                            .join(", ")}

                        </small>

                      </span>

                    </button>

                  ))}

                </div>

              )}

            </section>


            {/* =================================================
                ERROR MESSAGE
            ================================================= */}

            {error && (

              <div className="weather-error">

                <X size={18} />


                <span>
                  {error}
                </span>


                <button

                  type="button"

                  onClick={() => setError("")}

                  aria-label="Dismiss error"

                >

                  <X size={16} />

                </button>

              </div>

            )}


            {/* =================================================
                LOADING
            ================================================= */}

            {loading && (

              <div className="weather-loading">

                <LoaderCircle
                  className="spin"
                  size={42}
                />


                <h3>
                  Getting weather information...
                </h3>


                <p>

                  Please wait while we retrieve the latest weather
                  information for your location.

                </p>

              </div>

            )}


            {/* =================================================
                WEATHER DASHBOARD
            ================================================= */}

            {weather && !loading && (

              <>


                {/* LOCATION BAR */}

                <div className="detected-location-bar">


                  <div className="detected-location-info">

                    <div className="location-icon">

                      <MapPin size={20} />

                    </div>


                    <div>

                      <span>
                        Weather for{" "}
                      </span>


                      <strong>
                        {locationName}
                      </strong>


                      {location?.isGPS && (

                        <small className="gps-indicator">

                          <LocateFixed size={13} />

                          Current GPS location

                        </small>

                      )}

                    </div>

                  </div>


                  <button
                    type="button"
                    onClick={() => toggleFavorite(location)}
                    aria-label={isFavorite ? "Remove from favorites" : "Add to favorites"}
                    title={isFavorite ? "Remove from favorites" : "Save city"}
                    style={{ border: "1px solid rgba(120,140,160,.35)", borderRadius: 10, padding: "9px 12px", marginRight: 8, cursor: "pointer", background: "rgba(255,255,255,.2)", color: "inherit" }}
                  >
                    <Star size={18} fill={isFavorite ? "#eab308" : "none"} color={isFavorite ? "#eab308" : "currentColor"} />
                  </button>

                  <button

                    type="button"

                    className="detect-location-button"

                    onClick={detectLocation}

                    disabled={locating}

                  >

                    {locating ? (

                      <LoaderCircle
                        className="spin"
                        size={17}
                      />

                    ) : (

                      <LocateFixed size={17} />

                    )}


                    {locating
                      ? "Locating..."
                      : "Use my location"}

                  </button>

                </div>


                {/* =================================================
                    WEATHER TOOLBAR
                ================================================= */}

                <div className="weather-toolbar">


                  <div className="weather-toolbar-info">

                    <h2>

                      <CloudSun size={21} />

                      Weather Information

                    </h2>


                    {lastUpdated && (

                      <p>

                        Last updated:{" "}

                        {lastUpdated.toLocaleTimeString([], {

                          hour: "2-digit",

                          minute: "2-digit",

                        })}

                      </p>

                    )}

                  </div>


                  <div className="weather-toolbar-actions">


                    {/* CELSIUS / FAHRENHEIT SWITCH */}

                    <div

                      className="temperature-switch"

                      aria-label="Temperature unit"

                    >

                      <Thermometer size={17} />


                      <button

                        type="button"

                        className={
                          unit === "C" ? "active" : ""
                        }

                        onClick={() => setUnit("C")}

                        aria-pressed={unit === "C"}

                      >

                        °C

                      </button>


                      <button

                        type="button"

                        className={
                          unit === "F" ? "active" : ""
                        }

                        onClick={() => setUnit("F")}

                        aria-pressed={unit === "F"}

                      >

                        °F

                      </button>

                    </div>


                    {/* REFRESH BUTTON */}

                    <button

                      type="button"

                      className="refresh-weather-button"

                      onClick={handleRefresh}

                      disabled={refreshing}

                    >

                      {refreshing ? (

                        <LoaderCircle
                          className="spin"
                          size={17}
                        />

                      ) : (

                        <RefreshCw size={17} />

                      )}


                      {refreshing
                        ? "Updating..."
                        : "Refresh"}

                    </button>

                  </div>

                </div>


                {/* =================================================
                    CURRENT WEATHER
                ================================================= */}

                {/* =================================================
                    INTERACTIVE HOURLY FORECAST + RAIN CHART
                ================================================= */}
                {weather.hourly && (() => {
                  const hourly = weather.hourly;
                  const now = new Date();
                  let firstAvailableIndex = hourly.time.findIndex(
                    (time) => new Date(time) >= now
                  );

                  if (firstAvailableIndex < 0) firstAvailableIndex = 0;

                  const windowStart = firstAvailableIndex + (showFollowingHours ? 12 : 0);
                  const hours = hourly.time.slice(windowStart, windowStart + 12);

                  const forecastItems = hours.map((time, index) => {
                    const dataIndex = windowStart + index;
                    return {
                      time,
                      temperature: hourly.temperature_2m?.[dataIndex] ?? null,
                      weatherCode: hourly.weather_code?.[dataIndex] ?? 0,
                      isDay: hourly.is_day?.[dataIndex] ?? 1,
                      rainChance: Math.max(
                        0,
                        Math.min(100, Number(hourly.precipitation_probability?.[dataIndex] ?? 0))
                      ),
                    };
                  });

                  const rainValues = forecastItems.map((item) => item.rainChance);
                  const maxRainChance = rainValues.length ? Math.max(...rainValues) : 0;
                  const chartWidth = 720;
                  const chartHeight = 230;
                  const leftPad = 34;
                  const rightPad = 18;
                  const topPad = 18;
                  const bottomPad = 38;
                  const plotWidth = chartWidth - leftPad - rightPad;
                  const plotHeight = chartHeight - topPad - bottomPad;
                  const pointX = (index) => leftPad + (
                    forecastItems.length <= 1
                      ? plotWidth / 2
                      : (index / (forecastItems.length - 1)) * plotWidth
                  );
                  const pointY = (value) => topPad + ((100 - value) / 100) * plotHeight;
                  const linePoints = forecastItems
                    .map((item, index) => `${pointX(index)},${pointY(item.rainChance)}`)
                    .join(" ");
                  const areaPoints = forecastItems.length
                    ? `${pointX(0)},${topPad + plotHeight} ${linePoints} ${pointX(forecastItems.length - 1)},${topPad + plotHeight}`
                    : "";
                  const firstHourLabel = hours.length
                    ? new Date(hours[0]).toLocaleTimeString([], { hour: "numeric" })
                    : "—";
                  const lastHourLabel = hours.length
                    ? new Date(hours[hours.length - 1]).toLocaleTimeString([], { hour: "numeric" })
                    : "—";

                  return (
                    <>
                      <section
                        style={{
                          margin: "18px 0",
                          padding: 18,
                          borderRadius: 18,
                          background: "rgba(255,255,255,.18)",
                          border: "1px solid rgba(120,140,160,.25)",
                        }}
                      >
                        <div style={{
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "space-between",
                          flexWrap: "wrap",
                          gap: 12,
                          marginBottom: 14,
                        }}>
                          <div>
                            <h3 style={{ margin: 0 }}>
                              {showFollowingHours ? "Following 12 hours" : "Next 12 hours"}
                            </h3>
                            <small style={{ opacity: 0.75 }}>
                              {firstHourLabel} – {lastHourLabel}
                            </small>
                          </div>

                          <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                            <button
                              type="button"
                              onClick={() => setShowFollowingHours((value) => !value)}
                              disabled={hourly.time.length <= firstAvailableIndex + 12}
                              style={{
                                display: "inline-flex",
                                alignItems: "center",
                                gap: 7,
                                border: "1px solid rgba(120,140,160,.4)",
                                borderRadius: 10,
                                padding: "9px 12px",
                                cursor: hourly.time.length <= firstAvailableIndex + 12 ? "not-allowed" : "pointer",
                                opacity: hourly.time.length <= firstAvailableIndex + 12 ? 0.5 : 1,
                                background: "rgba(255,255,255,.24)",
                                color: "inherit",
                                fontWeight: 600,
                              }}
                            >
                              {showFollowingHours ? "← First 12 hours" : "Following 12 hours →"}
                            </button>

                            <button
                              type="button"
                              onClick={() => setShowRainChart((value) => !value)}
                              aria-expanded={showRainChart}
                              style={{
                                display: "inline-flex",
                                alignItems: "center",
                                gap: 7,
                                border: "1px solid rgba(120,140,160,.4)",
                                borderRadius: 10,
                                padding: "9px 12px",
                                cursor: "pointer",
                                background: showRainChart ? "rgba(37,99,235,.22)" : "rgba(255,255,255,.24)",
                                color: "inherit",
                                fontWeight: 600,
                              }}
                            >
                              <CloudRain size={16} />
                              {showRainChart ? "Hide rain chart" : "Show rain chart"}
                            </button>
                          </div>
                        </div>

                        {forecastItems.length > 0 ? (
                          <div style={{
                            display: "grid",
                            gridTemplateColumns: "repeat(6, minmax(0, 1fr))",
                            gap: 8,
                          }}>
                            {forecastItems.map((item) => (
                              <div
                                key={item.time}
                                style={{
                                  minWidth: 0,
                                  textAlign: "center",
                                  padding: "10px 5px",
                                  borderRadius: 13,
                                  background: "rgba(255,255,255,.22)",
                                }}
                              >
                                <small style={{ whiteSpace: "nowrap" }}>
                                  {new Date(item.time).toLocaleTimeString([], { hour: "numeric" })}
                                </small>
                                <div style={{ fontSize: 23, margin: "7px 0" }}>
                                  {weatherIcon(item.weatherCode, item.isDay)}
                                </div>
                                <strong>
                                  {item.temperature == null
                                    ? "—"
                                    : `${Math.round(unit === "F" ? (item.temperature * 9) / 5 + 32 : item.temperature)}°`}
                                </strong>
                                <small style={{ display: "block", marginTop: 5 }}>
                                  💧 {item.rainChance}%
                                </small>
                              </div>
                            ))}
                          </div>
                        ) : (
                          <p style={{ margin: 0 }}>Hourly forecast is not available for this period.</p>
                        )}

                        {showRainChart && forecastItems.length > 0 && (
                          <div style={{
                            marginTop: 18,
                            padding: "15px 12px 10px",
                            borderRadius: 14,
                            background: "rgba(15,35,55,.12)",
                            border: "1px solid rgba(120,140,160,.25)",
                          }}>
                            <div style={{
                              display: "flex",
                              justifyContent: "space-between",
                              alignItems: "center",
                              flexWrap: "wrap",
                              gap: 8,
                              marginBottom: 8,
                            }}>
                              <div>
                                <strong>Rain probability</strong>
                                <div style={{ fontSize: 12, opacity: 0.75 }}>
                                  Chance of rain for each hour
                                </div>
                              </div>
                              <strong style={{ color: maxRainChance >= 50 ? "#2563eb" : "inherit" }}>
                                Peak: {maxRainChance}%
                              </strong>
                            </div>

                            <svg
                              viewBox={`0 0 ${chartWidth} ${chartHeight}`}
                              role="img"
                              aria-label={`Rain probability chart. Highest chance is ${maxRainChance} percent.`}
                              style={{ display: "block", width: "100%", height: "auto", overflow: "visible" }}
                            >
                              {[0, 25, 50, 75, 100].map((value) => (
                                <g key={value}>
                                  <line
                                    x1={leftPad}
                                    y1={pointY(value)}
                                    x2={chartWidth - rightPad}
                                    y2={pointY(value)}
                                    stroke="currentColor"
                                    opacity="0.16"
                                    strokeDasharray="4 5"
                                  />
                                  <text
                                    x={leftPad - 8}
                                    y={pointY(value) + 4}
                                    textAnchor="end"
                                    fontSize="11"
                                    fill="currentColor"
                                    opacity="0.75"
                                  >
                                    {value}%
                                  </text>
                                </g>
                              ))}

                              {areaPoints && (
                                <polygon
                                  points={areaPoints}
                                  fill="#38bdf8"
                                  opacity="0.2"
                                />
                              )}

                              {forecastItems.length > 1 && (
                                <polyline
                                  points={linePoints}
                                  fill="none"
                                  stroke="#0284c7"
                                  strokeWidth="4"
                                  strokeLinecap="round"
                                  strokeLinejoin="round"
                                />
                              )}

                              {forecastItems.map((item, index) => (
                                <g key={item.time}>
                                  <circle
                                    cx={pointX(index)}
                                    cy={pointY(item.rainChance)}
                                    r="5"
                                    fill="#0284c7"
                                    stroke="white"
                                    strokeWidth="2"
                                  />
                                  <text
                                    x={pointX(index)}
                                    y={chartHeight - 12}
                                    textAnchor="middle"
                                    fontSize="11"
                                    fill="currentColor"
                                    opacity="0.8"
                                  >
                                    {new Date(item.time).toLocaleTimeString([], { hour: "numeric" })}
                                  </text>
                                </g>
                              ))}
                            </svg>

                            <div style={{ fontSize: 12, opacity: 0.75, marginTop: 2 }}>
                              0% means no expected rain; 100% means a very high probability of rain.
                            </div>
                          </div>
                        )}
                      </section>
                    </>
                  );
                })()}

                {/* PRACTICAL RAIN / UMBRELLA ALERT */}
                {weather.hourly && (() => {
                  const now = new Date();
                  let start = weather.hourly.time.findIndex((time) => new Date(time) >= now);
                  if (start < 0) start = 0;
                  const chances = weather.hourly.precipitation_probability?.slice(start, start + 12) || [];
                  const maxChance = chances.length ? Math.max(...chances) : 0;
                  const alertIndex = chances.findIndex((value) => value >= 50);
                  const alertTime = alertIndex >= 0 ? new Date(weather.hourly.time[start + alertIndex]).toLocaleTimeString([], { hour: "numeric" }) : "";
                  return (
                    <div style={{ display: "flex", alignItems: "center", gap: 12, padding: "14px 17px", margin: "14px 0", borderRadius: 14, background: maxChance >= 50 ? "rgba(37,99,235,.16)" : "rgba(22,163,74,.12)", border: "1px solid rgba(120,140,160,.28)" }}>
                      <Umbrella size={25} />
                      <div>
                        <strong>{maxChance >= 50 ? "Take an umbrella" : "Umbrella not likely needed"}</strong>
                        <div>{maxChance >= 50 ? `${maxChance}% rain chance in the next 12 hours${alertTime ? ` — rain risk starts around ${alertTime}` : ""}.` : `Rain probability stays below 50% over the next 12 hours (peak ${maxChance}%).`}</div>
                      </div>
                    </div>
                  );
                })()}

                <CurrentWeather

                  weather={weather}

                  location={location}

                  unit={unit}

                />


                {/* =================================================
                    WEATHER DETAILS
                ================================================= */}

                <WeatherDetails

                  weather={weather}

                  unit={unit}

                />


                {/* =================================================
                    SEVEN DAY FORECAST
                ================================================= */}

                <Suspense fallback={<p role="status">Loading forecast…</p>}>
                  <Forecast
                    weather={weather}
                    location={location}
                    onSelectDay={openDayForecast}
                    unit={unit}
                  />
                </Suspense>

              </>

            )}


            {/* =================================================
                WELCOME / EMPTY STATE
            ================================================= */}

            {!weather && !loading && !error && (

              <div className="weather-welcome">


                <div className="weather-welcome-icon">

                  <CloudSun size={55} />

                </div>


                <h2>
                  Discover the Weather Anywhere
                </h2>


                <p>

                  Search for any city, town, village or country to
                  see its current weather and seven-day forecast.

                </p>


                <button

                  type="button"

                  onClick={detectLocation}

                  disabled={locating}

                >

                  {locating ? (

                    <LoaderCircle
                      className="spin"
                      size={18}
                    />

                  ) : (

                    <LocateFixed size={18} />

                  )}


                  {locating
                    ? "Detecting your location..."
                    : "Use my current location"}

                </button>

              </div>

            )}

          </>

        )}

      </main>


      <style>{`
        .weather-dark-mode { color: #eef4fb; }
        .weather-dark-mode .weather-search-section,
        .weather-dark-mode .detected-location-bar,
        .weather-dark-mode .weather-toolbar,
        .weather-dark-mode .weather-welcome,
        .weather-dark-mode .weather-error { color: #eef4fb; }
        .weather-dark-mode input { color: #eef4fb; background: rgba(15,23,42,.55); }
        .weather-dark-mode input::placeholder { color: #b7c4d5; }
        .weather-comparison-results {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 14px;
          margin-top: 20px;
        }
        .weather-comparison-card {
          min-width: 0;
          padding: 20px;
          border-radius: 16px;
          border: 1px solid rgba(120,140,160,.35);
          background: rgba(255,255,255,.22);
          color: inherit;
        }
        .weather-comparison-metric {
          display: flex;
          justify-content: space-between;
          gap: 10px;
        }
        @media (max-width: 620px) {
          .weather-comparison-results { grid-template-columns: minmax(0, 1fr); }
        }
      `}</style>

      {/* =================================================
          FOOTER
      ================================================= */}

      <footer className="weather-footer">


        <p>

          Weather information powered by{" "}


          <a

            href="https://open-meteo.com/"

            target="_blank"

            rel="noreferrer"

          >

            Open-Meteo

          </a>

        </p>


        <span>

          © {new Date().getFullYear()} Weather App

        </span>

      </footer>


    </div>

  );

}


export default App;
