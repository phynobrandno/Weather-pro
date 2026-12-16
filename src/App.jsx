
import {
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
} from "lucide-react";

import Header from "./components/Header";
import CurrentWeather from "./components/CurrentWeather";
import WeatherDetails from "./components/WeatherDetails";
import Forecast from "./components/Forecast";
import DayForecastPage from "./components/DayForecastPage";

import "./App.css";

const GEOCODING_API =
  "https://geocoding-api.open-meteo.com/v1/search";

const WEATHER_API =
  "https://api.open-meteo.com/v1/forecast";

const REVERSE_GEOCODING_API =
  "https://api.bigdatacloud.net/data/reverse-geocode-client";


function App() {
  // Main weather information
  const [weather, setWeather] = useState(null);
  const [location, setLocation] = useState(null);

  // Search
  const [city, setCity] = useState("");
  const [results, setResults] = useState([]);

  // Loading states
  const [loading, setLoading] = useState(false);
  const [searching, setSearching] = useState(false);
  const [locating, setLocating] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  // Other states
  const [error, setError] = useState("");
  const [lastUpdated, setLastUpdated] = useState(null);
  const [hasSearched, setHasSearched] = useState(false);
  const [selectedDate, setSelectedDate] = useState(null);

  // Temperature unit: C or F
  const [unit, setUnit] = useState("C");

  const initialLocationRequested = useRef(false);


  // Get the weather information from Open-Meteo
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
          throw new Error("Unable to retrieve weather information.");
        }

        const data = await response.json();

        if (!data.current || !data.daily) {
          throw new Error("Weather information is unavailable for this location.");
        }

        setWeather(data);
        setLocation(place);
        setLastUpdated(new Date());
        setHasSearched(true);
        setSelectedDate(null);

        return data;
      } catch (err) {
        console.error("Weather error:", err);
        setError(
          err.message || "Something went wrong while getting the weather."
        );

        return null;
      }
    },
    []
  );


  // Search for cities, towns, villages and locations worldwide
  const searchLocations = useCallback(async (searchTerm) => {
    if (!searchTerm || searchTerm.trim().length < 2) {
      setResults([]);
      return;
    }

    try {
      setSearching(true);
      setError("");

      const params = new URLSearchParams({
        name: searchTerm.trim(),
        count: "20",
        language: "en",
        format: "json",
      });

      const response = await fetch(
        `${GEOCODING_API}?${params.toString()}`
      );

      if (!response.ok) {
        throw new Error("Location search failed.");
      }

      const data = await response.json();

      setResults(data.results || []);

      if (!data.results || data.results.length === 0) {
        setError("No matching location found. Check the spelling and try again.");
      }
    } catch (err) {
      console.error("Location search error:", err);
      setResults([]);
      setError("Unable to search for this location. Please try again.");
    } finally {
      setSearching(false);
    }
  }, []);


  // Select a location from search results
  const selectLocation = useCallback(
    async (place) => {
      if (!place) return;

      setLoading(true);
      setError("");
      setResults([]);
      setCity("");

      const selectedPlace = {
        name: place.name || "Unknown location",
        admin1: place.admin1 || "",
        country: place.country || "",
        latitude: place.latitude,
        longitude: place.longitude,
        isGPS: false,
      };

      await fetchWeather(
        place.latitude,
        place.longitude,
        selectedPlace
      );

      setLoading(false);
    },
    [fetchWeather]
  );


  // Search button or Enter key
  const handleSearch = useCallback(
    async (event) => {
      if (event) event.preventDefault();

      const searchTerm = city.trim();

      if (!searchTerm) {
        setError("Please enter a city, town, village or location.");
        return;
      }

      setError("");
      setResults([]);

      await searchLocations(searchTerm);
    },
    [city, searchLocations]
  );


  // Detect the user's actual GPS location
  const detectLocation = useCallback(() => {
    if (!navigator.geolocation) {
      setError("Your browser does not support location detection.");
      return;
    }

    setLocating(true);
    setError("");

    navigator.geolocation.getCurrentPosition(
      async (position) => {
        const latitude = position.coords.latitude;
        const longitude = position.coords.longitude;

        try {
          let place = {
            name: "Your Current Location",
            admin1: "",
            country: "",
            latitude,
            longitude,
            isGPS: true,
          };

          // Get the readable location name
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
              const reverseData = await reverseResponse.json();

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
          setLoading(true);

          await fetchWeather(latitude, longitude, place);
        } catch (err) {
          console.error("Location detection error:", err);
          setError("Unable to get weather for your current location.");
        } finally {
          setLoading(false);
          setLocating(false);
        }
      },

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
            setError("Unable to detect your current location.");
        }
      },

      {
        enableHighAccuracy: true,
        timeout: 20000,
        maximumAge: 0,
      }
    );
  }, [fetchWeather]);


  // Request location permission when the app first loads
  useEffect(() => {
    if (initialLocationRequested.current) return;

    initialLocationRequested.current = true;
    detectLocation();
  }, [detectLocation]);


  // Refresh current location's weather
  const handleRefresh = useCallback(async () => {
    if (!location) return;

    setRefreshing(true);

    await fetchWeather(
      location.latitude,
      location.longitude,
      location
    );

    setRefreshing(false);
  }, [location, fetchWeather]);


  // Automatically refresh weather every five minutes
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


  // Clear the search field
  const clearSearch = () => {
    setCity("");
    setResults([]);
    setError("");
  };


  // Open the full forecast for a selected day
  const openDayForecast = (date) => {
    setSelectedDate(date);

    window.scrollTo({
      top: 0,
      behavior: "smooth",
    });
  };


  // Return from daily forecast to dashboard
  const returnToDashboard = () => {
    setSelectedDate(null);

    window.scrollTo({
      top: 0,
      behavior: "smooth",
    });
  };


  // Display the location name
  const locationName = location
    ? [
        location.name,
        location.admin1 && location.admin1 !== location.name
          ? location.admin1
          : "",
        location.country,
      ]
        .filter(Boolean)
        .join(", ")
    : "";


  return (
    <div className="weather-page">

<Header
  onLocate={detectLocation}
  locating={locating}
/>
      <main className="weather-container">

        {/* DAILY FORECAST PAGE */}
        {selectedDate && weather && !loading ? (
          <DayForecastPage
            weather={weather}
            location={location}
            selectedDate={selectedDate}
            onBack={returnToDashboard}
            unit={unit}
          />
        ) : (
          <>
            {/* SEARCH SECTION */}
            <section className="weather-search-section">

              <div className="weather-search-heading">
                <div>
                  <span className="weather-eyebrow">
                    <Globe2 size={15} />
                    WORLDWIDE WEATHER
                  </span>

                  <h1>Weather Forecast</h1>

                  <p>
                    Get current weather and forecasts for locations
                    around the world.
                  </p>
                </div>
              </div>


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
                  disabled={searching || city.trim().length < 2}
                >
                  {searching ? (
                    <>
                      <LoaderCircle className="spin" size={18} />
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


              {/* SEARCH RESULTS */}
              {results.length > 0 && (
                <div className="location-results">
                  <div className="location-results-heading">
                    <span>Search results</span>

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
                      key={`${place.id}-${place.latitude}-${place.longitude}`}
                      onClick={() => selectLocation(place)}
                    >
                      <MapPin size={19} />

                      <span>
                        <strong>{place.name}</strong>

                        <small>
                          {[
                            place.admin1,
                            place.country,
                          ]
                            .filter(Boolean)
                            .join(", ")}
                        </small>
                      </span>
                    </button>
                  ))}
                </div>
              )}

            </section>


            {/* ERROR MESSAGE */}
            {error && (
              <div className="weather-error">
                <X size={18} />
                <span>{error}</span>

                <button
                  type="button"
                  onClick={() => setError("")}
                  aria-label="Dismiss error"
                >
                  <X size={16} />
                </button>
              </div>
            )}


            {/* LOADING */}
            {loading && (
              <div className="weather-loading">
                <LoaderCircle className="spin" size={42} />

                <h3>Getting weather information...</h3>

                <p>
                  Please wait while we retrieve the latest weather
                  information for your location.
                </p>
              </div>
            )}


            {/* WEATHER DASHBOARD */}
            {weather && !loading && (
              <>
                {/* LOCATION BAR */}
                <div className="detected-location-bar">

                  <div className="detected-location-info">
                    <div className="location-icon">
                      <MapPin size={20} />
                    </div>

                    <div>
                      <span>Weather for {" "} </span>

                      <strong>{locationName}</strong>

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
                    className="detect-location-button"
                    onClick={detectLocation}
                    disabled={locating}
                  >
                    {locating ? (
                      <LoaderCircle className="spin" size={17} />
                    ) : (
                      <LocateFixed size={17} />
                    )}

                    {locating ? "Locating..." : "Use my location"}
                  </button>

                </div>


                {/* WEATHER TOOLBAR */}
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
                        className={unit === "C" ? "active" : ""}
                        onClick={() => setUnit("C")}
                        aria-pressed={unit === "C"}
                      >
                        °C
                      </button>

                      <button
                        type="button"
                        className={unit === "F" ? "active" : ""}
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
                        <LoaderCircle className="spin" size={17} />
                      ) : (
                        <RefreshCw size={17} />
                      )}

                      {refreshing ? "Updating..." : "Refresh"}
                    </button>

                  </div>
                </div>


                {/* CURRENT WEATHER */}
                <CurrentWeather
                  weather={weather}
                  location={location}
                  unit={unit}
                />


                {/* WEATHER DETAILS */}
                <WeatherDetails
                  weather={weather}
                  unit={unit}
                />


                {/* SEVEN DAY FORECAST */}
                <Forecast
                  weather={weather}
                  location={location}
                  onSelectDay={openDayForecast}
                  unit={unit}
                />

              </>
            )}


            {/* WELCOME / EMPTY STATE */}
            {!weather && !loading && !error && (
              <div className="weather-welcome">

                <div className="weather-welcome-icon">
                  <CloudSun size={55} />
                </div>

                <h2>Discover the Weather Anywhere</h2>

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
                    <LoaderCircle className="spin" size={18} />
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


      {/* FOOTER */}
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
