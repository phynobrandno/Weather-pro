
import {
  Sun, Cloud, CloudSun, CloudRain, CloudDrizzle,
  CloudSnow, CloudLightning, CloudFog, MapPin,
  CalendarDays, CloudSunRain
} from "lucide-react";

import { formatTemperature } from "./temperature";

const weatherCodes = {
  0: ["Clear Sky", Sun],
  1: ["Mainly Clear", Sun],
  2: ["Partly Cloudy", CloudSun],
  3: ["Overcast", Cloud],
  45: ["Foggy", CloudFog],
  48: ["Rime Fog", CloudFog],
  51: ["Light Drizzle", CloudDrizzle],
  53: ["Drizzle", CloudDrizzle],
  55: ["Heavy Drizzle", CloudDrizzle],
  56: ["Freezing Drizzle", CloudSnow],
  57: ["Freezing Drizzle", CloudSnow],
  61: ["Light Rain", CloudRain],
  63: ["Moderate Rain", CloudRain],
  65: ["Heavy Rain", CloudRain],
  66: ["Freezing Rain", CloudSnow],
  67: ["Freezing Rain", CloudSnow],
  71: ["Light Snow", CloudSnow],
  73: ["Moderate Snow", CloudSnow],
  75: ["Heavy Snow", CloudSnow],
  77: ["Snow Grains", CloudSnow],
  80: ["Rain Showers", CloudRain],
  81: ["Rain Showers", CloudRain],
  82: ["Heavy Rain", CloudRain],
  85: ["Snow Showers", CloudSnow],
  86: ["Heavy Snow", CloudSnow],
  95: ["Thunderstorm", CloudLightning],
  96: ["Thunderstorm with Hail", CloudLightning],
  99: ["Thunderstorm with Hail", CloudLightning],
};

export function getWeatherInfo(code) {
  const [label, Icon] =
    weatherCodes[code] || ["Unknown", CloudSunRain];

  return { label, Icon };
}

function CurrentWeather({ weather, location, unit = "C" }) {
  if (!weather) return null;

  const current = weather.current;

  const { label, Icon } = getWeatherInfo(
    current.weather_code
  );

  const date = new Date(
    `${current.time.slice(0, 10)}T12:00:00`
  ).toLocaleDateString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
  });

  return (
    <section className="current-weather-card">

      <div className="current-main">

        <div className="weather-illustration">
          <Icon size={115} strokeWidth={1.4} />
        </div>

        <div className="temperature-area">

          <h2>
            {formatTemperature(current.temperature_2m, unit)}
          </h2>

          <h3>{label}</h3>

          <div className="location-info">
            <MapPin size={19} />

            <span>
              {location.name}
              {location.admin1 ? `, ${location.admin1}` : ""}
              {location.country ? `, ${location.country}` : ""}
            </span>
          </div>

          <div className="date-info">
            <CalendarDays size={17} />
            <span>{date}</span>
          </div>

          {location.isGPS && (
            <span className="gps-indicator">
              <MapPin size={13} />
              Actual GPS location
            </span>
          )}

        </div>

      </div>

      <div className="weather-message">
        Beautiful
        <br />
        Weather
        <br />
        Today!
      </div>

    </section>
  );
}

export default CurrentWeather;
